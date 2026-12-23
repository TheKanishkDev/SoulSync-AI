package com.apnishadi.connection;

import com.apnishadi.profile.Profile;
import com.apnishadi.profile.ProfilePrivacyService;

import java.time.OffsetDateTime;

public record ConversationResponse(
		Long id,
		Long interestRequestId,
		Profile profileOne,
		Profile profileTwo,
		OffsetDateTime createdAt
) {
	static ConversationResponse from(Conversation conversation, ProfilePrivacyService privacy, Long viewerId) {
		return from(conversation, privacy, privacy.prepare(viewerId,
				java.util.List.of(conversation.getProfileOne(), conversation.getProfileTwo())));
	}
	static ConversationResponse from(Conversation conversation, ProfilePrivacyService privacy, ProfilePrivacyService.Context ctx) {
		return new ConversationResponse(
				conversation.getId(),
				conversation.getInterestRequest().getId(),
				privacy.sanitize(conversation.getProfileOne(), ctx),
				privacy.sanitize(conversation.getProfileTwo(), ctx),
				conversation.getCreatedAt()
		);
	}
}
