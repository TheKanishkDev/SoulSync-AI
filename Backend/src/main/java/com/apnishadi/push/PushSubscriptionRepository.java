package com.apnishadi.push;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, Long> {
	List<PushSubscription> findByProfileId(Long profileId);

	Optional<PushSubscription> findByEndpointHash(String endpointHash);

	@Modifying
	@Transactional
	long deleteByEndpointHash(String endpointHash);
}
