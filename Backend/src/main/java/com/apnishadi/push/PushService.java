package com.apnishadi.push;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import nl.martijndwars.webpush.Encoding;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.Urgency;
import org.apache.http.Header;
import org.apache.http.client.methods.HttpPost;
import org.apache.http.util.EntityUtils;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.security.Security;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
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
	private final ExecutorService sendExecutor;

	/**
	 * Transport: java.net.http.HttpClient, NOT the library's Apache async
	 * client. web-push 5.1.2 PushService.send() uses
	 * HttpAsyncClients.createSystem(), which does not send TLS SNI on this
	 * JVM — Google then serves its default certificate
	 * (CN=upload.video.google.com) for fcm.googleapis.com and every push
	 * dies with SSLPeerUnverifiedException (sent=0). The library still does
	 * payload encryption + VAPID signing via preparePost(); we only replace
	 * the wire transport, which sends SNI + hostname verification correctly.
	 */
	private final HttpClient httpClient = HttpClient.newBuilder()
			.version(HttpClient.Version.HTTP_1_1)
			.connectTimeout(Duration.ofSeconds(10))
			.build();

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
		this.executor = Executors.newFixedThreadPool(4, runnable -> {
			Thread thread = new Thread(runnable, "soulsync-web-push");
			thread.setDaemon(true);
			return thread;
		});
		// Separate pool for per-device sends so parallel dispatch can never
		// starve the dispatch pool that waits on it.
		this.sendExecutor = Executors.newFixedThreadPool(8, runnable -> {
			Thread thread = new Thread(runnable, "soulsync-web-push-send");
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
		sendExecutor.shutdownNow();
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
				"Test notification — chat alerts will show the sender name and message here.",
				"/#/matches");
	}

	private Map<String, Object> sendNow(Long profileId, String title, String body, String url) {
		long dispatchStart = System.nanoTime();
		Map<String, Object> stats = new LinkedHashMap<>();
		stats.put("enabled", isEnabled());
		stats.put("profileId", profileId);
		List<PushSubscription> subscriptions;
		try {
			// Always read fresh from DB: a cached (possibly empty) list
			// silently swallowed pushes after re-subscribes/prunes.
			subscriptions = subscriptionRepository.findByProfileId(profileId);
		} catch (Exception e) {
			log.warn("Web Push subscription lookup failed for profile {}: {}", profileId, e.toString());
			stats.put("subscriptions", 0);
			stats.put("sent", 0);
			stats.put("failed", 1);
			return stats;
		}
		if (subscriptions.isEmpty()) {
			log.warn("Web Push to profile {} skipped: NO subscription saved \u2014 device never enabled/synced.", profileId);
			stats.put("subscriptions", 0);
			stats.put("sent", 0);
			stats.put("failed", 0);
			return stats;
		}

		String payload = buildPayload(title, body, url);
		// Generous TTL (1 day): a short 120s TTL made notifications EXPIRE
		// while the phone was in Doze/battery-saver — they never arrived at
		// all. No topic/collapse either: simplest known-good delivery.
		int ttlSeconds = 86400;

		// Parallel dispatch: every device at once, not one-by-one.
		List<CompletableFuture<Boolean>> futures = subscriptions.stream()
				.map(stored -> CompletableFuture.supplyAsync(
						() -> sendToSubscription(profileId, stored, payload, ttlSeconds), sendExecutor))
				.toList();
		int sent = 0;
		int failed = 0;
		for (CompletableFuture<Boolean> future : futures) {
			try {
				if (Boolean.TRUE.equals(future.join())) sent++; else failed++;
			} catch (Exception e) {
				failed++;
			}
		}
		long elapsedMs = (System.nanoTime() - dispatchStart) / 1_000_000;
		log.info("Web Push dispatch profile={} subscriptions={} sent={} failed={} ttl={}s payloadBytes={} elapsedMs={}",
				profileId, subscriptions.size(), sent, failed, ttlSeconds,
					payload.getBytes(StandardCharsets.UTF_8).length, elapsedMs);
		stats.put("subscriptions", subscriptions.size());
		stats.put("sent", sent);
		stats.put("failed", failed);
		stats.put("elapsedMs", elapsedMs);
		return stats;
	}

	private boolean sendToSubscription(Long profileId, PushSubscription stored,
			String payload, int ttlSeconds) {
		long start = System.nanoTime();
		try {
			Notification notification = Notification.builder()
					.endpoint(stored.getEndpoint())
					.userPublicKey(stored.getP256dh())
					.userAuth(stored.getAuth())
					.payload(payload)
					.urgency(Urgency.HIGH)
					.ttl(ttlSeconds)
					.build();
			// AES128GCM explicitly: PushService.send(notification) defaults to
			// legacy AESGCM; modern push services (FCM /wp) want aes128gcm.
			HttpPost prepared = webPush.preparePost(notification, Encoding.AES128GCM);
			byte[] requestBody = prepared.getEntity() == null
					? new byte[0]
					: EntityUtils.toByteArray(prepared.getEntity());
			HttpRequest.Builder requestBuilder = HttpRequest.newBuilder()
					.uri(URI.create(prepared.getURI().toString()))
					.timeout(Duration.ofSeconds(15))
					.POST(HttpRequest.BodyPublishers.ofByteArray(requestBody));
			for (Header header : prepared.getAllHeaders()) {
				// java.net.http rejects restricted headers (host, content-length…);
				// the library only sets TTL/Urgency/Content-*/Authorization/Crypto-Key.
				try {
					requestBuilder.header(header.getName(), header.getValue());
				} catch (IllegalArgumentException ignored) {
					// Restricted header — HttpClient sets it itself.
				}
			}
			HttpResponse<String> response = httpClient.send(requestBuilder.build(),
					HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
			int status = response.statusCode();
			String responseBody = response.body() == null ? "" : response.body();
			if (responseBody.length() > 300) responseBody = responseBody.substring(0, 300);
			long elapsedMs = (System.nanoTime() - start) / 1_000_000;
			if (status == 404 || status == 410) {
				subscriptionRepository.delete(stored);
				log.info("Pruned dead push subscription {} for profile {} (HTTP {}, {}ms).",
						stored.getId(), profileId, status, elapsedMs);
				return false;
			}
			if (status >= 200 && status < 300) {
				log.info("Web Push accepted profile={} subscription={} http={} elapsedMs={}",
						profileId, stored.getId(), status, elapsedMs);
				return true;
			}
			log.warn("Web Push to profile {} returned HTTP {} in {}ms: {}", profileId, status, elapsedMs, responseBody);
			return false;
		} catch (Exception e) {
			log.warn("Web Push to subscription {} (profile {}) failed in {}ms: {}",
					stored.getId(), profileId, (System.nanoTime() - start) / 1_000_000, e.toString());
			return false;
		}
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
