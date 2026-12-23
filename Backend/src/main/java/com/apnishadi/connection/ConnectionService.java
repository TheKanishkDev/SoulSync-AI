package com.apnishadi.connection;

import com.apnishadi.profile.Profile;
import com.apnishadi.profile.ProfileRepository;
import com.apnishadi.profile.ProfilePrivacyService;
import com.apnishadi.push.PushService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.FORBIDDEN;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class ConnectionService {
	private final ProfileRepository profileRepository;
	private final InterestRequestRepository interestRequestRepository;
	private final ConversationRepository conversationRepository;
	private final ChatMessageRepository chatMessageRepository;
	private final ChatMessageBroadcaster chatMessageBroadcaster;
	private final PushService pushService;
	private final ProfilePrivacyService privacy;

	public ConnectionService(
			ProfileRepository profileRepository,
			InterestRequestRepository interestRequestRepository,
			ConversationRepository conversationRepository,
			ChatMessageRepository chatMessageRepository,
			ChatMessageBroadcaster chatMessageBroadcaster,
			PushService pushService,
			ProfilePrivacyService privacy
	) {
		this.profileRepository = profileRepository;
		this.interestRequestRepository = interestRequestRepository;
		this.conversationRepository = conversationRepository;
		this.chatMessageRepository = chatMessageRepository;
		this.chatMessageBroadcaster = chatMessageBroadcaster;
		this.pushService = pushService;
		this.privacy = privacy;
	}

	public List<InterestRequestResponse> getRequests(Long profileId, String box) {
		String normalizedBox = box == null || box.isBlank() ? "incoming" : box.trim().toLowerCase();
		var requests = interestRequestRepository.findForProfile(profileId, normalizedBox);
		var profiles = new java.util.ArrayList<Profile>();
		requests.forEach(r -> { profiles.add(r.getSenderProfile()); profiles.add(r.getReceiverProfile()); });
		var ctx = privacy.prepare(profileId, profiles);
		return requests.stream().map(r -> InterestRequestResponse.from(r, privacy, ctx)).toList();
	}

	@Transactional
	public InterestRequestResponse sendRequest(CreateInterestRequest command) {
		if (command.senderProfileId().equals(command.receiverProfileId())) {
			throw new ResponseStatusException(BAD_REQUEST, "You cannot send an interest request to yourself");
		}

		Profile sender = getProfile(command.senderProfileId());
		Profile receiver = getProfile(command.receiverProfileId());

		List<InterestRequest> existingRequests =
				interestRequestRepository.findBetweenProfiles(sender.getId(), receiver.getId());
		if (!existingRequests.isEmpty()) {
			InterestRequest existing = existingRequests.getFirst();
			if (existing.getStatus() != InterestRequestStatus.DECLINED) {
				return InterestRequestResponse.from(existing, privacy, sender.getId());
			}
			// Declined earlier: allow reaching out again by resetting the same
			// record to a fresh pending request in the new direction.
			existing.setSenderProfile(sender);
			existing.setReceiverProfile(receiver);
			existing.setStatus(InterestRequestStatus.PENDING);
			existing.setCreatedAt(OffsetDateTime.now());
			existing.setRespondedAt(null);
			InterestRequestResponse resent =
					InterestRequestResponse.from(interestRequestRepository.save(existing), privacy, sender.getId());
			safePush(receiver.getId(), displayName(sender),
					"Sent you an interest request \uD83D\uDC9B",
					"/#/matches/requests");
			return resent;
		}

		InterestRequest request = new InterestRequest();
		request.setSenderProfile(sender);
		request.setReceiverProfile(receiver);
		InterestRequestResponse response =
				InterestRequestResponse.from(interestRequestRepository.save(request), privacy, sender.getId());
		safePush(receiver.getId(), displayName(sender),
				"Sent you an interest request \uD83D\uDC9B",
				"/#/matches/requests");
		return response;
	}

	@Transactional
	public ConversationResponse acceptRequest(Long requestId, Long receiverProfileId) {
		InterestRequest request = getRequest(requestId);
		if (!request.getReceiverProfile().getId().equals(receiverProfileId)) {
			throw new ResponseStatusException(FORBIDDEN, "Only the receiver can accept this request");
		}
		boolean wasAlreadyAccepted = request.getStatus() == InterestRequestStatus.ACCEPTED;
		request.setStatus(InterestRequestStatus.ACCEPTED);
		request.setRespondedAt(OffsetDateTime.now());
		interestRequestRepository.save(request);

		Conversation conversation = conversationRepository.findByInterestRequestId(requestId)
				.orElseGet(() -> createConversation(request));
		if (!wasAlreadyAccepted) {
			safePush(request.getSenderProfile().getId(), displayName(request.getReceiverProfile()),
					"Accepted your interest \u2014 your private chat is open \uD83D\uDC9B",
					"/#/matches/chat/" + conversation.getId());
		}
		return ConversationResponse.from(conversation, privacy, receiverProfileId);
	}

	@Transactional
	public InterestRequestResponse declineRequest(Long requestId, Long receiverProfileId) {
		InterestRequest request = getRequest(requestId);
		if (!request.getReceiverProfile().getId().equals(receiverProfileId)) {
			throw new ResponseStatusException(FORBIDDEN, "Only the receiver can decline this request");
		}
		request.setStatus(InterestRequestStatus.DECLINED);
		request.setRespondedAt(OffsetDateTime.now());
		return InterestRequestResponse.from(interestRequestRepository.save(request), privacy, receiverProfileId);
	}

	@Transactional
	public void withdrawRequest(Long requestId, Long senderProfileId) {
		InterestRequest request = getRequest(requestId);
		if (!request.getSenderProfile().getId().equals(senderProfileId)) {
			throw new ResponseStatusException(FORBIDDEN, "Only the sender can withdraw this request");
		}
		if (request.getStatus() != InterestRequestStatus.PENDING) {
			throw new ResponseStatusException(BAD_REQUEST, "Only a pending request can be withdrawn");
		}
		// Unsend: delete the pending record entirely so the receiver no
		// longer sees it and the sender can send a fresh request later.
		interestRequestRepository.delete(request);
	}

	@Transactional
	public void unfollowRequest(Long requestId, Long profileId) {
		InterestRequest request = getRequest(requestId);
		boolean party = request.getSenderProfile().getId().equals(profileId)
				|| request.getReceiverProfile().getId().equals(profileId);
		if (!party) throw new ResponseStatusException(FORBIDDEN, "Only a connected person can unfollow");
		if (request.getStatus() != InterestRequestStatus.ACCEPTED)
			throw new ResponseStatusException(BAD_REQUEST, "Only an accepted connection can be removed");
		// End connection fully: chat + messages deleted, request deleted so
		// privacy re-hides phone/photo and either side can Connect again.
		conversationRepository.findByInterestRequestId(requestId).ifPresent(conv -> {
			chatMessageRepository.deleteAll(chatMessageRepository.findByConversationIdOrderByCreatedAtAsc(conv.getId()));
			conversationRepository.delete(conv);
		});
		interestRequestRepository.delete(request);
	}

	public List<ConversationResponse> getConversations(Long profileId) {
		var conversations = conversationRepository.findForProfile(profileId);
		var profiles = new java.util.ArrayList<Profile>();
		conversations.forEach(c -> { profiles.add(c.getProfileOne()); profiles.add(c.getProfileTwo()); });
		var ctx = privacy.prepare(profileId, profiles);
		return conversations.stream().map(c -> ConversationResponse.from(c, privacy, ctx)).toList();
	}

	public List<ChatMessageResponse> getMessages(Long conversationId, Long profileId) {
		Conversation conversation = getConversation(conversationId);
		requireParticipant(conversation, profileId);
		return chatMessageRepository.findByConversationIdOrderByCreatedAtAsc(conversationId).stream()
				.map(ChatMessageResponse::from)
				.toList();
	}

	@Transactional
	public ChatMessageResponse sendMessage(Long conversationId, SendChatMessageRequest command) {
		Conversation conversation = getConversation(conversationId);
		requireParticipant(conversation, command.senderProfileId());

		Profile sender = getProfile(command.senderProfileId());
		ChatMessage message = new ChatMessage();
		message.setConversation(conversation);
		message.setSenderProfile(sender);
		message.setMessage(command.message().trim());
		ChatMessageResponse response = ChatMessageResponse.from(chatMessageRepository.save(message));
		chatMessageBroadcaster.broadcast(response);
		Profile recipient = conversation.getProfileOne().getId().equals(sender.getId())
				? conversation.getProfileTwo()
				: conversation.getProfileOne();
		safePush(recipient.getId(), displayName(sender),
				preview(message.getMessage()),
				"/#/matches/chat/" + conversation.getId());
		return response;
	}

	/**
	 * Push is best-effort decoration on top of the real operation: it is
	 * deferred to after-commit and async inside PushService, and this
	 * guard makes doubly sure a push failure can never fail the request.
	 */
	private void safePush(Long profileId, String title, String body, String url) {
		try {
			pushService.sendToProfile(profileId, title, body, url);
		} catch (Exception ignored) {
			// Notifications must never break chat / interest flows.
		}
	}

	private static String displayName(Profile profile) {
		return profile.getFullName() == null || profile.getFullName().isBlank()
				? "Someone"
				: profile.getFullName().trim();
	}

	private static String preview(String message) {
		if (message == null || message.isBlank()) {
			return "Sent you a message";
		}
		String trimmed = message.trim().replaceAll("\\s+", " ");
		return trimmed.length() <= 120 ? trimmed : trimmed.substring(0, 117) + "\u2026";
	}

	private Conversation createConversation(InterestRequest request) {
		Conversation conversation = new Conversation();
		conversation.setInterestRequest(request);
		conversation.setProfileOne(request.getSenderProfile());
		conversation.setProfileTwo(request.getReceiverProfile());
		return conversationRepository.save(conversation);
	}

	private Profile getProfile(Long profileId) {
		return profileRepository.findById(profileId)
				.orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Profile not found"));
	}

	private InterestRequest getRequest(Long requestId) {
		return interestRequestRepository.findById(requestId)
				.orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Interest request not found"));
	}

	private Conversation getConversation(Long conversationId) {
		return conversationRepository.findById(conversationId)
				.orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Conversation not found"));
	}

	private static void requireParticipant(Conversation conversation, Long profileId) {
		if (!conversation.getProfileOne().getId().equals(profileId)
				&& !conversation.getProfileTwo().getId().equals(profileId)) {
			throw new ResponseStatusException(FORBIDDEN, "Profile is not part of this conversation");
		}
	}
}
