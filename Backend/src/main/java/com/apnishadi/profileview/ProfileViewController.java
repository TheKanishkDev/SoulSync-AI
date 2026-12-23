package com.apnishadi.profileview;

import com.apnishadi.profile.Profile;
import com.apnishadi.profile.ProfileRepository;
import com.apnishadi.profile.ProfilePrivacyService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Real profile-view tracking ("Who viewed me").
 * Same trust model as the rest of the API (no auth layer yet):
 * ids come from the request body, like /api/interest-requests.
 */
@RestController
@RequestMapping("/api/profile-views")
public class ProfileViewController {
	private static final Logger log = LoggerFactory.getLogger(ProfileViewController.class);
	private final ProfileViewRepository viewRepository;
	private final ProfileRepository profileRepository;
	private final ProfilePrivacyService privacy;

	public ProfileViewController(ProfileViewRepository viewRepository, ProfileRepository profileRepository, ProfilePrivacyService privacy) {
		this.viewRepository = viewRepository;
		this.profileRepository = profileRepository;
		this.privacy = privacy;
	}

	public record RecordViewRequest(@NotNull Long viewerId, @NotNull Long viewedId) {
	}

	public record ViewerSummary(Long id, String fullName, Integer age, String city,
			String profession, String photoUrl) {
		static ViewerSummary of(Profile p) {
			return new ViewerSummary(p.getId(), p.getFullName(), p.getAge(), p.getCity(),
					p.getProfession(), p.getPhotoUrl());
		}
	}

	public record ProfileViewResponse(ViewerSummary viewer, OffsetDateTime viewedAt) {
	}

	/** Record a view. Self-views are ignored; re-views just refresh the timestamp. */
	@PostMapping
	public ResponseEntity<Map<String, Object>> record(@Valid @RequestBody RecordViewRequest command) {
		Long viewerId = command.viewerId();
		Long viewedId = command.viewedId();
		if (Objects.equals(viewerId, viewedId)) {
			return ResponseEntity.ok(Map.of("recorded", false, "reason", "self-view"));
		}
		try {
			ProfileView saved = upsert(viewerId, viewedId);
			return ResponseEntity.ok(Map.of("recorded", true, "id", saved.getId()));
		} catch (DataIntegrityViolationException race) {
			// Concurrent first views of the same pair: retry lands on the winner's row.
			ProfileView saved = upsert(viewerId, viewedId);
			return ResponseEntity.ok(Map.of("recorded", true, "id", saved.getId()));
		}
	}

	/** Who viewed this profile, newest first. Deleted viewer profiles are skipped. */
	@GetMapping("/{profileId}")
	public List<ProfileViewResponse> viewersOf(@PathVariable Long profileId) {
		// Batch: one findAllById + one privacy prepare (was 3 queries/viewer).
		var views = viewRepository.findByViewedProfileIdOrderByViewedAtDesc(profileId);
		var viewers = profileRepository.findAllById(
				views.stream().map(ProfileView::getViewerProfileId).distinct().toList());
		var byId = viewers.stream().collect(java.util.stream.Collectors.toMap(Profile::getId, v -> v));
		var ctx = privacy.prepare(profileId, viewers);
		return views.stream()
				.map(view -> {
					Profile viewer = byId.get(view.getViewerProfileId());
					return viewer == null ? null
							: new ProfileViewResponse(ViewerSummary.of(privacy.sanitize(viewer, ctx)), view.getViewedAt());
				})
				.filter(Objects::nonNull)
				.toList();
	}

	private ProfileView upsert(Long viewerId, Long viewedId) {
		ProfileView view = viewRepository
				.findByViewerProfileIdAndViewedProfileId(viewerId, viewedId)
				.orElseGet(ProfileView::new);
		view.setViewerProfileId(viewerId);
		view.setViewedProfileId(viewedId);
		view.setViewedAt(OffsetDateTime.now());
		ProfileView saved = viewRepository.save(view);
		log.info("Profile view recorded: viewer={} viewed={}", viewerId, viewedId);
		return saved;
	}
}
