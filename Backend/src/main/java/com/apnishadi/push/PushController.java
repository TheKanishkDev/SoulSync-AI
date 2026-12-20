package com.apnishadi.push;

import jakarta.validation.Valid;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Web Push subscription endpoints. Like the rest of this API there is no
 * auth layer yet, so the profileId is taken from the request body — the
 * same trust model as /api/interest-requests and /api/conversations.
 */
@RestController
@RequestMapping("/api/push")
public class PushController {
	private static final Logger log = LoggerFactory.getLogger(PushController.class);
	private final PushService pushService;
	private final PushSubscriptionRepository subscriptionRepository;

	public PushController(PushService pushService, PushSubscriptionRepository subscriptionRepository) {
		this.pushService = pushService;
		this.subscriptionRepository = subscriptionRepository;
	}

	public record VapidPublicKeyResponse(String publicKey, boolean enabled) {
	}

	@GetMapping("/vapid-public-key")
	public VapidPublicKeyResponse vapidPublicKey() {
		return new VapidPublicKeyResponse(pushService.getPublicKey(), pushService.isEnabled());
	}

	/**
	 * Upsert by endpoint: re-subscribing the same device (or a different
	 * profile logging in on it) updates the existing row instead of
	 * creating duplicates.
	 */
	@PostMapping("/subscriptions")
	public ResponseEntity<Map<String, Object>> subscribe(@Valid @RequestBody PushSubscriptionRequest command) {
		String endpoint = command.subscription().endpoint().trim();
		try {
			PushSubscription saved = upsert(command, endpoint);
			return ResponseEntity.ok(Map.of("subscribed", true, "id", saved.getId()));
		} catch (DataIntegrityViolationException race) {
			// Two concurrent subscribes for the same endpoint: the loser
			// retries once and lands on the winner's row.
			PushSubscription saved = upsert(command, endpoint);
			return ResponseEntity.ok(Map.of("subscribed", true, "id", saved.getId()));
		}
	}

	/** Send a test push to every device saved for this profile. */
	@PostMapping("/test/{profileId}")
	public Map<String, Object> test(@PathVariable Long profileId) {
		log.info("Web Push test requested for profile {}.", profileId);
		return pushService.sendTest(profileId);
	}

	/** How many device subscriptions are saved for this profile. */
	@GetMapping("/subscriptions/count/{profileId}")
	public Map<String, Object> count(@PathVariable Long profileId) {
		return Map.of("profileId", profileId,
				"subscriptions", subscriptionRepository.findByProfileId(profileId).size(),
				"enabled", pushService.isEnabled());
	}

	@DeleteMapping("/subscriptions")
	public ResponseEntity<Void> unsubscribe(@RequestParam String endpoint) {
		subscriptionRepository.deleteByEndpointHash(PushSubscription.endpointHash(endpoint.trim()));
		pushService.invalidateSubscriptionCache();
		return ResponseEntity.noContent().build();
	}

	/** Browsers emit base64url without padding; normalise defensively so the
	 *  web-push library's URL decoder always gets clean keys. */
	private static String normalizeKey(String key) {
		return key == null ? "" : key.trim().replaceAll("\\s+", "")
				.replace('+', '-').replace('/', '_');
	}

	private PushSubscription upsert(PushSubscriptionRequest command, String endpoint) {
		PushSubscription subscription = subscriptionRepository
				.findByEndpointHash(PushSubscription.endpointHash(endpoint))
				.orElseGet(PushSubscription::new);
		subscription.setProfileId(command.profileId());
		subscription.setEndpoint(endpoint);
		subscription.setP256dh(normalizeKey(command.subscription().keys().p256dh()));
		subscription.setAuth(normalizeKey(command.subscription().keys().auth()));
		PushSubscription saved = subscriptionRepository.save(subscription);
		pushService.invalidateSubscriptionCache(saved.getProfileId());
		log.info("Web Push subscription saved: id={} profileId={} p256dhLen={} authLen={}",
				saved.getId(), saved.getProfileId(),
				saved.getP256dh().length(), saved.getAuth().length());
		return saved;
	}
}
