package com.apnishadi.profile;
import com.apnishadi.auth.Account;
import com.apnishadi.auth.AccountRepository;
import com.apnishadi.connection.InterestRequestRepository;
import com.apnishadi.connection.InterestRequestStatus;
import org.springframework.stereotype.Service;
import java.util.*;
import java.util.stream.Collectors;
@Service
public class ProfilePrivacyService {
 private final InterestRequestRepository interests; private final AccountRepository accounts;
 public ProfilePrivacyService(InterestRequestRepository i, AccountRepository a){interests=i;accounts=a;}

 /** Preloaded privacy data for a whole list: 2 queries total instead of
  *  2 queries per profile (the N+1 that made polled lists take ~45s). */
 public record Context(Long viewerId, Set<Long> mutualIds, Map<Long,String> phones) {}
 public Context prepare(Long viewerId, Collection<Profile> profiles){
   Set<Long> ids=profiles.stream().filter(Objects::nonNull).map(Profile::getId).filter(Objects::nonNull).collect(Collectors.toSet());
   Set<Long> mutual=new HashSet<>();
   if(viewerId!=null && !ids.isEmpty()){
     interests.findAcceptedBetween(viewerId, ids).forEach(r->{
       mutual.add(r.getSenderProfile().getId()); mutual.add(r.getReceiverProfile().getId());});
     mutual.remove(viewerId);
   }
   Map<Long,String> phones=new HashMap<>();
   if(!ids.isEmpty()) accounts.findByProfileIdIn(ids).forEach(a->{
     if(a.getProfile()!=null) phones.put(a.getProfile().getId(), a.getPhone());});
   return new Context(viewerId, mutual, phones);
 }
 public Profile sanitize(Profile p, Context ctx){
   if(p==null) return null;
   Profile c=p.copy();
   boolean owner=Objects.equals(ctx.viewerId(),p.getId());
   boolean mutual=owner||ctx.mutualIds().contains(p.getId());
   if("mutual".equalsIgnoreCase(p.getPhotoVisibility()) && !mutual){c.setPhotoUrl(null);c.setPhotoHidden(true);}
   if(!Boolean.TRUE.equals(p.getHidePhoneUntilMutual()) || mutual){
     String phone=ctx.phones().get(p.getId()); if(phone!=null) c.setPhone(phone);
   } else c.setPhoneHidden(true);
   return c;
 }
 public boolean mutual(Long a, Long b){
   if(a==null||b==null) return false;
   return interests.findBetweenProfiles(a,b).stream().anyMatch(r->r.getStatus()==InterestRequestStatus.ACCEPTED);
 }
 public Profile sanitize(Profile p, Long viewerId){
   if(p==null) return null;
   return sanitize(p, prepare(viewerId, List.of(p)));
 }
}
