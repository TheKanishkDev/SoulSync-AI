package com.apnishadi.like;
import jakarta.persistence.*;
import java.time.OffsetDateTime;
/** Real outgoing like: owner liked likedProfile. Server is source of
 *  truth for the Liked list/count (was localStorage-only, stale). */
@Entity
@Table(uniqueConstraints=@UniqueConstraint(columnNames={"owner_profile_id","liked_profile_id"}))
public class ProfileLike {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Column(name="owner_profile_id",nullable=false) private Long ownerProfileId;
 @Column(name="liked_profile_id",nullable=false) private Long likedProfileId;
 private OffsetDateTime createdAt=OffsetDateTime.now();
 public ProfileLike(){}
 public ProfileLike(Long owner,Long liked){ownerProfileId=owner;likedProfileId=liked;}
 public Long getId(){return id;}
 public Long getOwnerProfileId(){return ownerProfileId;}
 public Long getLikedProfileId(){return likedProfileId;}
 public OffsetDateTime getCreatedAt(){return createdAt;}
}
