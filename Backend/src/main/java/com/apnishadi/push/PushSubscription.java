package com.apnishadi.push;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.util.HexFormat;

/**
 * One browser/device Web Push subscription belonging to a profile.
 *
 * The endpoint itself is up to 1024 chars, which is too wide for a unique
 * index on MySQL/TiDB (utf8mb4: 1024 * 4 bytes exceeds the index limit),
 * so uniqueness/upsert is keyed on {@code endpointHash} (SHA-256 hex).
 */
@Entity
@Table(
		name = "push_subscriptions",
		indexes = @Index(name = "idx_push_subscriptions_profile_id", columnList = "profile_id")
)
public class PushSubscription {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "profile_id", nullable = false)
	private Long profileId;

	@Column(nullable = false, length = 1024)
	private String endpoint;

	@Column(name = "endpoint_hash", nullable = false, length = 64, unique = true)
	private String endpointHash;

	@Column(nullable = false, length = 512)
	private String p256dh;

	@Column(nullable = false, length = 512)
	private String auth;

	@Column(nullable = false)
	private OffsetDateTime createdAt = OffsetDateTime.now();

	public static String endpointHash(String endpoint) {
		try {
			MessageDigest digest = MessageDigest.getInstance("SHA-256");
			return HexFormat.of().formatHex(digest.digest(endpoint.getBytes(StandardCharsets.UTF_8)));
		} catch (NoSuchAlgorithmException e) {
			// SHA-256 is guaranteed on every JVM; this cannot happen in practice.
			throw new IllegalStateException("SHA-256 not available", e);
		}
	}

	public Long getId() {
		return id;
	}

	public Long getProfileId() {
		return profileId;
	}

	public void setProfileId(Long profileId) {
		this.profileId = profileId;
	}

	public String getEndpoint() {
		return endpoint;
	}

	public void setEndpoint(String endpoint) {
		this.endpoint = endpoint;
		this.endpointHash = endpoint == null ? null : endpointHash(endpoint);
	}

	public String getEndpointHash() {
		return endpointHash;
	}

	public String getP256dh() {
		return p256dh;
	}

	public void setP256dh(String p256dh) {
		this.p256dh = p256dh;
	}

	public String getAuth() {
		return auth;
	}

	public void setAuth(String auth) {
		this.auth = auth;
	}

	public OffsetDateTime getCreatedAt() {
		return createdAt;
	}

	public void setCreatedAt(OffsetDateTime createdAt) {
		this.createdAt = createdAt;
	}
}
