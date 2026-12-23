package com.apnishadi.connection;

import com.apnishadi.profile.Profile;
import com.apnishadi.profile.ProfilePrivacyService;

import java.time.OffsetDateTime;

public record InterestRequestResponse(
		Long id,
		Profile senderProfile,
		Profile receiverProfile,
		InterestRequestStatus status,
		Long conversationId,
		OffsetDateTime createdAt,
		OffsetDateTime respondedAt
) {
	static InterestRequestResponse from(InterestRequest request, ProfilePrivacyService privacy, Long viewerId) {
		Long conversationId = request.getConversation() == null ? null : request.getConversation().getId();
		return new InterestRequestResponse(
				request.getId(),
				privacy.sanitize(request.getSenderProfile(), viewerId),
				privacy.sanitize(request.getReceiverProfile(), viewerId),
				request.getStatus(),
				conversationId,
				request.getCreatedAt(),
				request.getRespondedAt()
		);
	}
}
