package com.apnishadi.push;

import jakarta.validation.Valid;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Web Push subscription endpoints. Like the rest of this API there is no
 * auth layer yet, so the profileId is taken from the request body — the
 * same trust model as /api/interest-requests and /api/conversations.
 */
@RestController
@RequestMapping("/api/push")
public class PushController {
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

	@DeleteMapping("/subscriptions")
	public ResponseEntity<Void> unsubscribe(@RequestParam String endpoint) {
		subscriptionRepository.deleteByEndpointHash(PushSubscription.endpointHash(endpoint.trim()));
		return ResponseEntity.noContent().build();
	}

	private PushSubscription upsert(PushSubscriptionRequest command, String endpoint) {
		PushSubscription subscription = subscriptionRepository
				.findByEndpointHash(PushSubscription.endpointHash(endpoint))
				.orElseGet(PushSubscription::new);
		subscription.setProfileId(command.profileId());
		subscription.setEndpoint(endpoint);
		subscription.setP256dh(command.subscription().keys().p256dh().trim());
		subscription.setAuth(command.subscription().keys().auth().trim());
		return subscriptionRepository.save(subscription);
	}
}
