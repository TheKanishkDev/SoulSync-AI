import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useScrollLock, useDeferredContent, useSmoothClose } from "./scrollLock";
import {
  X,
  User,
  MapPin,
  Briefcase,
  GraduationCap,
  Heart,
  Target,
  IndianRupee,
} from "lucide-react";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "https://soulsync-ai-8hyt.onrender.com";

function calculateCompletion(data){

    if(!data) return 0;

    const fields=[
        "fullName",
        "age",
        "city",
        "state",
        "religion",
        "community",
        "education",
        "profession",
        "annualIncome",
        "about",
        "lifeGoals",
        "partnerExpectations"
    ];

    const completed=fields.filter(f=>data[f] && data[f].toString().trim()!=="").length;

    return Math.round((completed/fields.length)*100);

}

function getAISuggestions(data) {
  const suggestions = [];

  if (!data.about || data.about.length < 50)
    suggestions.push("Write a more detailed About section.");

  if (!data.interests || data.interests.length < 10)
    suggestions.push("Add your hobbies and interests.");

  if (!data.lifeGoals || data.lifeGoals.length < 20)
    suggestions.push("Describe your life goals.");

  if (!data.partnerExpectations || data.partnerExpectations.length < 20)
    suggestions.push("Mention your partner expectations.");

  if (!data.annualIncome)
    suggestions.push("Add your annual income.");

  if (!data.education)
    suggestions.push("Complete your education details.");

  if (suggestions.length === 0) {
    suggestions.push("Excellent profile! You're likely to get better matches.");
  }

  return suggestions;
}

