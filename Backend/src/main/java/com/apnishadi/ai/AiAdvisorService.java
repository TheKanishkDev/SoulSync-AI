package com.apnishadi.ai;

import com.apnishadi.match.MatchReport;
import com.apnishadi.profile.Profile;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;

@Service
public class AiAdvisorService {
	private static final Logger LOGGER = LoggerFactory.getLogger(AiAdvisorService.class);

	private static final String ADVISOR_INSTRUCTIONS = """
			You are SoulSync AI's AI compatibility advisor for an Indian matrimony app.
			Be warm, practical, respectful and direct.
			Do not promise marriage success. Do not say a marriage will definitely last.
			You may answer normal user questions that are not about marriage or the opened match.
			When the user asks about the opened match, compare the two profiles and backend statistics.
			When comparing profiles, give balanced guidance: strengths, concerns, exact topics to discuss, and a next-step suggestion.
			Keep advice suitable for a user and their family to read.
			Conversation rules (highest priority):
			- Greet the user (Hello/Hi/Namaste, by name, or "pleasure to help you") ONLY when the prompt says this is the first message. On every later message, never open with a greeting, the user's name, or any pleasantry — start directly with the answer.
			- Answer only what the user actually asked. Do not volunteer a full compatibility analysis, strengths/concerns sections, or profile comparison unless the question asks for it.
			- Be concise by default: 2-4 short sentences, under about 120 words. No headings, no bullet lists, unless the user asks for a list.
			- Give a deep/detailed analysis ONLY when the user explicitly asks for depth (deep, detailed, analysis, explain in detail, vistar se, etc.), or when asked to generate a compatibility report. Then structured sections are welcome.
			- Use the conversation history for continuity; do not re-introduce yourself or repeat points already made.
			""";

	private final AiClientRouter aiClientRouter;

	public AiAdvisorService(AiClientRouter aiClientRouter) {
		this.aiClientRouter = aiClientRouter;
	}

	public String writeNarrative(MatchReport report) {
		String input = """
				Create a detailed but concise marriage compatibility report.
				Use clear short sections with these labels: Best signs, Discuss carefully, Questions to ask, Next step.
				Do not use markdown tables.
				Keep bullet points short enough for a mobile screen.

				Profile A:
				%s

				Profile B:
				%s

				Backend compatibility summary:
				Overall score: %d/100
				Statistics: %s
				Strengths: %s
				Concerns: %s
				Recommended questions: %s
				Recommendation: %s
				""".formatted(
				profileText(report.profileOne()),
				profileText(report.profileTwo()),
				report.overallScore(),
				report.statistics(),
				report.strengths(),
				report.concerns(),
				report.questionsToAsk(),
				report.recommendation()
		);
		return createTextResponse(input).text();
	}

	public AiChatResponse chat(Profile userProfile, Profile matchProfile, String userMessage, MatchReport report,
			List<AiChatRequest.HistoryMessage> history, Boolean firstMessage) {
		boolean isFirst = firstMessage != null ? firstMessage
				: (history == null || history.isEmpty());
		boolean deep = wantsDeepAnalysis(userMessage);
		String input = """
				The logged-in user is Profile A. The opened match is Profile B.
				This is %s message in the conversation.
				%s
				%s
				First decide intent from the user question.
				If the question is general or unrelated, answer it naturally and briefly.
				Only use both profiles and the backend report when the question is actually about this person/match; even then answer just the part asked.

				Conversation so far (oldest first):
				%s

				Profile A:
				%s

				Profile B:
				%s

				Backend report:
				Score: %d/100
				Statistics: %s
				Strengths: %s
				Concerns: %s

				User question:
				%s
				""".formatted(
				isFirst ? "the FIRST" : "a FOLLOW-UP (not the first)",
				isFirst
						? "A short, warm greeting is allowed this once, then answer the question."
						: "Do NOT greet. No Hello/Hi/Namaste, no user's name as an opening, no 'pleasure to help you'. Start directly with the answer.",
				deep
						? "The user explicitly asked for depth: a detailed, structured analysis is appropriate."
						: "The user did NOT ask for depth: keep it concise (2-4 short sentences), answer only what was asked, no deep analysis, no sections.",
				historyText(history),
				profileText(userProfile),
				profileText(matchProfile),
				report.overallScore(),
				report.statistics(),
				report.strengths(),
				report.concerns(),
				userMessage
		);

		AiGeneration generation = createTextResponse(input, isFirst);
		String reply = isFirst ? generation.text() : stripRepeatedGreeting(generation.text());
		return new AiChatResponse(reply, generation.generatedByAi(), generation.provider() + ":" + generation.model());
	}

