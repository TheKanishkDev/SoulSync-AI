package com.apnishadi.profileview;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProfileViewRepository extends JpaRepository<ProfileView, Long> {
	Optional<ProfileView> findByViewerProfileIdAndViewedProfileId(Long viewerProfileId, Long viewedProfileId);

	List<ProfileView> findByViewedProfileIdOrderByViewedAtDesc(Long viewedProfileId);
}
