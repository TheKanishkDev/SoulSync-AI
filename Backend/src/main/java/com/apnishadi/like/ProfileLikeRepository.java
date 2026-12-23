package com.apnishadi.like;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface ProfileLikeRepository extends JpaRepository<ProfileLike,Long>{
 List<ProfileLike> findByOwnerProfileIdOrderByCreatedAtDesc(Long ownerProfileId);
 Optional<ProfileLike> findByOwnerProfileIdAndLikedProfileId(Long ownerProfileId,Long likedProfileId);
 void deleteByOwnerProfileIdAndLikedProfileId(Long ownerProfileId,Long likedProfileId);
}
