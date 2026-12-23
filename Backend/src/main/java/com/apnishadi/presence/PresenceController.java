package com.apnishadi.presence;
import org.springframework.web.bind.annotation.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
/** Real presence: heartbeat while app open (25s), typing signal per
 *  conversation. In-memory with expiry — online = heartbeat <45s old,
 *  typing = signal <6s old. No fake online. */
@RestController
@RequestMapping("/api/presence")
public class PresenceController {
 record State(Instant lastSeen, Long typingConversationId, Instant typingAt) {}
 private final Map<Long,State> states=new ConcurrentHashMap<>();
 public record Heartbeat(Long typingConversationId) {}
 public record Presence(boolean online, boolean typing, String lastSeen) {}
 @PostMapping("/{profileId}/heartbeat")
 public Presence heartbeat(@PathVariable Long profileId, @RequestBody(required=false) Heartbeat hb){
   Instant now=Instant.now();
   Long typingConv=hb==null?null:hb.typingConversationId();
   states.put(profileId,new State(now,typingConv,typingConv==null?null:now));
   return new Presence(true,typingConv!=null,now.toString());
 }
 @GetMapping("/{profileId}")
 public Presence presence(@PathVariable Long profileId,@RequestParam(required=false) Long conversationId){
   State st=states.get(profileId); Instant now=Instant.now();
   if(st==null) return new Presence(false,false,null);
   boolean online=Duration.between(st.lastSeen(),now).getSeconds()<45;
   boolean typing=online&&conversationId!=null&&conversationId.equals(st.typingConversationId())
     &&st.typingAt()!=null&&Duration.between(st.typingAt(),now).getSeconds()<6;
   return new Presence(online,typing,st.lastSeen().toString());
 }
}
