package com.apnishadi.push;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.Urgency;
import org.apache.http.HttpResponse;
import org.apache.http.util.EntityUtils;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.security.Security;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Free, standard Web Push (VAPID) sender — no Firebase, no paid service.
 *
 * Configured purely from the environment:
 *   VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT (mailto:... or https://...)
 * If the keys are absent the service disables itself gracefully: the app
 * boots normally, {@link #isEnabled()} is false and sends are no-ops.
 *
 * Sending is fire-and-forget on a small daemon thread pool, deferred until
 * after the caller's transaction commits, and every failure is swallowed —
 * a push problem must never fail sending a message or an interest request.
 */
@Service
public class PushService {
	private static final Logger log = LoggerFactory.getLogger(PushService.class);

	private final PushSubscriptionRepository subscriptionRepository;
	private final String publicKey;
	private final String privateKey;
	private final String subject;
	private final ExecutorService executor;

	/** Null when push is disabled (keys missing/invalid). */
	private nl.martijndwars.webpush.PushService webPush;

	public PushService(
			PushSubscriptionRepository subscriptionRepository,
			@Value("${app.push.vapid-public-key:}") String publicKey,
			@Value("${app.push.vapid-private-key:}") String privateKey,
			@Value("${app.push.vapid-subject:mailto:admin@soulsync.example}") String subject
	) {
		this.subscriptionRepository = subscriptionRepository;
		this.publicKey = publicKey == null ? "" : publicKey.trim();
		this.privateKey = privateKey == null ? "" : privateKey.trim();
		this.subject = subject == null || subject.isBlank()
				? "mailto:admin@soulsync.example"
				: subject.trim();
		this.executor = Executors.newFixedThreadPool(2, runnable -> {
			Thread thread = new Thread(runnable, "soulsync-web-push");
			thread.setDaemon(true);
			return thread;
		});
	}

	@PostConstruct
	void init() {
		if (publicKey.isBlank() || privateKey.isBlank()) {
			log.warn("Web Push disabled: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not set. "
					+ "Chat and interest notifications will not be pushed until they are configured.");
			return;
		}
		try {
			if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
				Security.addProvider(new BouncyCastleProvider());
			}
			this.webPush = new nl.martijndwars.webpush.PushService(publicKey, privateKey, subject);
			log.info("Web Push enabled (VAPID subject: {}).", subject);
		} catch (Exception e) {
			// Bad keys must not crash the app — just run without push.
			this.webPush = null;
			log.error("Web Push disabled: could not initialise VAPID keys ({}). "
					+ "Check VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT.", e.toString());
		}
	}

	@PreDestroy
	void shutdown() {
		executor.shutdownNow();
	}

	public boolean isEnabled() {
		return webPush != null;
	}

	/** Public key is safe to expose; empty string when push is disabled. */
	public String getPublicKey() {
		return isEnabled() ? publicKey : "";
	}

	/**
	 * Push a notification to every device subscribed for this profile.
	 * Never throws. When called inside a transaction the actual send is
	 * deferred to after-commit so a rolled-back message never notifies.
	 *
	 * @param url app-relative deep link, e.g. "/#/matches/chat/12"
	 */
	public void sendToProfile(Long profileId, String title, String body, String url) {
		try {
			if (!isEnabled() || profileId == null) {
				return;
			}
			Runnable dispatch = () -> dispatchAsync(profileId, title, body, url);
			if (TransactionSynchronizationManager.isSynchronizationActive()
					&& TransactionSynchronizationManager.isActualTransactionActive()) {
				TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
					@Override
					public void afterCommit() {
						dispatch.run();
					}
				});
			} else {
				dispatch.run();
			}
		} catch (Exception e) {
			log.warn("Web Push scheduling failed for profile {}: {}", profileId, e.toString());
		}
	}

	private void dispatchAsync(Long profileId, String title, String body, String url) {
		try {
			executor.execute(() -> sendNow(profileId, title, body, url));
		} catch (Exception e) {
			log.warn("Web Push executor rejected task for profile {}: {}", profileId, e.toString());
		}
	}

	/** Synchronous send used by the test endpoint; returns delivery stats. */
	public Map<String, Object> sendTest(Long profileId) {
		Map<String, Object> result = new LinkedHashMap<>();
		result.put("enabled", isEnabled());
		result.put("profileId", profileId);
		if (!isEnabled() || profileId == null) {
			result.put("subscriptions", 0);
			result.put("sent", 0);
			result.put("failed", 0);
			return result;
		}
		return sendNow(profileId, "SoulSync AI 💛",
				"Test notification — phone alerts are working, even when the app is closed.",
				"/#/matches");
	}

	private Map<String, Object> sendNow(Long profileId, String title, String body, String url) {
		Map<String, Object> stats = new LinkedHashMap<>();
		stats.put("enabled", isEnabled());
		stats.put("profileId", profileId);
		int sent = 0;
		int failed = 0;
		List<PushSubscription> subscriptions;
		try {
			subscriptions = subscriptionRepository.findByProfileId(profileId);
		} catch (Exception e) {
			log.warn("Web Push subscription lookup failed for profile {}: {}", profileId, e.toString());
			stats.put("subscriptions", 0);
			stats.put("sent", 0);
			stats.put("failed", 1);
			return stats;
		}
		log.info("Web Push to profile {}: {} subscription(s) on file.", profileId, subscriptions.size());
		if (subscriptions.isEmpty()) {
			log.warn("Web Push to profile {} skipped: NO subscription saved — device never enabled/synced.", profileId);
			stats.put("subscriptions", 0);
			stats.put("sent", 0);
			stats.put("failed", 0);
			return stats;
		}

		String payload = buildPayload(title, body, url);
		for (PushSubscription stored : subscriptions) {
			try {
				// HIGH urgency so chat/interest alerts wake the phone promptly
				// instead of waiting for a Doze maintenance window. The
				// library default TTL (28 days) lets the push service queue
				// the notification while the device is offline.
				Notification notification = Notification.builder()
						.endpoint(stored.getEndpoint())
						.userPublicKey(stored.getP256dh())
						.userAuth(stored.getAuth())
						.payload(payload)
						.urgency(Urgency.HIGH)
						.build();
				HttpResponse response = webPush.send(notification);
				int status = response.getStatusLine().getStatusCode();
				EntityUtils.consumeQuietly(response.getEntity());
				if (status >= 200 && status < 300) {
					sent++;
					log.info("Web Push delivered to profile {} subscription {} (HTTP {}).", profileId, stored.getId(), status);
				} else {
					failed++;
				}
				if (status == 404 || status == 410) {
					// Endpoint is gone (uninstalled / permission revoked) — prune it.
					subscriptionRepository.delete(stored);
					log.info("Pruned dead push subscription {} for profile {} (HTTP {}).",
							stored.getId(), profileId, status);
				} else if (status < 200 || status >= 300) {
					log.warn("Web Push to profile {} returned HTTP {}.", profileId, status);
				}
			} catch (Exception e) {
				failed++;
				// Per-subscription isolation: one bad device never blocks the rest.
				log.warn("Web Push to subscription {} (profile {}) failed: {}",
						stored.getId(), profileId, e.toString());
			}
		}
		stats.put("subscriptions", subscriptions.size());
		stats.put("sent", sent);
		stats.put("failed", failed);
		return stats;
	}

	private static String buildPayload(String title, String body, String url) {
		String safeUrl = url == null || url.isBlank() ? "/" : url;
		return "{"
				+ "\"title\":\"" + escapeJson(title == null ? "SoulSync AI" : title) + "\","
				+ "\"body\":\"" + escapeJson(body == null ? "" : body) + "\","
				+ "\"url\":\"" + escapeJson(safeUrl) + "\","
				+ "\"icon\":\"/icon-192.png\","
				+ "\"badge\":\"/icon-192.png\","
				+ "\"tag\":\"soulsync-" + Integer.toHexString(safeUrl.hashCode()) + "\""
				+ "}";
	}

	private static String escapeJson(String value) {
		StringBuilder out = new StringBuilder(value.length() + 16);
		for (int i = 0; i < value.length(); i++) {
			char c = value.charAt(i);
			switch (c) {
				case '"' -> out.append("\\\"");
				case '\\' -> out.append("\\\\");
				case '\n' -> out.append("\\n");
				case '\r' -> out.append("\\r");
				case '\t' -> out.append("\\t");
				case '\b' -> out.append("\\b");
				case '\f' -> out.append("\\f");
				default -> {
					if (c < 0x20) {
						out.append(String.format("\\u%04x", (int) c));
					} else {
						out.append(c);
					}
				}
			}
		}
		return out.toString();
	}
}
