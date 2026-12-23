package com.apnishadi.connection;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

public interface InterestRequestRepository extends JpaRepository<InterestRequest, Long> {
	@Query("""
			select distinct r from InterestRequest r join fetch r.senderProfile join fetch r.receiverProfile left join fetch r.conversation
			where (:box = 'incoming' and r.receiverProfile.id = :profileId)
			   or (:box = 'outgoing' and r.senderProfile.id = :profileId)
			   or (:box = 'all' and (r.senderProfile.id = :profileId or r.receiverProfile.id = :profileId))
			order by r.createdAt desc
			""")
	List<InterestRequest> findForProfile(@Param("profileId") Long profileId, @Param("box") String box);

	@Query("""
			select r from InterestRequest r
			where ((r.senderProfile.id = :profileOneId and r.receiverProfile.id = :profileTwoId)
			    or (r.senderProfile.id = :profileTwoId and r.receiverProfile.id = :profileOneId))
			order by r.createdAt desc
			""")
	List<InterestRequest> findBetweenProfiles(@Param("profileOneId") Long profileOneId, @Param("profileTwoId") Long profileTwoId);

	@Query("""
			select r from InterestRequest r join fetch r.senderProfile join fetch r.receiverProfile
			where r.status = com.apnishadi.connection.InterestRequestStatus.ACCEPTED
			  and ((r.senderProfile.id = :viewerId and r.receiverProfile.id in :ids)
			    or (r.receiverProfile.id = :viewerId and r.senderProfile.id in :ids))
			""")
	java.util.List<InterestRequest> findAcceptedBetween(@Param("viewerId") Long viewerId, @Param("ids") java.util.Collection<Long> ids);

	Optional<InterestRequest> findFirstBySenderProfileIdAndReceiverProfileIdAndStatusOrderByCreatedAtDesc(
			Long senderProfileId,
			Long receiverProfileId,
			InterestRequestStatus status
	);
	@Modifying
	@Transactional
	@Query("DELETE FROM InterestRequest r WHERE r.senderProfile.id = :profileId")
	void deleteAllSentRequests(@Param("profileId") Long profileId);

	@Modifying
	@Transactional
	@Query("DELETE FROM InterestRequest r WHERE r.receiverProfile.id = :profileId")
	void deleteAllReceivedRequests(@Param("profileId") Long profileId);
}
