package com.apnishadi.ai;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record AiChatRequest(
		@NotNull Long profileOneId,
		@NotNull Long profileTwoId,
		@NotBlank String message,
		@Valid @Size(max = 20) List<HistoryMessage> history,
		Boolean firstMessage
) {
	public record HistoryMessage(
			@NotBlank @Size(max = 20) String role,
			@NotBlank @Size(max = 2000) String content
	) {
	}
}