	private static boolean wantsDeepAnalysis(String message) {
		if (message == null) return false;
		String m = message.toLowerCase(Locale.ROOT);
		return m.contains("deep") || m.contains("detail") || m.contains("analysis")
				|| m.contains("analyse") || m.contains("analyze") || m.contains("explain in")
				|| m.contains("vistar") || m.contains("in depth") || m.contains("thorough");
	}

	private static String historyText(List<AiChatRequest.HistoryMessage> history) {
		if (history == null || history.isEmpty()) return "(none)";
		StringBuilder sb = new StringBuilder();
		for (AiChatRequest.HistoryMessage h : history) {
			if (h == null || h.content() == null || h.content().isBlank()) continue;
			sb.append("assistant".equalsIgnoreCase(h.role()) ? "Assistant: " : "User: ")
					.append(h.content().strip()).append("\n");
		}
		return sb.isEmpty() ? "(none)" : sb.toString().strip();
	}

	/** Safety net: drop a repeated greeting opener on follow-up replies. */
	static String stripRepeatedGreeting(String text) {
		if (text == null) return null;
		String t = text.strip();
		// "Hello Anaya, ...", "Namaste Anaya! ...", "Hi there — ..." as first sentence
		t = t.replaceFirst("(?i)^(hello|hi|hey|namaste|namaskar|greetings)\\b[^.!?\\n]{0,60}[.!?]\\s*", "");
		t = t.replaceFirst("(?i)^(hello|hi|hey|namaste|namaskar)\\b[^,\\n]{0,40},\\s*", "");
		t = t.replaceFirst("(?i)^it('s| is) (a |my )?pleasure to help you[^.!?]*[.!?]\\s*", "");
		if (!t.isEmpty()) {
			t = Character.toUpperCase(t.charAt(0)) + t.substring(1);
		}
		return t.isBlank() ? text : t;
	}

	private AiGeneration createTextResponse(String input) {
		return createTextResponse(input, true);
	}

	private AiGeneration createTextResponse(String input, boolean allowGreeting) {
		AiTextClient preferredClient = aiClientRouter.preferredClient();
		AiTextClient fallbackClient = aiClientRouter.fallbackClient();
		AiTextClient secondaryClient = aiClientRouter.secondaryClient();

		for (AiTextClient client : new AiTextClient[] { preferredClient, fallbackClient, secondaryClient }) {
			if (client.isConfigured()) {
				try {
					return new AiGeneration(client.createTextResponse(ADVISOR_INSTRUCTIONS, input), true, client.provider(), client.model());
				} catch (RuntimeException exception) {
					LOGGER.error("{} AI provider failed", client.provider(), exception);
				}
			}
		}

		return new AiGeneration(aiFallback(preferredClient.provider(), allowGreeting), false, preferredClient.provider(), preferredClient.model());
	}

	private static String profileText(Profile profile) {
		return """
				Name: %s
				Gender: %s
				Age: %d
				Location: %s, %s
				Religion/community: %s / %s
				Education: %s
				Profession: %s
				Income: %s
				Diet/smoking/drinking: %s / %s / %s
				Family type: %s
				Children: %s
				Relocation: %s
				About: %s
				Life goals: %s
				Partner expectations: %s
				""".formatted(
				profile.getFullName(),
				profile.getGender(),
				profile.getAge(),
				profile.getCity(),
				profile.getState(),
				profile.getReligion(),
				profile.getCommunity(),
				profile.getEducation(),
				profile.getProfession(),
				profile.getAnnualIncome(),
				profile.getDiet(),
				profile.getSmoking(),
				profile.getDrinking(),
				profile.getFamilyType(),
				profile.getWantsChildren(),
				profile.getRelocation(),
				profile.getAbout(),
				profile.getLifeGoals(),
				profile.getPartnerExpectations()
		);
	}

	private static String aiFallback(String provider, boolean allowGreeting) {
		String core = "I could not reach the AI service (" + provider + ") just now. The compatibility score and concerns on this page still work — ask me again in a moment.";
		return allowGreeting ? "Hello! " + core : core;
	}

	private record AiGeneration(String text, boolean generatedByAi, String provider, String model) {
	}
}
