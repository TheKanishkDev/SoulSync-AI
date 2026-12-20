package com.apnishadi.push;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body of POST /api/push/subscriptions. Mirrors the browser's
 * PushSubscription.toJSON() shape:
 * { "profileId": 1, "subscription": { "endpoint": "...", "keys": { "p256dh": "...", "auth": "..." } } }
 */
public record PushSubscriptionRequest(
		@NotNull Long profileId,
		@NotNull @Valid Subscription subscription
) {
	public record Subscription(
			@NotBlank @Size(max = 1024) String endpoint,
			@NotNull @Valid Keys keys
	) {
	}

	public record Keys(
			@NotBlank @Size(max = 512) String p256dh,
			@NotBlank @Size(max = 512) String auth
	) {
	}
}