export default function EditProfileModal({
  isOpen,
  profile,
  onClose,
  onSave,
}) {
  const [formData, setFormData] = useState({});
  const [selectedImage, setSelectedImage] = useState(null);

  

  useEffect(() => {
    if (profile) {
      setFormData(profile);
    }
  }, [profile]);

  useScrollLock(isOpen); // background locked; only My Profile scrolls
  const contentReady = useDeferredContent(340, isOpen); // shell first, form after entrance
  const [closing, requestClose] = useSmoothClose(onClose, 310, isOpen);
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => e.key === "Escape" && requestClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen, requestClose]);

  if (!isOpen) return null;

  const change = (e) =>
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  const completion = calculateCompletion(formData);
  const aiSuggestions = getAISuggestions(formData);

  // Portal to <body>: ancestors (main) carry cinematic transform/filter
  // animations, which make position:fixed page-relative and pushed this
  // panel below the viewport. At body level fixed = viewport, always.
  return createPortal(
    <div
      className={`modal-overlay${closing ? " is-closing" : ""}`}
      onMouseDown={(e) => e.target === e.currentTarget && requestClose()}
    >

      <div className={`edit-profile-modal${closing ? " is-closing" : ""}`} role="dialog" aria-modal="true" aria-label="My profile">

        <button className="close-btn" onClick={requestClose}>
          <X size={22}/>
        </button>

        <div className="modal-header">

          <div className="avatar-upload">
  <img
    src={
      selectedImage
        ? URL.createObjectURL(selectedImage)
        : profile.photo
    }
    className="edit-avatar"
    alt="Profile"
    onClick={() => document.getElementById("photoInput").click()}
  />

  <div
    className="camera-overlay"
    onClick={() => document.getElementById("photoInput").click()}
  >
    📷
  </div>

  <input
    id="photoInput"
    type="file"
    accept="image/*"
    hidden
    onChange={(e) => setSelectedImage(e.target.files[0])}
  />
</div>

          <p className="eyebrow my-profile-eyebrow">My profile</p>
          <h2>{profile.fullName}</h2>
          <p className="my-profile-meta">
            {[profile.profession, profile.city && profile.state ? `${profile.city}, ${profile.state}` : profile.city, profile.age ? `${profile.age} years` : null, profile.community]
              .filter(Boolean)
              .join("  ·  ")}
          </p>
          <p>Keep your profile updated for better AI matches.</p>
          <div className="completion-wrapper">

            <div
                className="completion-circle"
                style={{
                     background:`conic-gradient(
                        #ec4899 ${completion*3.6}deg,
                        rgba(255,255,255,.08) 0deg
                    )`
                }}
            >

        <div className="completion-inner">

            <span>{completion}%</span>

        </div>

    </div>

    <h4>Profile Completion</h4>

</div>

        </div>

        {contentReady ? (<form
          onSubmit={async (e)=>{

    e.preventDefault();

    let updatedProfile = {...formData};

    if(selectedImage){

        const formDataUpload = new FormData();

        formDataUpload.append("image",selectedImage);

        const uploadResponse = await fetch(`${API_BASE_URL}/api/upload`,{

            method:"POST",

            body:formDataUpload,

        });

        if(!uploadResponse.ok){

            alert("Image upload failed");

            return;

        }

        const uploadData = await uploadResponse.json();

        updatedProfile.photoUrl = uploadData.url;

    }
    console.log("Updated profile before save:", updatedProfile);

    onSave(updatedProfile);

}}
        >

          <h3>Personal Information</h3>

          <div className="grid-2">

            <Input
              icon={<User size={18}/>}
              label="Full Name"
              name="fullName"
              value={formData.fullName}
              onChange={change}
            />

            <Input
              label="Age"
              name="age"
              type="number"
              value={formData.age}
              onChange={change}
            />

            <Input
              icon={<MapPin size={18}/>}
              label="City"
              name="city"
              value={formData.city}
              onChange={change}
            />

            <Input
              label="State"
              name="state"
              value={formData.state}
              onChange={change}
            />

            <Input
              label="Religion"
              name="religion"
              value={formData.religion}
              onChange={change}
            />

            <Input
              label="Community"
              name="community"
              value={formData.community}
              onChange={change}
            />

          </div>

          <h3>Career</h3>

          <div className="grid-2">

            <Input
              icon={<GraduationCap size={18}/>}
              label="Education"
              name="education"
              value={formData.education}
              onChange={change}
            />

            <Input
              icon={<Briefcase size={18}/>}
              label="Profession"
              name="profession"
              value={formData.profession}
              onChange={change}
            />

            <Input
              icon={<IndianRupee size={18}/>}
              label="Annual Income"
              name="annualIncome"
              value={formData.annualIncome}
              onChange={change}
            />

          </div>

          <h3>About</h3>

          <textarea
            rows="5"
            name="about"
            value={formData.about || ""}
            onChange={change}
          />

          <h3>Life Goals</h3>

          <textarea
            rows="4"
            name="lifeGoals"
            value={formData.lifeGoals || ""}
            onChange={change}
          />

          <h3>Partner Expectations</h3>

          <textarea
            rows="4"
            name="partnerExpectations"
            value={formData.partnerExpectations || ""}
            onChange={change}
          />
          <h3>🤖 AI Suggestions</h3>

        <div className="ai-card">
            <div className="ai-title">
                🤖 SoulSync AI Suggestions
            </div>

            <ul>
                {aiSuggestions.map((tip, index) => (
                    <li key={index}>✨ {tip}</li>
                ))}
            </ul>
        </div>

          <div className="modal-footer">

            <button
              type="button"
              className="cancel-btn"
              onClick={onClose}
            >
              Cancel
            </button>

            <button
              className="save-btn"
            >
              ❤️ Save Changes
            </button>

          </div>

        </form>) : <div className="ss2-modal-shell" aria-hidden="true" />}

      </div>

    </div>,
    document.body,
  );
}

function Input({
  icon,
  label,
  name,
  value,
  onChange,
  type="text"
}){

  return(

    <div className="input-group">

      <label>{label}</label>

      <div className="input-box">

        {icon}

        <input
          type={type}
          name={name}
          value={value || ""}
          onChange={onChange}
        />

      </div>

    </div>

  )

}