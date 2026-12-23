package com.apnishadi.profile;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Transient;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

@Entity
public class Profile {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@NotBlank
	private String fullName;

	@NotBlank
	private String gender;

	@Min(18)
	@Max(90)
	private int age;

	private int heightCm;
	private String city;
	private String state;
	private String religion;
	private String community;
	private String motherTongue;
	private String education;
	private String profession;
	private String annualIncome;
	private String diet;
	private String smoking;
	private String drinking;
	private String familyType;
	private String wantsChildren;
	private String relocation;
	private String photoUrl;
	private String photoVisibility;
	private Boolean hidePhoneUntilMutual;
	@Transient private String phone;
	@Transient private boolean photoHidden;
	@Transient private boolean phoneHidden;

	@Column(length = 1000)
	private String about;

	@Column(length = 1000)
	private String interests;

	@Column(length = 1000)
	private String lifeGoals;

	@Column(length = 1000)
	private String partnerExpectations;

	public Long getId() {
		return id;
	}

	public void setId(Long id) {
		this.id = id;
	}

	public String getFullName() {
		return fullName;
	}

	public void setFullName(String fullName) {
		this.fullName = fullName;
	}

	public String getGender() {
		return gender;
	}

	public void setGender(String gender) {
		this.gender = gender;
	}

	public int getAge() {
		return age;
	}

	public void setAge(int age) {
		this.age = age;
	}

	public int getHeightCm() {
		return heightCm;
	}

	public void setHeightCm(int heightCm) {
		this.heightCm = heightCm;
	}

	public String getCity() {
		return city;
	}

	public void setCity(String city) {
		this.city = city;
	}

	public String getState() {
		return state;
	}

	public void setState(String state) {
		this.state = state;
	}

	public String getReligion() {
		return religion;
	}

	public void setReligion(String religion) {
		this.religion = religion;
	}

	public String getCommunity() {
		return community;
	}

	public void setCommunity(String community) {
		this.community = community;
	}

	public String getMotherTongue() {
		return motherTongue;
	}

	public void setMotherTongue(String motherTongue) {
		this.motherTongue = motherTongue;
	}

	public String getEducation() {
		return education;
	}

	public void setEducation(String education) {
		this.education = education;
	}

	public String getProfession() {
		return profession;
	}

	public void setProfession(String profession) {
		this.profession = profession;
	}

	public String getAnnualIncome() {
		return annualIncome;
	}

	public void setAnnualIncome(String annualIncome) {
		this.annualIncome = annualIncome;
	}

	public String getDiet() {
		return diet;
	}

	public void setDiet(String diet) {
		this.diet = diet;
	}

	public String getSmoking() {
		return smoking;
	}

	public void setSmoking(String smoking) {
		this.smoking = smoking;
	}

	public String getDrinking() {
		return drinking;
	}

	public void setDrinking(String drinking) {
		this.drinking = drinking;
	}

	public String getFamilyType() {
		return familyType;
	}

	public void setFamilyType(String familyType) {
		this.familyType = familyType;
	}

	public String getWantsChildren() {
		return wantsChildren;
	}

	public void setWantsChildren(String wantsChildren) {
		this.wantsChildren = wantsChildren;
	}

	public String getRelocation() {
		return relocation;
	}

	public void setRelocation(String relocation) {
		this.relocation = relocation;
	}

	public String getPhotoUrl() {
		return photoUrl;
	}

	public void setPhotoUrl(String photoUrl) {
		this.photoUrl = photoUrl;
	}

	public String getAbout() {
		return about;
	}

	public void setAbout(String about) {
		this.about = about;
	}

	public String getInterests() {
		return interests;
	}

	public void setInterests(String interests) {
		this.interests = interests;
	}

	public String getLifeGoals() {
		return lifeGoals;
	}

	public void setLifeGoals(String lifeGoals) {
		this.lifeGoals = lifeGoals;
	}

	public String getPartnerExpectations() {
		return partnerExpectations;
	}

	public void setPartnerExpectations(String partnerExpectations) {
		this.partnerExpectations = partnerExpectations;
	}

	public String getPhotoVisibility(){return photoVisibility==null?"everyone":photoVisibility;}
	public void setPhotoVisibility(String v){this.photoVisibility=v;}
	public Boolean getHidePhoneUntilMutual(){return hidePhoneUntilMutual==null?Boolean.TRUE:hidePhoneUntilMutual;}
	public void setHidePhoneUntilMutual(Boolean v){this.hidePhoneUntilMutual=v;}
	public String getPhone(){return phone;}
	public void setPhone(String v){this.phone=v;}
	public boolean isPhotoHidden(){return photoHidden;}
	public void setPhotoHidden(boolean v){this.photoHidden=v;}
	public boolean isPhoneHidden(){return phoneHidden;}
	public void setPhoneHidden(boolean v){this.phoneHidden=v;}
	public Profile copy(){Profile c=new Profile();c.id=id;c.fullName=fullName;c.gender=gender;c.age=age;c.heightCm=heightCm;c.city=city;c.state=state;c.religion=religion;c.community=community;c.motherTongue=motherTongue;c.education=education;c.profession=profession;c.annualIncome=annualIncome;c.diet=diet;c.smoking=smoking;c.drinking=drinking;c.familyType=familyType;c.wantsChildren=wantsChildren;c.relocation=relocation;c.photoUrl=photoUrl;c.photoVisibility=photoVisibility;c.hidePhoneUntilMutual=hidePhoneUntilMutual;c.about=about;c.interests=interests;c.lifeGoals=lifeGoals;c.partnerExpectations=partnerExpectations;return c;}
}
