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
		return new ConversationResponse(
				conversation.getId(),
				conversation.getInterestRequest().getId(),
				privacy.sanitize(conversation.getProfileOne(), viewerId),
				privacy.sanitize(conversation.getProfileTwo(), viewerId),
				conversation.getCreatedAt()
		);
	}
}
