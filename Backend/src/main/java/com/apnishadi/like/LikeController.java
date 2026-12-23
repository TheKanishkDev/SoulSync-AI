package com.apnishadi.like;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.util.List;
@RestController
@RequestMapping("/api/likes")
public class LikeController {
 private final ProfileLikeRepository repo;
 public LikeController(ProfileLikeRepository repo){this.repo=repo;}
 @GetMapping
 public List<Long> likedIds(@RequestParam Long profileId){
  return repo.findByOwnerProfileIdOrderByCreatedAtDesc(profileId).stream().map(ProfileLike::getLikedProfileId).toList();
 }
 @PostMapping("/{ownerId}/{likedId}")
 public ResponseEntity<Void> like(@PathVariable Long ownerId,@PathVariable Long likedId){
  if(!ownerId.equals(likedId)&&repo.findByOwnerProfileIdAndLikedProfileId(ownerId,likedId).isEmpty())
   repo.save(new ProfileLike(ownerId,likedId));
  return ResponseEntity.noContent().build();
 }
 @DeleteMapping("/{ownerId}/{likedId}")
 @Transactional
 public ResponseEntity<Void> unlike(@PathVariable Long ownerId,@PathVariable Long likedId){
  repo.deleteByOwnerProfileIdAndLikedProfileId(ownerId,likedId);
  return ResponseEntity.noContent().build();
 }
}
