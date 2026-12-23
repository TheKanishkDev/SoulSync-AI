package com.apnishadi.profile;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import com.apnishadi.connection.InterestRequestRepository;
import com.apnishadi.connection.ConversationRepository;
import com.apnishadi.connection.ChatMessageRepository;
import com.apnishadi.auth.AccountRepository;


import java.util.List;

import static org.springframework.http.HttpStatus.NOT_FOUND;

@RestController
@RequestMapping("/api/profiles")
public class ProfileController {
	private final ProfileRepository profileRepository;
	private final InterestRequestRepository interestRequestRepository;
	private final ConversationRepository conversationRepository;
	private final ChatMessageRepository chatMessageRepository;
	private final AccountRepository accountRepository;
	private final ProfilePrivacyService privacy;

	public ProfileController(
			ProfileRepository profileRepository,
			InterestRequestRepository interestRequestRepository,
			ConversationRepository conversationRepository,
			ChatMessageRepository chatMessageRepository,
			AccountRepository accountRepository,
			ProfilePrivacyService privacy
	) {
		this.profileRepository = profileRepository;
		this.interestRequestRepository = interestRequestRepository;
		this.conversationRepository = conversationRepository;
		this.chatMessageRepository = chatMessageRepository;
		this.accountRepository = accountRepository;
		this.privacy = privacy;
	}
	@GetMapping
	public List<Profile> searchProfiles(
			@RequestParam(required = false) String city,
			@RequestParam(required = false) String religion,
			@RequestParam(required = false) String gender,
			@RequestParam(required = false) Long viewerId
	) {
		var found = profileRepository.search(blankToNull(city), blankToNull(religion), blankToNull(gender));
		var ctx = privacy.prepare(viewerId, found);
		return found.stream().map(p -> privacy.sanitize(p, ctx)).toList();
	}

	@GetMapping("/{id}")
	public Profile getProfile(@PathVariable Long id, @RequestParam(required = false) Long viewerId) {
		return privacy.sanitize(profileRepository.findById(id)
				.orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Profile not found")), viewerId);
	}

	public record PrivacyRequest(String photoVisibility, Boolean hidePhoneUntilMutual) {}

	@org.springframework.web.bind.annotation.PatchMapping("/{id}/privacy")
	public Profile updatePrivacy(@PathVariable Long id, @RequestBody PrivacyRequest req) {
		Profile existing = profileRepository.findById(id)
				.orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Profile not found"));
		if (req.photoVisibility() != null) {
			if (!req.photoVisibility().equals("everyone") && !req.photoVisibility().equals("mutual"))
				throw new ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "photoVisibility must be everyone or mutual");
			existing.setPhotoVisibility(req.photoVisibility());
		}
		if (req.hidePhoneUntilMutual() != null) existing.setHidePhoneUntilMutual(req.hidePhoneUntilMutual());
		return privacy.sanitize(profileRepository.save(existing), id);
	}

	@PostMapping
	public Profile createProfile(@Valid @RequestBody Profile profile) {
		profile.setId(null);
		Profile saved = profileRepository.save(profile);
		return privacy.sanitize(saved, saved.getId());
	}
	@org.springframework.web.bind.annotation.PutMapping("/{id}")
	public Profile updateProfile(
			@PathVariable Long id,
			@Valid @RequestBody Profile updatedProfile
	) {
		Profile existing = profileRepository.findById(id)
				.orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Profile not found"));

		existing.setFullName(updatedProfile.getFullName());
		existing.setAge(updatedProfile.getAge());
		existing.setGender(updatedProfile.getGender());
		existing.setReligion(updatedProfile.getReligion());
		existing.setCity(updatedProfile.getCity());
		existing.setProfession(updatedProfile.getProfession());
		existing.setAbout(updatedProfile.getAbout());
		existing.setHeightCm(updatedProfile.getHeightCm());
		existing.setState(updatedProfile.getState());
		existing.setCommunity(updatedProfile.getCommunity());
		existing.setMotherTongue(updatedProfile.getMotherTongue());
		existing.setEducation(updatedProfile.getEducation());
		existing.setAnnualIncome(updatedProfile.getAnnualIncome());
		existing.setDiet(updatedProfile.getDiet());
		existing.setSmoking(updatedProfile.getSmoking());
		existing.setDrinking(updatedProfile.getDrinking());
		existing.setFamilyType(updatedProfile.getFamilyType());
		existing.setWantsChildren(updatedProfile.getWantsChildren());
		existing.setRelocation(updatedProfile.getRelocation());
		existing.setInterests(updatedProfile.getInterests());
		existing.setLifeGoals(updatedProfile.getLifeGoals());
		existing.setPartnerExpectations(updatedProfile.getPartnerExpectations());
		if (updatedProfile.getPhotoUrl() != null) existing.setPhotoUrl(updatedProfile.getPhotoUrl());
		if (updatedProfile.getPhotoVisibility() != null) existing.setPhotoVisibility(updatedProfile.getPhotoVisibility());
		if (updatedProfile.getHidePhoneUntilMutual() != null) existing.setHidePhoneUntilMutual(updatedProfile.getHidePhoneUntilMutual());
		System.out.println("Incoming URL: " + updatedProfile.getPhotoUrl());

		Profile saved = profileRepository.save(existing);

		System.out.println("Saved URL: " + saved.getPhotoUrl());


		return privacy.sanitize(profileRepository.save(existing), id);
	}

	@org.springframework.transaction.annotation.Transactional
	@org.springframework.web.bind.annotation.DeleteMapping("/{id}")
	public void deleteProfile(@PathVariable Long id)  {

		Profile profile = profileRepository.findById(id)
				.orElseThrow(() ->
						new ResponseStatusException(NOT_FOUND, "Profile not found"));

		chatMessageRepository.deleteAllByProfileId(id);

		conversationRepository.deleteAllByProfileId(id);

		interestRequestRepository.deleteAllSentRequests(id);
		interestRequestRepository.deleteAllReceivedRequests(id);

		accountRepository.deleteByProfileId(id);

		profileRepository.delete(profile);
	}

	private static String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}
}
