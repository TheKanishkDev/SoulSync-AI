package com.apnishadi.profileview;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.OffsetDateTime;

/** One row per (viewer, viewed) pair; re-viewing updates viewedAt. */
@Entity
@Table(
		name = "profile_views",
		uniqueConstraints = @UniqueConstraint(
				name = "uq_profile_views_pair",
				columnNames = {"viewer_profile_id", "viewed_profile_id"}),
		indexes = @Index(name = "idx_profile_views_viewed", columnList = "viewed_profile_id, viewed_at")
)
public class ProfileView {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "viewer_profile_id", nullable = false)
	private Long viewerProfileId;

	@Column(name = "viewed_profile_id", nullable = false)
	private Long viewedProfileId;

	@Column(name = "viewed_at", nullable = false)
	private OffsetDateTime viewedAt = OffsetDateTime.now();

	public Long getId() { return id; }
	public Long getViewerProfileId() { return viewerProfileId; }
	public void setViewerProfileId(Long viewerProfileId) { this.viewerProfileId = viewerProfileId; }
	public Long getViewedProfileId() { return viewedProfileId; }
	public void setViewedProfileId(Long viewedProfileId) { this.viewedProfileId = viewedProfileId; }
	public OffsetDateTime getViewedAt() { return viewedAt; }
	public void setViewedAt(OffsetDateTime viewedAt) { this.viewedAt = viewedAt; }
}
