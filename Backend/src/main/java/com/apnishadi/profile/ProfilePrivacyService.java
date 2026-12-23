package com.apnishadi.profile;
import com.apnishadi.auth.AccountRepository;
import com.apnishadi.connection.InterestRequestRepository;
import com.apnishadi.connection.InterestRequestStatus;
import org.springframework.stereotype.Service;
import java.util.Objects;
@Service
public class ProfilePrivacyService {
 private final InterestRequestRepository interests; private final AccountRepository accounts;
 public ProfilePrivacyService(InterestRequestRepository i, AccountRepository a){interests=i;accounts=a;}
 public boolean mutual(Long a, Long b){
   if(a==null||b==null) return false;
   return interests.findBetweenProfiles(a,b).stream().anyMatch(r->r.getStatus()==InterestRequestStatus.ACCEPTED);
 }
 /** Returns a detached copy safe to serialize for viewerId (null = anonymous).
  *  Hot path (polled request/conversation lists): only query mutual/account
  *  when a privacy flag actually requires it. */
 public Profile sanitize(Profile p, Long viewerId){
   if(p==null) return null;
   Profile c=p.copy();
   boolean owner=Objects.equals(viewerId,p.getId());
   boolean photoPrivate="mutual".equalsIgnoreCase(p.getPhotoVisibility());
   boolean phonePrivate=Boolean.TRUE.equals(p.getHidePhoneUntilMutual());
   boolean mutual=owner || ((!photoPrivate && !phonePrivate) ? false : mutual(viewerId,p.getId()));
   if(photoPrivate && !mutual){c.setPhotoUrl(null);c.setPhotoHidden(true);}
   if(!phonePrivate || mutual){
     accounts.findByProfileId(p.getId()).ifPresent(acc->c.setPhone(acc.getPhone()));
   } else c.setPhoneHidden(true);
   return c;
 }
}
