import { StrictMode, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  User,
  Settings,
  Heart,
  LogOut,
  Trash2,
  ChevronRight,
  ChevronDown,
  Camera,
  Upload,
  ShieldCheck,
  Sparkles,
  ImagePlus,
  MessageCircle,
  Home,
  Compass,
  SlidersHorizontal,
  X,
  Check,
  RotateCcw,
  LayoutGrid,
  Layers,
  Eye,
  EyeOff,
  Flame,
  Orbit,
  Target,
} from "lucide-react";
import { createRoot } from "react-dom/client";
import { createPortal } from "react-dom";
import "./app.css";
import "./cinematic.css";
import EditProfileModal from "./EditProfileModal";
import { PrivacyControls, ReportBlockMenu, getBlockedIds, LikeButton, WhoViewedMe, AdvancedFilters, NotificationCenter, useLiked, addLiked, removeLiked, isLiked, usePassed, addPassed, removePassed, clearPassed, CompatibilityReportDownload, BiodataGenerator, KundliMatch } from "./features";
import { ErrorBoundary, SkeletonCards, EmptyState, trackEvent } from "./polish.jsx";
import InstallPrompt from "./InstallPrompt";
import { registerServiceWorker } from "./pwa";
import NotificationPrompt, { NotificationToast } from "./NotificationPrompt";
import { syncPushSubscription, showLocalNotification } from "./push";
import "./mobile.css"; // mobile UX/perf layer
import "./premium.css"; // unified design system, wins ties
import "./soulsync2.css"; // SoulSync 2.0 design system + component bridge
import {
  IntelligenceNetwork,
  InsightLabel,
  CompatibilityIntelligence,
  SoulsAligned,
  ConversationStarters,
  OnboardingSteps,
  ThemeToggle,
  initTheme,
  greetingFor,
  ThoughtCard,
  CountUp,
  ScoreRing,
} from "./soulsync2.jsx";
import { useScrollLock, useDeferredContent, useSmoothClose } from "./scrollLock";
import "./scroll-lock.css"; // last: modal scroll containment wins ties

initTheme(); // once at bootstrap, before first paint

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "https://soulsync-ai-8hyt.onrender.com/api";

const WS_BASE_URL = API_BASE_URL.replace(/^http/, "ws").replace(/\/api$/, "");

// Instant deck: last good profiles/matches cached locally, shown immediately
// on reload while fresh data loads behind. Partial failures never shrink it.
const DECK_CACHE_KEY = "soulsync-deck-cache-v1";
function readDeckCache() { try { return JSON.parse(localStorage.getItem(DECK_CACHE_KEY)) || {}; } catch { return {}; } }
function writeDeckCache(patch) { try { localStorage.setItem(DECK_CACHE_KEY, JSON.stringify({ ...readDeckCache(), ...patch })); } catch {} }
function relativeTime(iso, now = Date.now()) {
  const t = new Date(iso).getTime(); if (!t) return "";
  const sec = Math.max(0, Math.floor((now - t) / 1000));
  if (sec < 45) return "just now";
  const min = Math.floor(sec / 60); if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60); if (hr < 24) return `${hr}h ago`;
  const d = new Date(t);
  return `${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, ${d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}`;
}
function useNowTick(ms = 30000) { const [now, setNow] = useState(Date.now()); useEffect(() => { const id = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(id); }, [ms]); return now; }

const LOGIN_HERO_PHOTO =
  "https://images.pexels.com/photos/30482896/pexels-photo-30482896.jpeg?auto=compress&cs=tinysrgb&w=1800";

const maleProfilePhotos = [
  "https://images.pexels.com/photos/35542192/pexels-photo-35542192.jpeg?auto=compress&cs=tinysrgb&w=1200",
  "https://images.pexels.com/photos/34423730/pexels-photo-34423730.jpeg?auto=compress&cs=tinysrgb&w=1200",
  "https://images.pexels.com/photos/30124921/pexels-photo-30124921.jpeg?auto=compress&cs=tinysrgb&w=1200",
  "https://images.pexels.com/photos/33261949/pexels-photo-33261949.jpeg?auto=compress&cs=tinysrgb&w=1200",
  "https://images.pexels.com/photos/36342211/pexels-photo-36342211.jpeg?auto=compress&cs=tinysrgb&w=1200",
  "https://images.pexels.com/photos/35785944/pexels-photo-35785944.jpeg?auto=compress&cs=tinysrgb&w=1200",
  "https://images.pexels.com/photos/19186829/pexels-photo-19186829.jpeg?auto=compress&cs=tinysrgb&w=1200",
  "https://images.pexels.com/photos/8770958/pexels-photo-8770958.jpeg?auto=compress&cs=tinysrgb&w=1200",
];

const femaleProfilePhotos = [
  "https://images.pexels.com/photos/32711516/pexels-photo-32711516.jpeg?auto=compress&cs=tinysrgb&w=1200",
  "https://images.pexels.com/photos/29049358/pexels-photo-29049358.jpeg?auto=compress&cs=tinysrgb&w=1200",
  "https://images.pexels.com/photos/33556310/pexels-photo-33556310.jpeg?auto=compress&cs=tinysrgb&w=1200",
  "https://images.pexels.com/photos/33230960/pexels-photo-33230960.jpeg?auto=compress&cs=tinysrgb&w=1200",
  "https://images.pexels.com/photos/35354231/pexels-photo-35354231.jpeg?auto=compress&cs=tinysrgb&w=1200",
  "https://images.pexels.com/photos/33703566/pexels-photo-33703566.jpeg?auto=compress&cs=tinysrgb&w=1200",
];

const profilePhotoByName = {
  "Aarav Mehta": maleProfilePhotos[0],
  "Kabir Khan": maleProfilePhotos[1],
  "Rohan Singh": maleProfilePhotos[2],
  "Arjun Malhotra": maleProfilePhotos[3],
  "Dev Patel": maleProfilePhotos[4],
  "Ishaan Rao": maleProfilePhotos[5],
  "Neel Bhatia": maleProfilePhotos[6],
  "Samar Verma": maleProfilePhotos[7],
  "Ananya Sharma": femaleProfilePhotos[0],
  "Meera Iyer": femaleProfilePhotos[1],
  "Priya Nair": femaleProfilePhotos[2],
  "Tara Kapoor": femaleProfilePhotos[3],
  "Nisha Menon": femaleProfilePhotos[4],
};

const fallbackProfiles = [
  profile(
    1,
    "Aarav Mehta",
    "Male",
    30,
    178,
    "Mumbai",
    "Maharashtra",
    "Hindu",
    "Gujarati",
    "Product Manager",
    "MBA, University of Mumbai",
    "INR 32 LPA",
    "Vegetarian",
    "Nuclear family",
    "Yes",
    "Open to metro cities",
    "Calm, ambitious and close to family. Enjoys building products that make daily life easier.",
    "Build a stable home in a metro city, support both careers, travel twice a year.",
  ),
  profile(
    2,
    "Ananya Sharma",
    "Female",
    28,
    164,
    "Jaipur",
    "Rajasthan",
    "Hindu",
    "Brahmin",
    "Software Engineer",
    "M.Tech Computer Science",
    "INR 28 LPA",
    "Vegetarian",
    "Joint family",
    "Yes",
    "Prefers India",
    "Practical, affectionate and curious. Likes meaningful conversations more than small talk.",
    "Grow into engineering leadership, stay connected with parents, raise children with Indian values.",
  ),
  profile(
    3,
    "Kabir Khan",
    "Male",
    32,
    181,
    "Bengaluru",
    "Karnataka",
    "Muslim",
    "Sunni",
    "Cloud Architect",
    "B.Tech Electronics",
    "INR 40 LPA",
    "Non-vegetarian",
    "Nuclear family",
    "Unsure",
    "Open to abroad for 2-3 years",
    "Thoughtful and health focused. Believes marriage works best when expectations are discussed early.",
    "Become financially independent, buy a home, and keep weekends protected for family.",
  ),
  profile(
    4,
    "Meera Iyer",
    "Female",
    29,
    160,
    "Bengaluru",
    "Karnataka",
    "Hindu",
    "Tamil Iyer",
    "Finance Controller",
    "CA",
    "INR 30 LPA",
    "Vegetarian",
    "Nuclear family",
    "Yes",
    "Not open to relocating outside South India",
    "Organized, caring and direct. Loves music, numbers and hosting simple dinners for friends.",
    "Balance a serious finance career with a peaceful family life close to parents.",
  ),
  profile(
    5,
    "Rohan Singh",
    "Male",
    31,
    176,
    "Delhi",
    "Delhi",
    "Sikh",
    "Jat Sikh",
    "Data Scientist",
    "MS Data Science",
    "INR 36 LPA",
    "Eggetarian",
    "Joint family",
    "Yes",
    "Open to Delhi NCR or Pune",
    "Cheerful, analytical and family oriented. Wants friendship to come before big decisions.",
    "Create a respectful partnership, care for parents, and build a small analytics startup someday.",
  ),
  profile(
    6,
    "Priya Nair",
    "Female",
    27,
    162,
    "Pune",
    "Maharashtra",
    "Hindu",
    "Nair",
    "Pediatrician",
    "MBBS, MD Pediatrics",
    "INR 24 LPA",
    "Non-vegetarian",
    "Nuclear family",
    "Yes",
    "Prefers Pune or Mumbai",
    "Empathetic doctor with a playful side. Values kindness, punctuality and emotional safety.",
    "Serve children well, keep learning medicine, and build a home where feelings are spoken clearly.",
  ),
];

function CinematicIntro() {
  const [visible, setVisible] = useState(() => {
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
      return !window.sessionStorage.getItem("soulsync-intro-seen");
    } catch { return true; }
  });
  useEffect(() => {
    if (!visible) return undefined;
    try { window.sessionStorage.setItem("soulsync-intro-seen", "1"); } catch {}
    const isPhone = window.matchMedia("(max-width: 979px)").matches;
    const timer = window.setTimeout(() => setVisible(false), isPhone ? 2550 : 3600);
    return () => window.clearTimeout(timer);
  }, [visible]);
  if (!visible) return null;
  return (
    <div className="cinematic-intro" onClick={() => setVisible(false)} role="presentation">
      <div className="intro-curtain intro-curtain-top" />
      <div className="intro-curtain intro-curtain-bottom" />
      <div className="intro-center">
        <p className="intro-kicker">An invitation-only matrimony</p>
        <div className="intro-title" aria-label="SoulSync">
          {"SOULSYNC".split("").map((letter, index) => (
            <span key={index} style={{ animationDelay: `${0.25 + index * 0.11}s` }}>{letter}</span>
          ))}
        </div>
        <div className="intro-rule" />
        <p className="intro-tagline">Meet with clarity, before families meet.</p>
      </div>
      <span className="intro-skip">Tap to enter</span>
    </div>
  );
}

function CinematicFX() {
  const canvasRef = useRef(null);
  const glowRef = useRef(null);
  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = document.documentElement;
    let raf = 0, tx = 0, ty = 0, cx = 0, cy = 0, gx = innerWidth / 2, gy = innerHeight / 2, tgx = gx, tgy = gy;
    const onMove = (e) => {
      tx = (e.clientX / innerWidth - 0.5) * 2;
      ty = (e.clientY / innerHeight - 0.5) * 2;
      tgx = e.clientX; tgy = e.clientY;
      const card = e.target.closest?.(".match-card, .metric, .detail-photo-frame");
      if (card) {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.style.setProperty("--ry", `${(0.5 - py) * 7}deg`);
        card.style.setProperty("--rx", `${(px - 0.5) * 9}deg`);
        card.style.setProperty("--gx", `${px * 100}%`);
        card.style.setProperty("--gy", `${py * 100}%`);
      }
    };
    const onLeaveCard = (e) => {
      const card = e.target.closest?.(".match-card, .metric, .detail-photo-frame");
      if (card && !card.contains(e.relatedTarget)) {
        card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg");
      }
    };
    const onScroll = () => root.style.setProperty("--sy", `${Math.min(scrollY, 900)}`);
    // View change (login -> dashboard): start at top, reset hero fade
    window.scrollTo(0, 0); root.style.setProperty("--sy", "0");
    const loop = () => {
      cx += (tx - cx) * 0.045; cy += (ty - cy) * 0.045;
      gx += (tgx - gx) * 0.16; gy += (tgy - gy) * 0.16;
      root.style.setProperty("--mx", cx.toFixed(3));
      root.style.setProperty("--my", cy.toFixed(3));
      if (glowRef.current) glowRef.current.style.transform = `translate(${gx}px, ${gy}px) translate(-50%,-50%)`;
      raf = requestAnimationFrame(loop);
    };
    if (fine && !reduced) {
      addEventListener("mousemove", onMove, { passive: true });
      document.addEventListener("mouseout", onLeaveCard);
      raf = requestAnimationFrame(loop);
    }
    addEventListener("scroll", onScroll, { passive: true }); onScroll();

    // Scroll cinema: reveal on enter (JS-added class, so no-JS stays visible)
    let io;
    const watch = () => {
      document.querySelectorAll(".match-card,.metric,.section-heading,.info-block,.score-row,.profile-signature,.recommendation,.ai-narrative")
        .forEach((el) => {
          if (el.classList.contains("fx-reveal")) return;
          el.classList.add("fx-reveal");
          const r = el.getBoundingClientRect();
          if (r.top < innerHeight && r.bottom > 0) el.classList.add("in-view");
          else io?.observe(el);
          // Failsafe: content must NEVER stay hidden
          setTimeout(() => el.classList.add("in-view"), 1400);
        });
    };
    if (!reduced && "IntersectionObserver" in window) {
      io = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("in-view"); io.unobserve(e.target); }
      }), { threshold: 0, rootMargin: "0px 0px 12% 0px" });
      watch();
      const mo = new MutationObserver(watch);
      mo.observe(document.body, { childList: true, subtree: true });
      var cleanupMo = () => mo.disconnect();
    }

    // Gold dust canvas
    const canvas = canvasRef.current;
    let dustRaf = 0;
    if (canvas && !reduced && fine && innerWidth > 979) {
      const ctx = canvas.getContext("2d");
      let W, H, parts = [];
      const resize = () => {
        W = canvas.width = innerWidth; H = canvas.height = innerHeight;
        parts = Array.from({ length: Math.min(70, W / 22) }, () => ({
          x: Math.random() * W, y: Math.random() * H,
          r: 0.6 + Math.random() * 1.9, s: 0.12 + Math.random() * 0.4,
          drift: Math.random() * Math.PI * 2, a: 0.25 + Math.random() * 0.55,
        }));
      };
      resize(); addEventListener("resize", resize);
      const tick = () => {
        if (document.hidden) { dustRaf = requestAnimationFrame(tick); return; }
        ctx.clearRect(0, 0, W, H);
        for (const p of parts) {
          p.y -= p.s; p.drift += 0.004; p.x += Math.sin(p.drift) * 0.25;
          if (p.y < -4) { p.y = H + 4; p.x = Math.random() * W; }
          const tw = 0.65 + 0.35 * Math.sin(p.drift * 3);
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7);
          ctx.fillStyle = `rgba(246,223,168,${(p.a * tw).toFixed(3)})`;
          ctx.shadowColor = "rgba(217,179,108,0.9)"; ctx.shadowBlur = 6; ctx.fill();
        }
        dustRaf = requestAnimationFrame(tick);
      };
      tick();
      var cleanupDust = () => { cancelAnimationFrame(dustRaf); removeEventListener("resize", resize); };
    }
    return () => {
      cancelAnimationFrame(raf); io?.disconnect(); cleanupMo?.(); cleanupDust?.();
      removeEventListener("mousemove", onMove); removeEventListener("scroll", onScroll);
      document.removeEventListener("mouseout", onLeaveCard);
    };
  }, []);
  return (<>
    <canvas ref={canvasRef} className="gold-dust" aria-hidden="true" />
    <div ref={glowRef} className="cursor-glow" aria-hidden="true" />
  </>);
}


/* ===== Session persistence + hash routing (back / reload) ===== */
const SESSION_KEY = "soulsync-session-v1";
const AI_GREETING = {
  role: "assistant",
  content:
    "I am SoulSync Intelligence. Ask me whether this person truly gets you, what may be beautiful here, what deserves an honest conversation, or what to ask before families meet.",
};

function readStoredSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    return session?.profile?.id ? session : null;
  } catch {
    return null;
  }
}

function storeSession(profile) {
  try {
    if (!profile?.id) return;
    const { password, ...safeProfile } = profile;
    window.localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ profileId: safeProfile.id, profile: safeProfile }),
    );
  } catch {}
}

function clearStoredSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {}
}

function parseRoute(hash = window.location.hash) {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const route = { view: "login", profileId: null, conversationId: null, modal: null };
  if (parts[0] === "matches" || parts[0] === "requests" || parts[0] === "my-profile" || parts[0] === "chat") {
    route.view = "matches";
  }
  if (parts[0] === "profile" && parts[1]) {
    route.view = "profile";
    route.profileId = Number(parts[1]) || null;
  }
  const rest = route.view === "profile" ? parts.slice(2) : parts.slice(route.view === "matches" && parts[0] !== "matches" ? 0 : 1);
  for (let i = 0; i < rest.length; i += 1) {
    if (rest[i] === "advisor") route.modal = "advisor";
    else if (rest[i] === "requests") route.modal = "requests";
    else if (rest[i] === "my-profile") route.modal = "my-profile";
    else if (rest[i] === "chat" && rest[i + 1]) {
      route.modal = "chat";
      route.conversationId = Number(rest[i + 1]) || null;
      i += 1;
    }
  }
  return route;
}

function routeHash({ loggedInProfileId, selectedProfileId, selectedConversationId, isAssistantOpen, isRequestCenterOpen, isProfileModalOpen }) {
  if (!loggedInProfileId) return "#/login";
  let hash = selectedProfileId ? `#/profile/${selectedProfileId}` : "#/matches";
  if (selectedConversationId) hash += `/chat/${selectedConversationId}`;
  else if (isProfileModalOpen) hash += "/my-profile";
  else if (isRequestCenterOpen) hash += "/requests";
  else if (isAssistantOpen && selectedProfileId) hash += "/advisor";
  return hash;
}

/* ---- SoulSync 2.0 shared-signal helpers (derived from real profile data) ---- */
function listOf(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === "string") return value.split(/[,;|]/).map((item) => item.trim()).filter(Boolean);
  return [];
}

function sharedSignals(me, other) {
  if (!me || !other) return { chips: [], line: "" };
  const norm = (value) => String(value || "").trim().toLowerCase();
  const sharedFrom = (a, b) => {
    const bKeys = new Set(listOf(b).map(norm));
    return listOf(a).filter((item) => bKeys.has(norm(item)));
  };
  const chips = [];
  sharedFrom(me.interests, other.interests).slice(0, 3)
    .forEach((label) => chips.push({ label, kind: "interest" }));
  sharedFrom(me.values, other.values).slice(0, 2)
    .forEach((label) => chips.push({ label, kind: "values" }));
  const same = (field) => me[field] && norm(me[field]) === norm(other[field]);
  if (same("city")) chips.push({ label: `Both in ${other.city}`, kind: "values" });
  if (same("motherTongue")) chips.push({ label: other.motherTongue, kind: "interest" });
  if (same("diet")) chips.push({ label: other.diet, kind: "values" });
  if (same("familyType")) chips.push({ label: other.familyType, kind: "values" });
  if (same("religion")) chips.push({ label: other.religion, kind: "values" });
  const seen = new Set();
  const uniqueChips = chips.filter((chip) => {
    const key = norm(chip.label);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 4);
  const line = uniqueChips.length
    ? `You already meet on ${uniqueChips.slice(0, 2).map((chip) => chip.label).join(" and ")} — a gentle place to begin.`
    : "";
  return { chips: uniqueChips, line };
}

function matchInsight(me, other, match) {
  const { line } = sharedSignals(me, other);
  if (line) return line;
  if (match?.topReasons?.[0]) return match.topReasons[0];
  const first = other?.fullName ? firstName(other.fullName) : "They";
  return `${first} is a ${other?.profession || "professional"} in ${other?.city || "their city"} — explore their world before you decide.`;
}

function App() {
  const [storedSession] = useState(readStoredSession);
  const [initialRoute] = useState(() => parseRoute());
  const restoredProfileId = storedSession?.profile?.id ?? null;
  const [profiles, setProfiles] = useState(() => {
    const cached = (readDeckCache().profiles || []).map(withPhoto);
    const base = cached.length > fallbackProfiles.length ? cached : fallbackProfiles;
    return storedSession ? upsertProfile(base, withPhoto(storedSession.profile)) : base;
  });
  const [loggedInProfileId, setLoggedInProfileId] = useState(restoredProfileId);
  const [authError, setAuthError] = useState("");
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [matches, setMatches] = useState(() => (readDeckCache().matches || []).map((m) => ({ ...m, profile: withPhoto(m.profile) })));
  const [selectedProfileId, setSelectedProfileId] = useState(restoredProfileId ? initialRoute.profileId : null);
  const [report, setReport] = useState(null);
  const [aiMessages, setAiMessages] = useState(restoredProfileId && initialRoute.modal === "advisor" ? [AI_GREETING] : []);
  const [isAssistantOpen, setIsAssistantOpen] = useState(Boolean(restoredProfileId && initialRoute.modal === "advisor"));
  const [status, setStatus] = useState("SoulSync is getting your world ready…");
  const [isReportLoading, setIsReportLoading] = useState(false);
  const [interestRequests, setInterestRequests] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [isRequestCenterOpen, setIsRequestCenterOpen] = useState(Boolean(restoredProfileId && initialRoute.modal === "requests"));
  const [selectedConversationId, setSelectedConversationId] = useState(restoredProfileId ? initialRoute.conversationId : null);
  const [personMessages, setPersonMessages] = useState([]);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(Boolean(restoredProfileId && initialRoute.modal === "my-profile"));
  const [mobileTab, setMobileTab] = useState("matches"); // phone app-shell tab: matches | discover (Liked is a popup)
  const [isLikedOpen, setIsLikedOpen] = useState(false);
  const [isPassedOpen, setIsPassedOpen] = useState(false);
  // Which deck side the Liked/Passed popup genies out of / folds back into:
  // "left" (PASS panel) | "right" (LIKE panel) | "center" (nav/tab/Journey).
  const [listPopupOrigin, setListPopupOrigin] = useState("center");
  const openLiked = (origin = "center") => { setListPopupOrigin(origin); setIsPassedOpen(false); setIsLikedOpen(true); };
  const openPassed = (origin = "left") => { setListPopupOrigin(origin); setIsLikedOpen(false); setIsPassedOpen(true); };
  const [selectedImage, setSelectedImage] = useState(null);
  const [toast, setToast] = useState(null);
  const [alignedName, setAlignedName] = useState(null); // SoulsAligned overlay
  const knownIncomingRequestIds = useRef(new Set());
  const didLoadRequests = useRef(false);
  // Real-time mutation guards: local optimistic state is authoritative.
  // Polling must never resurrect an unsent request or drop a just-sent one.
  const requestFetchSeq = useRef(0);
  const requestMutationAt = useRef(0);
  const withdrawnRequestIds = useRef(new Map()); // id -> timestamp (tombstones)
  const inFlightSends = useRef(new Set()); // receiverProfileIds being sent
  const inFlightWithdraws = useRef(new Set());
  const requestsFetchInFlight = useRef(false);
  const resolvedRequestIds = useRef(new Map()); // accepted/declined id -> status, poll cannot resurrect as PENDING
  const profilesRef = useRef([]);
  const loggedInProfileIdRef = useRef(restoredProfileId);
  loggedInProfileIdRef.current = loggedInProfileId;
  profilesRef.current = profiles;
  const applyingRouteUntilRef = useRef(0);
  const fetchedConversationIdRef = useRef(null);

  function resetToLogin() {
    clearStoredSession();
    setLoggedInProfileId(null);
    setSelectedProfileId(null);
    setMatches([]);
    setReport(null);
    setIsAssistantOpen(false);
    setIsRequestCenterOpen(false);
    setSelectedConversationId(null);
    setPersonMessages([]);
    setIsProfileModalOpen(false);
    setIsLikedOpen(false);
    setIsPassedOpen(false);
    setAiMessages([]);
  }

  function applyRoute(route) {
    applyingRouteUntilRef.current = Date.now() + 400;
    if (route.view === "login" || !loggedInProfileIdRef.current) {
      if (route.view !== "login") {
        window.history.replaceState({ soulsync: true }, "", "#/login");
      }
      resetToLogin();
      return;
    }
    setSelectedProfileId(route.profileId);
    if (route.view === "matches") setReport(null);
    setIsAssistantOpen(route.modal === "advisor");
    if (route.modal === "advisor") {
      setAiMessages((current) => (current.length ? current : [AI_GREETING]));
    }
    setIsRequestCenterOpen(route.modal === "requests");
    setIsProfileModalOpen(route.modal === "my-profile");
    setSelectedConversationId(route.conversationId);
    if (!route.conversationId) setPersonMessages([]);
  }

  // Seed an in-app history stack (login -> matches -> profile -> modal) so
  // browser Back walks views instead of leaving the site, even after reload.
  useEffect(() => {
    if (!window.__soulsyncHistorySeeded) {
      window.__soulsyncHistorySeeded = true;
      const target = routeHash({
        loggedInProfileId: restoredProfileId,
        selectedProfileId: restoredProfileId ? initialRoute.profileId : null,
        selectedConversationId: restoredProfileId ? initialRoute.conversationId : null,
        isAssistantOpen: initialRoute.modal === "advisor",
        isRequestCenterOpen: initialRoute.modal === "requests",
        isProfileModalOpen: initialRoute.modal === "my-profile",
      });
      const stack = ["#/login"];
      if (restoredProfileId) {
        stack.push("#/matches");
        if (initialRoute.profileId) stack.push(`#/profile/${initialRoute.profileId}`);
        if (!stack.includes(target)) stack.push(target);
      }
      window.history.replaceState({ soulsync: true }, "", stack[0]);
      stack.slice(1).forEach((hash) =>
        window.history.pushState({ soulsync: true }, "", hash),
      );
    }
    const onPopState = () => applyRoute(parseRoute());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push a history entry whenever the visible view/modal changes in-app.
  useEffect(() => {
    const target = routeHash({
      loggedInProfileId,
      selectedProfileId,
      selectedConversationId,
      isAssistantOpen,
      isRequestCenterOpen,
      isProfileModalOpen,
    });
    if (window.location.hash === target) return;
    if (Date.now() < applyingRouteUntilRef.current) return;
    window.history.pushState({ soulsync: true }, "", target);
  }, [loggedInProfileId, selectedProfileId, selectedConversationId, isAssistantOpen, isRequestCenterOpen, isProfileModalOpen]);

  // Closing a modal via Back keeps history consistent (Back reopens nothing).
  function closeViaHistory(segment, fallback) {
    if (window.location.hash.includes(segment)) window.history.back();
    else fallback();
  }

  useEffect(() => {
    fetchProfiles();
  }, []);

  useEffect(() => {
    if (!loggedInProfileId) {
      return undefined;
    }
    syncPushSubscription(loggedInProfileId, API_BASE_URL);
    const heartbeat = () => { if (!document.hidden) fetch(`${API_BASE_URL}/presence/${loggedInProfileId}/heartbeat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => {}); };
    heartbeat();
    const heartbeatId = window.setInterval(heartbeat, 25000);
    const resyncPush = () => {
      if (!document.hidden) syncPushSubscription(loggedInProfileId, API_BASE_URL);
    };
    const refetchNow = () => { if (!document.hidden) { fetchRequests(loggedInProfileId); fetchConversations(loggedInProfileId); } };
    document.addEventListener("visibilitychange", resyncPush);
    document.addEventListener("visibilitychange", refetchNow);
    window.addEventListener("focus", resyncPush);
    window.addEventListener("focus", refetchNow);
    fetchRequests(loggedInProfileId);
    fetchConversations(loggedInProfileId);
    // 5s visible-only polling (was 15s): interest/chat badges feel instant
    // without hammering the backend from background tabs. Open chat itself
    // is WebSocket-instant; this only covers requests/conversation list.
    const intervalId = window.setInterval(() => {
      if (document.hidden) return;
      fetchRequests(loggedInProfileId);
      fetchConversations(loggedInProfileId);
    }, 3000);
    return () => {
      window.clearInterval(intervalId);
      window.clearInterval(heartbeatId);
      document.removeEventListener("visibilitychange", resyncPush);
      document.removeEventListener("visibilitychange", refetchNow);
      window.removeEventListener("focus", resyncPush);
      window.removeEventListener("focus", refetchNow);
    };
  }, [loggedInProfileId]);

  useEffect(() => {
    if (!selectedConversationId) {
      return undefined;
    }
    const socket = new WebSocket(
      `${WS_BASE_URL}/ws/conversations/${selectedConversationId}`,
    );
    socket.onmessage = (event) => {
      const nextMessage = JSON.parse(event.data);
      if (nextMessage.senderProfileId !== Number(loggedInProfileId)) {
        playNotificationTone("message");
        const senderName = nextMessage.senderName?.trim() || "SoulSync AI";
        const messagePreview = (nextMessage.message || "").trim().replace(/\s+/g, " ") || "Sent you a message";
        setToast({ title: senderName, body: messagePreview });
        if (document.hidden) {
          showLocalNotification(
            senderName,
            messagePreview,
            `/#/matches/chat/${nextMessage.conversationId || selectedConversationId}`,
          );
        }
        window.setTimeout(() => setToast(null), 6000);
      }
      setPersonMessages((currentMessages) =>
        upsertChatMessage(currentMessages, nextMessage),
      );
    };
    return () => socket.close();
  }, [loggedInProfileId, selectedConversationId]);

  const loggedInProfile = useMemo(
    () =>
      profiles.find((candidate) => candidate.id === Number(loggedInProfileId)),
    [profiles, loggedInProfileId],
  );

  const selectedProfile = useMemo(
    () =>
      profiles.find((candidate) => candidate.id === Number(selectedProfileId)),
    [profiles, selectedProfileId],
  );

  const visibleMatches = (() => {
    const eligible = buildFallbackMatches(profiles, loggedInProfileId);
    if (!matches.length) return eligible;
    const have = new Set(matches.map((m) => m.profile.id));
    const missing = eligible.filter((m) => !have.has(m.profile.id));
    // Never let a partial/slow matches response shrink the deck (3 vs 9 bug).
    return missing.length ? [...matches, ...missing] : matches;
  })();

  const pendingIncomingRequests = interestRequests.filter(
    (request) =>
      request.status === "PENDING" &&
      request.receiverProfile.id === Number(loggedInProfileId),
  );

  const selectedConversation = conversations.find(
    (conversation) => conversation.id === Number(selectedConversationId),
  );

  async function fetchProfiles(viewerOverride) {
    try {
      const viewerId = viewerOverride ?? loggedInProfileIdRef.current;
      const response = await fetch(`${API_BASE_URL}/profiles${viewerId ? `?viewerId=${viewerId}` : ""}`);
      if (!response.ok) {
        throw new Error("Profile API unavailable");
      }
      const apiProfiles = await response.json();
      const decorated = withPhotos(apiProfiles);
      if (decorated.length) writeDeckCache({ profiles: apiProfiles });
      const session = readStoredSession();
      setProfiles((current) => {
        // Union merge: fresh wins per id, partial response never shrinks deck.
        let merged = decorated.length >= current.length ? decorated
          : current.map((c) => decorated.find((d) => d.id === c.id) || c)
              .concat(decorated.filter((d) => !current.some((c) => c.id === d.id)));
        if (session && !merged.some((candidate) => candidate.id === session.profile.id))
          merged = upsertProfile(merged, withPhoto(session.profile));
        return merged;
      });
      setStatus("Profiles curated around who you are — not just your biodata.");
      if (loggedInProfileIdRef.current) {
        fetchMatches(loggedInProfileIdRef.current);
      }
    } catch {
      setStatus("Preview mode — curated profiles while the live service wakes up.");
    }
  }
  async function handleDeleteAccount() {

  if (!loggedInProfileId) {
    alert("No profile selected.");
    return;
  }

  const confirmDelete = window.confirm(
    "⚠️ Are you sure you want to delete your account?\n\nThis action cannot be undone."
  );

  if (!confirmDelete) return;

  try {
    const response = await fetch(
      `${API_BASE_URL}/profiles/${loggedInProfileId}`,
      {
        method: "DELETE",
      }
    );

    if (!response.ok) {
      throw new Error("Delete failed");
    }

    // Remove deleted profile from UI
    setProfiles((prev) =>
      prev.filter((p) => p.id !== Number(loggedInProfileId))
    );

    // Logout
    resetToLogin();

    alert("✅ Account deleted successfully!");

  } catch (error) {
    console.error(error);
    alert("❌ Failed to delete account.");
  }
}

  async function enterSession(sessionProfile) {
    knownIncomingRequestIds.current = new Set();
    didLoadRequests.current = false;
    const decoratedProfile = withPhoto(sessionProfile);
    setProfiles((currentProfiles) =>
      upsertProfile(currentProfiles, decoratedProfile),
    );
    storeSession(decoratedProfile);
    setLoggedInProfileId(decoratedProfile.id);
    setSelectedProfileId(null);
    setReport(null);
    setIsAssistantOpen(false);
    setAiMessages([]);
    // Parallel, none blocks the deck; profiles refetched WITH viewerId so
    // mutual phone/photo reveal correctly after fresh login.
    fetchProfiles(decoratedProfile.id);
    fetchMatches(decoratedProfile.id);
    fetchRequests(decoratedProfile.id);
    fetchConversations(decoratedProfile.id);
  }

  async function loginWithPassword(credentials) {
    setIsAuthLoading(true);
    setAuthError("");
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });
      if (!response.ok) {
        throw new Error("Login failed");
      }
      const auth = await response.json();
      await enterSession(auth.profile);
      setStatus("Welcome back — your world is ready.");
    } catch {
      const demoProfile = demoLogin(credentials);
      if (!demoProfile) {
        setAuthError(
          "That email and password did not match. Check them once, or create your profile instead.",
        );
      } else {
        await enterSession(demoProfile);
        setStatus("Preview login. Start the API for real backend login.");
      }
    } finally {
      setIsAuthLoading(false);
    }
  }

  async function signup(signupData, selectedImage) {
    console.log("Signup function called");
    console.log("Selected Image:", selectedImage);
    console.log("selectedImage exists?", !!selectedImage);
    setIsAuthLoading(true);
    setAuthError("");
    try {
  let updatedSignupData = { ...signupData };
  console.log("Selected Image:", selectedImage);

  // Upload image if selected
  // Upload image if selected
if (selectedImage) {

    const formData = new FormData();

    formData.append("image", selectedImage);

    const uploadResponse = await fetch(`${API_BASE_URL}/upload`, {

        method: "POST",

        body: formData,

    });

    if (!uploadResponse.ok) {

        throw new Error("Image upload failed");

    }

    const uploadData = await uploadResponse.json();

    updatedSignupData.profile.photoUrl = uploadData.url;

    const response = await fetch(`${API_BASE_URL}/auth/signup`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify(updatedSignupData),
});
}
  

  const response = await fetch(`${API_BASE_URL}/auth/signup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(updatedSignupData),
  });

  if (!response.ok) {
    throw new Error("Signup failed");
  }

  const auth = await response.json();
  await enterSession(auth.profile);
  setStatus("Signup complete. Your match list is ready.");
} 
    catch {
      const localProfile = {
        ...signupData.profile,
        id: Math.max(...profiles.map((profile) => profile.id)) + 1,
        photo: photoForProfile(signupData.profile, profiles.length),
      };
      await enterSession(localProfile);
      setStatus(
        "Preview signup created in browser. Start the API to save new accounts.",
      );
    } finally {
      setIsAuthLoading(false);
    }
  }

  async function fetchMatches(profileId) {
    try {
      const response = await fetch(
        `${API_BASE_URL}/matches?profileId=${profileId}`,
      );
      if (!response.ok) {
        throw new Error("Matches API unavailable");
      }
      const apiMatches = await response.json();
      if (apiMatches.length) writeDeckCache({ matches: apiMatches });
      setMatches((current) => apiMatches.length >= current.length
        ? apiMatches.map((match) => ({ ...match, profile: withPhoto(match.profile) }))
        : current);
      setStatus("Ranked by personality, values, city and long-term goals.");
    } catch {
      setMatches((current) => current.length ? current : buildFallbackMatches(profilesRef.current, profileId));
      setStatus("Preview matches for now — live ranking returns with the service.");
    }
  }

  function openProfile(profileId) {
    trackEvent("profile_viewed");
    // Real "Who viewed me" tracking — fire-and-forget, never blocks opening.
    const viewerId = Number(loggedInProfileIdRef.current);
    const viewedId = Number(profileId);
    if (viewerId && viewedId && viewerId !== viewedId) {
      fetch(`${API_BASE_URL}/profile-views`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ viewerId, viewedId }),
        keepalive: true,
      }).catch(() => {});
    }
    // Opening a profile shows ONLY the profile. The AI advisor opens
    // solely on an explicit manual click (Chat with AI advisor / nav).
    window.history.pushState({ soulsync: true }, "", `#/profile/${Number(profileId)}`);
    setSelectedProfileId(Number(profileId));
    // Fresh detail with viewerId: reveals phone/photo if mutual, re-hides if not.
    fetch(`${API_BASE_URL}/profiles/${viewedId}${viewerId ? `?viewerId=${viewerId}` : ""}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((fresh) => { if (fresh) setProfiles((cur) => upsertProfile(cur, withPhoto(fresh))); })
      .catch(() => {});
    setReport(null);
    setIsAssistantOpen(false);
    setAiMessages([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function createReport(matchProfileId = selectedProfileId) {
    if (!loggedInProfileId || !matchProfileId) {
      return;
    }
    setIsReportLoading(true);
    setIsAssistantOpen(false);
    try {
      const response = await fetch(`${API_BASE_URL}/match-reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileOneId: Number(loggedInProfileId),
          profileTwoId: Number(matchProfileId),
        }),
      });
      if (!response.ok) {
        throw new Error("Report API unavailable");
      }
      setReport(await response.json());
        setStatus("Your compatibility intelligence is ready.");
    } catch {
      const matchProfile =
        profiles.find((profile) => profile.id === Number(matchProfileId)) ??
        selectedProfile;
      setReport(buildFallbackReport(loggedInProfile, matchProfile));
      setStatus("Preview insight shown — live scoring returns with the service.");
    } finally {
      setIsReportLoading(false);
    }
  }

  async function sendAiMessage(message) {
    // History for continuity: prior real turns only (skip the canned
    // greeting + loading placeholder). First user message may greet;
    // follow-ups must not repeat Hello/Namaste openings.
    const history = aiMessages
      .filter((m) => m && m.content && m !== AI_GREETING
        && !String(m.content).startsWith("SoulSync is understanding"))
      .slice(-12)
      .map((m) => ({ role: m.role, content: String(m.content).slice(0, 2000) }));
    const firstMessage = !history.some((m) => m.role === "user");
    const userMessage = { role: "user", content: message };
    setAiMessages((currentMessages) => [
      ...currentMessages,
      userMessage,
      { role: "assistant", content: "SoulSync is understanding this match…" },
    ]);
    try {
      const response = await fetch(`${API_BASE_URL}/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileOneId: Number(loggedInProfileId),
          profileTwoId: Number(selectedProfileId),
          message,
          history,
          firstMessage,
        }),
      });
      if (!response.ok) {
        throw new Error("AI chat failed");
      }
      const answer = await response.json();
      setAiMessages((currentMessages) =>
        replaceLastAssistantMessage(currentMessages, answer.reply),
      );
      setStatus(
        answer.generatedByOpenAi
          ? `AI answered with ${answer.model}`
          : "AI fallback answered. Check Gemini key and backend console for real model output.",
      );
    } catch (error) {
      setAiMessages((currentMessages) =>
        replaceLastAssistantMessage(
          currentMessages,
          "I could not reach SoulSync Intelligence just now. Give it a moment and ask me again — your question is worth a proper answer.",
        ),
      );
      setStatus("SoulSync Intelligence could not answer just now. Please ask again in a moment.");
    }
  }

  async function fetchRequests(profileId) {
    // One poll at a time: overlapping polls used to discard each other's
    // results (slow API + 5s interval = receiver never updated).
    if (requestsFetchInFlight.current) return;
    requestsFetchInFlight.current = true;
    const startedAt = Date.now();
    try {
      const response = await fetch(
        `${API_BASE_URL}/interest-requests?profileId=${profileId}&box=all`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error("Requests API unavailable");
      const apiRequests = await response.json();
      if (requestMutationAt.current > startedAt) {
        // Local mutation during this poll: merge instead of discarding so
        // new incoming requests still land, but never resurrect resolved.
        apiRequests.forEach((r) => {
          const resolved = resolvedRequestIds.current.get(r.id);
          if (resolved && r.status === "PENDING") r.status = resolved;
        });
      }
      const now = Date.now();
      for (const [id, at] of withdrawnRequestIds.current) {
        if (now - at > 60000) withdrawnRequestIds.current.delete(id);
      }
      const decoratedRequests = apiRequests
        .map(withPhotosOnRequest)
        .map((r) => {
          const resolved = resolvedRequestIds.current.get(r.id);
          return resolved && r.status === "PENDING" ? { ...r, status: resolved } : r;
        })
        .filter((r) => !withdrawnRequestIds.current.has(r.id));
      notifyAboutNewIncomingRequests(decoratedRequests, profileId);
      setInterestRequests((current) => {
        // Preserve optimistic (temp-id) requests the server hasn't echoed yet.
        const optimistic = current.filter(
          (r) => r.id < 0 && !decoratedRequests.some(
            (s) => s.senderProfile.id === r.senderProfile.id && s.receiverProfile.id === r.receiverProfile.id && s.status === "PENDING",
          ),
        );
        return [...optimistic, ...decoratedRequests];
      });
    } catch {
      // Keep current state on transient failure — never blank the list.
    } finally {
      requestsFetchInFlight.current = false;
    }
  }

  async function fetchConversations(profileId) {
    try {
      const response = await fetch(
        `${API_BASE_URL}/conversations?profileId=${profileId}`,
      );
      if (!response.ok) throw new Error("Conversations API unavailable");
      const apiConversations = await response.json();
      setConversations(apiConversations.map(withPhotosOnConversation));
    } catch {
      // Keep current conversations on transient failure.
    }
  }

  async function sendInterest(receiverProfileId) {
    const receiverId = Number(receiverProfileId);
    const senderId = Number(loggedInProfileId);
    if (!receiverId || !senderId || receiverId === senderId) return;
    if (inFlightSends.current.has(receiverId)) return; // double-tap / swipe+button guard
    const existing = interestRequests.find(
      (r) => ((r.senderProfile.id === senderId && r.receiverProfile.id === receiverId) ||
              (r.senderProfile.id === receiverId && r.receiverProfile.id === senderId)) &&
             (r.status === "PENDING" || r.status === "ACCEPTED"),
    );
    if (existing) return;
    inFlightSends.current.add(receiverId);
    addLiked(receiverId, loggedInProfileId);
    const receiver = profiles.find((c) => c.id === receiverId) || { id: receiverId, fullName: "them" };
    const sender = profiles.find((c) => c.id === senderId) || { id: senderId, fullName: "" };
    const tempId = -Date.now();
    const optimistic = { id: tempId, status: "PENDING", senderProfile: sender, receiverProfile: receiver, createdAt: new Date().toISOString(), optimistic: true };
    requestMutationAt.current = Date.now();
    // Instant UI: Sent state + Souls Aligned immediately, server confirms behind.
    setInterestRequests((current) => [optimistic, ...current.filter((r) => !(r.senderProfile.id === senderId && r.receiverProfile.id === receiverId))]);
    setStatus(`Interest sent to ${receiver.fullName}`);
    setAlignedName(receiver.fullName);
    try {
      const response = await fetch(`${API_BASE_URL}/interest-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senderProfileId: senderId, receiverProfileId: receiverId }),
      });
      if (!response.ok) throw new Error("Interest request failed");
      const request = withPhotosOnRequest(await response.json());
      requestMutationAt.current = Date.now();
      setInterestRequests((current) => upsertInterestRequest(current.filter((r) => r.id !== tempId), request));
    } catch (error) {
      requestMutationAt.current = Date.now();
      setInterestRequests((current) => current.filter((r) => r.id !== tempId));
      setAlignedName(null);
      setStatus("That interest could not be sent just now. Please try again in a moment.");
    } finally {
      inFlightSends.current.delete(receiverId);
    }
  }

  async function acceptInterest(requestId) {
    // Instant: card leaves "People interested in you" immediately.
    const previous = interestRequests.find((r) => r.id === requestId);
    resolvedRequestIds.current.set(requestId, "ACCEPTED");
    requestMutationAt.current = Date.now();
    setInterestRequests((current) => current.map((r) => r.id === requestId ? { ...r, status: "ACCEPTED" } : r));
    setStatus("Connected 💛 Opening your private chat…");
    try {
      const response = await fetch(
        `${API_BASE_URL}/interest-requests/${requestId}/accept`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profileId: Number(loggedInProfileId) }),
        },
      );
      if (!response.ok) {
        throw new Error("Accept request failed");
      }
      const conversation = withPhotosOnConversation(await response.json());
      requestMutationAt.current = Date.now();
      openConversation(conversation);
      fetchProfiles(loggedInProfileId);
      fetchRequests(loggedInProfileId);
      fetchConversations(loggedInProfileId);
      setStatus("Connection accepted. Your private chat is open.");
      setAlignedName(otherConversationProfile(conversation, Number(loggedInProfileId))?.fullName || "");
    } catch (error) {
      resolvedRequestIds.current.delete(requestId);
      if (previous) setInterestRequests((current) => upsertInterestRequest(current, previous));
      setStatus("That connection could not be accepted just now. Please try again in a moment.");
    }
  }

  async function declineInterest(requestId) {
    resolvedRequestIds.current.set(requestId, "DECLINED");
    requestMutationAt.current = Date.now();
    setInterestRequests((current) => current.map((r) => r.id === requestId ? { ...r, status: "DECLINED" } : r));
    try {
      const response = await fetch(
        `${API_BASE_URL}/interest-requests/${requestId}/decline`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profileId: Number(loggedInProfileId) }),
        },
      );
      if (!response.ok) {
        throw new Error("Decline request failed");
      }
      const request = withPhotosOnRequest(await response.json());
      setInterestRequests((currentRequests) =>
        upsertInterestRequest(currentRequests, request),
      );
      setStatus("Not now — request set aside kindly.");
    } catch (error) {
      setStatus("That could not be updated just now. Please try again in a moment.");
    }
  }

  async function withdrawInterest(request) {
    if (!request?.id || request.id < 0) return; // still sending; wait for server id
    if (inFlightWithdraws.current.has(request.id)) return;
    const name = request.receiverProfile?.fullName || "this person";
    if (!window.confirm(`Unsend your interest to ${name}? They will no longer see this request.`)) return;
    inFlightWithdraws.current.add(request.id);
    // Instant unsend + tombstone so an in-flight poll cannot resurrect it.
    withdrawnRequestIds.current.set(request.id, Date.now());
    requestMutationAt.current = Date.now();
    setInterestRequests((current) => current.filter((r) => r.id !== request.id));
    setStatus(`Interest to ${name} unsent. You can connect again anytime.`);
    try {
      const response = await fetch(
        `${API_BASE_URL}/interest-requests/${request.id}/withdraw`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profileId: Number(loggedInProfileId) }) },
      );
      if (!response.ok) throw new Error("Withdraw failed");
      requestMutationAt.current = Date.now();
    } catch {
      withdrawnRequestIds.current.delete(request.id);
      requestMutationAt.current = Date.now();
      setInterestRequests((current) => upsertInterestRequest(current, request));
      setStatus("That interest could not be unsent just now. Please try again in a moment.");
    } finally {
      inFlightWithdraws.current.delete(request.id);
    }
  }

  async function unfollowConnection(request, otherName) {
    if (!request?.id || request.id < 0) return;
    const name = otherName || "this person";
    if (!window.confirm(`Unfollow ${name}? Your connection and private chat will end, and phone/photo will be hidden again. You can Connect again later.`)) return;
    withdrawnRequestIds.current.set(request.id, Date.now());
    resolvedRequestIds.current.set(request.id, "REMOVED");
    requestMutationAt.current = Date.now();
    const prevRequests = interestRequests; const prevConversations = conversations;
    setInterestRequests((cur) => cur.filter((r) => r.id !== request.id));
    setConversations((cur) => cur.filter((c) => c.interestRequestId !== request.id &&
      !((c.profileOne?.id === request.senderProfile.id && c.profileTwo?.id === request.receiverProfile.id) ||
        (c.profileOne?.id === request.receiverProfile.id && c.profileTwo?.id === request.senderProfile.id))));
    setSelectedConversationId(null);
    setStatus(`Unfollowed ${name}. You can Connect again anytime.`);
    try {
      const response = await fetch(`${API_BASE_URL}/interest-requests/${request.id}/unfollow`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId: Number(loggedInProfileId) }),
      });
      if (!response.ok) throw new Error("Unfollow failed");
      requestMutationAt.current = Date.now();
      fetchProfiles(loggedInProfileId);
    } catch {
      withdrawnRequestIds.current.delete(request.id);
      resolvedRequestIds.current.delete(request.id);
      setInterestRequests(prevRequests); setConversations(prevConversations);
      setStatus("That connection could not be removed just now. Please try again.");
    }
  }

  async function fetchConversationMessages(conversationId) {
    fetchedConversationIdRef.current = conversationId;
    try {
      const response = await fetch(
        `${API_BASE_URL}/conversations/${conversationId}/messages?profileId=${loggedInProfileIdRef.current}`,
      );
      if (!response.ok) {
        throw new Error("Messages API unavailable");
      }
      setPersonMessages(await response.json());
    } catch {
      setPersonMessages([]);
    }
  }

  // Restore chat messages after reload / Back into a chat route.
  useEffect(() => {
    if (
      selectedConversationId &&
      fetchedConversationIdRef.current !== selectedConversationId
    ) {
      fetchConversationMessages(selectedConversationId);
    }
    if (!selectedConversationId) fetchedConversationIdRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedConversationId]);

  async function openConversation(conversation) {
    const decoratedConversation = withPhotosOnConversation(conversation);
    setConversations((currentConversations) =>
      upsertConversation(currentConversations, decoratedConversation),
    );
    setSelectedConversationId(conversation.id);
    setIsRequestCenterOpen(false);
    fetchConversationMessages(conversation.id);
  }

  async function sendPersonMessage(message) {
    if (!selectedConversationId || !message.trim()) {
      return;
    }
    // Instant local echo: show the message immediately, swap in the saved
    // row when the API returns (removes perceived send lag entirely).
    const tempId = -Date.now();
    const optimistic = {
      id: tempId,
      conversationId: selectedConversationId,
      senderProfileId: Number(loggedInProfileId),
      message: message.trim(),
      createdAt: new Date().toISOString(),
      pending: true,
    };
    setPersonMessages((current) => [...current, optimistic]);
    try {
      const response = await fetch(
        `${API_BASE_URL}/conversations/${selectedConversationId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            senderProfileId: Number(loggedInProfileId),
            message: message.trim(),
          }),
        },
      );
      if (!response.ok) {
        throw new Error("Message API unavailable");
      }
      const savedMessage = await response.json();
      setPersonMessages((currentMessages) =>
        upsertChatMessage(
          currentMessages.filter((entry) => entry.id !== tempId),
          savedMessage,
        ),
      );
    } catch (error) {
      setPersonMessages((currentMessages) =>
        currentMessages.filter((entry) => entry.id !== tempId),
      );
      setStatus("Your message could not be sent just now. Please try again.");
    }
  }

  function notifyAboutNewIncomingRequests(requests, profileId) {
    const incomingRequestIds = requests
      .filter(
        (request) =>
          request.status === "PENDING" &&
          request.receiverProfile.id === Number(profileId),
      )
      .map((request) => request.id);

    const newRequests = requests.filter(
      (request) =>
        request.status === "PENDING" &&
        request.receiverProfile.id === Number(profileId) &&
        !knownIncomingRequestIds.current.has(request.id),
    );

    if (didLoadRequests.current && newRequests.length > 0) {
      playNotificationTone("request");
      const senderName = newRequests[0].senderProfile?.fullName?.trim() || "Someone";
      const body = newRequests.length > 1
        ? `${senderName} and ${newRequests.length - 1} more sent you an interest request 💛`
        : "Sent you an interest request 💛";
      setToast({ title: senderName, body });
      if (document.hidden) showLocalNotification(senderName, body, "/#/matches/requests");
      window.setTimeout(() => setToast(null), 6000);
    }

    knownIncomingRequestIds.current = new Set(incomingRequestIds);
    didLoadRequests.current = true;
  }

  if (!loggedInProfile) {
    return (
      <LoginScreen
        onLogin={loginWithPassword}
        onSignup={signup}
        status={status}
        error={authError}
        isLoading={isAuthLoading}
      />
    );
  }

  const anyModalOpen = isRequestCenterOpen || isProfileModalOpen || isAssistantOpen || isLikedOpen || isPassedOpen || Boolean(selectedConversation);
  return (
    <main className={`app-shell tab-${mobileTab}${selectedProfile ? " viewing-profile" : ""}${anyModalOpen ? " modal-open" : ""}`}>
      <CinematicIntro />
      <CinematicFX />
      <TopNav
        profile={loggedInProfile}
        pendingRequestCount={pendingIncomingRequests.length}
        conversationCount={conversations.length}
        onOpenRequestCenter={() =>
          isRequestCenterOpen
            ? closeViaHistory("/requests", () => setIsRequestCenterOpen(false))
            : setIsRequestCenterOpen(true)
        }
        onGoMatches={() => {
          setSelectedProfileId(null);
          setReport(null);
          setIsAssistantOpen(false);
          setMobileTab("matches");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onLiked={() => openLiked("center")}
        onDiscover={() => {
          setSelectedProfileId(null);
          setReport(null);
          setIsAssistantOpen(false);
          setMobileTab("discover");
          window.setTimeout(() => document.getElementById("matches")?.scrollIntoView({ behavior: "smooth" }), 60);
        }}
        onConnections={() => {
          setIsRequestCenterOpen(true);
          window.setTimeout(() => document.getElementById("connection-requests")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
        }}
        onMessages={() => {
          setIsRequestCenterOpen(true);
          window.setTimeout(() => document.getElementById("your-chats")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
        }}
        onOpenAdvisor={() => {
          if (selectedProfileId) {
            setAiMessages((current) => (current.length ? current : [AI_GREETING]));
            setIsAssistantOpen(true);
          } else {
            setStatus("Pick a profile first — SoulSync Intelligence works best with someone in mind.");
            setSelectedProfileId(null);
            setMobileTab("discover");
            window.setTimeout(() => document.getElementById("matches")?.scrollIntoView({ behavior: "smooth" }), 60);
          }
        }}
        onDeleteAccount={handleDeleteAccount}
        onOpenProfile={() => {
          console.log("Opening Modal");
          setIsProfileModalOpen(true);
        }}
        onLogout={resetToLogin}
        requests={interestRequests}
        conversations={conversations}
        onOpenFilters={() => {
          setSelectedProfileId(null);
          setMobileTab("matches");
          window.setTimeout(() => document.getElementById("dashboard-tools")?.scrollIntoView({ behavior: "smooth" }), 60);
        }}
      />

      {isRequestCenterOpen && (
        <RequestCenter
          loggedInProfile={loggedInProfile}
          requests={interestRequests}
          conversations={conversations}
          onClose={() => closeViaHistory("/requests", () => setIsRequestCenterOpen(false))}
          onAccept={acceptInterest}
          onDecline={declineInterest}
          onWithdraw={withdrawInterest}
          onUnfollow={unfollowConnection}
          onOpenConversation={openConversation}
        />
      )}

      {selectedProfile ? (
        <ProfileDetail
          loggedInProfile={loggedInProfile}
          profile={selectedProfile}
          request={requestBetween(
            interestRequests,
            loggedInProfile.id,
            selectedProfile.id,
          )}
          conversation={conversationBetween(
            conversations,
            loggedInProfile.id,
            selectedProfile.id,
          )}
          report={report}
          matchScore={visibleMatches.find((match) => match.profile.id === selectedProfile.id)?.overallScore}
          isAssistantOpen={isAssistantOpen}
          isReportLoading={isReportLoading}
          aiMessages={aiMessages}
          onBack={() => window.history.back()}
          onToggleAssistant={() => {
            if (isAssistantOpen) {
              closeViaHistory("/advisor", () => setIsAssistantOpen(false));
            } else {
              setAiMessages((current) => (current.length ? current : [AI_GREETING]));
              setIsAssistantOpen(true);
            }
          }}
          onReport={() => createReport(selectedProfile.id)}
          onSendAiMessage={sendAiMessage}
          onSendInterest={() => sendInterest(selectedProfile.id)}
          onWithdraw={withdrawInterest}
          onUnfollow={unfollowConnection}
          onOpenConversation={openConversation}
        />
      ) : (
        <Dashboard
          profile={loggedInProfile}
          matches={visibleMatches}
          allProfiles={profiles}
          requests={interestRequests}
          conversations={conversations}
          onOpenRequests={() => setIsRequestCenterOpen(true)}
          status={status}
          onOpenProfile={openProfile}
          onReport={(matchId) => {
            setSelectedProfileId(Number(matchId));
            createReport(matchId);
          }}
          view={mobileTab}
          onGoLiked={openLiked}
          onGoPassed={openPassed}
          onEditProfile={() => setIsProfileModalOpen(true)}
          onSendInterest={sendInterest}
          onWithdraw={withdrawInterest}
          onOpenConversation={openConversation}
        />
      )}

      {selectedConversation && (
        <PersonChatPopover
          conversation={selectedConversation}
          loggedInProfile={loggedInProfile}
          messages={personMessages}
          onClose={() =>
            closeViaHistory("/chat/", () => {
              setSelectedConversationId(null);
              setPersonMessages([]);
            })
          }
          onSendMessage={sendPersonMessage}
          onUnfollow={() => {
            const other = otherConversationProfile(selectedConversation, Number(loggedInProfileId));
            const req = requestBetween(interestRequests, Number(loggedInProfileId), other?.id)
              || { id: selectedConversation.interestRequestId, senderProfile: selectedConversation.profileOne, receiverProfile: selectedConversation.profileTwo };
            unfollowConnection(req, other?.fullName);
          }}
        />
      )}
      <NotificationPrompt profileId={loggedInProfileId} apiBase={API_BASE_URL} />
      <NotificationToast toast={toast} onDismiss={() => setToast(null)} />
      <EditProfileModal
        isOpen={isProfileModalOpen}
        profile={loggedInProfile}
        onClose={() => closeViaHistory("/my-profile", () => setIsProfileModalOpen(false))}
        onSave={async (updatedProfile) => {
  try {
    console.log("Sending to backend:", updatedProfile);
    const response = await fetch(
      `${API_BASE_URL}/profiles/${updatedProfile.id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updatedProfile),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to update profile");
    }

    const savedProfile = await response.json();
    console.log(savedProfile);

    // Update the profile list
    setProfiles((prevProfiles) =>
      prevProfiles.map((p) =>
        p.id === savedProfile.id
          ? withPhotos([savedProfile])[0]
          : p
      )
    );


    storeSession(withPhotos([savedProfile])[0]);
    if (window.location.hash.includes("/my-profile")) window.history.back();
    else setIsProfileModalOpen(false);

    alert("✅ Profile Updated Successfully!");

  } catch (error) {
    console.error(error);
    alert("❌ Failed to update profile");
  }
}}
      />
      {isLikedOpen && (
        <SwipeListModal
          kind="liked" origin={listPopupOrigin}
          profile={loggedInProfile}
          matches={visibleMatches}
          allProfiles={profiles}
          requests={interestRequests}
          conversations={conversations}
          onClose={() => setIsLikedOpen(false)}
          onOpenProfile={(id) => { setIsLikedOpen(false); openProfile(id); }}
          onReport={(matchId) => { setIsLikedOpen(false); setSelectedProfileId(Number(matchId)); createReport(matchId); }}
          onSendInterest={sendInterest}
          onWithdraw={withdrawInterest}
          onOpenConversation={(conversation) => { setIsLikedOpen(false); openConversation(conversation); }}
        />
      )}
      {isPassedOpen && (
        <SwipeListModal
          kind="passed" origin={listPopupOrigin}
          profile={loggedInProfile}
          matches={visibleMatches}
          allProfiles={profiles}
          requests={interestRequests}
          conversations={conversations}
          onClose={() => setIsPassedOpen(false)}
          onOpenProfile={(id) => { setIsPassedOpen(false); openProfile(id); }}
          onReport={(matchId) => { setIsPassedOpen(false); setSelectedProfileId(Number(matchId)); createReport(matchId); }}
          onSendInterest={sendInterest}
          onWithdraw={withdrawInterest}
          onOpenConversation={(conversation) => { setIsPassedOpen(false); openConversation(conversation); }}
        />
      )}
      <MobileTabBar
        profile={loggedInProfile}
        activeTab={isLikedOpen ? "liked" : isProfileModalOpen ? "profile" : isRequestCenterOpen || selectedConversation ? "chats" : mobileTab}
        pendingCount={pendingIncomingRequests.length}
        onMatches={() => { setMobileTab("matches"); setSelectedProfileId(null); setIsRequestCenterOpen(false); setIsProfileModalOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}
        onDiscover={() => { setMobileTab("discover"); setSelectedProfileId(null); setIsRequestCenterOpen(false); setIsProfileModalOpen(false); window.setTimeout(() => document.getElementById("matches")?.scrollIntoView({ behavior: "smooth" }), 60); }}
        onLiked={() => openLiked("center")}
        onChats={() => setIsRequestCenterOpen(true)}
        onProfile={() => setIsProfileModalOpen(true)}
      />
      <SoulsAligned
        open={Boolean(alignedName)}
        name={alignedName || ""}
        onDone={() => setAlignedName(null)}
      />
    </main>
  );
}

function MobileTabBar({ profile, activeTab, pendingCount, onMatches, onDiscover, onLiked, onChats, onProfile }) {
  const { likedIds } = useLiked(profile?.id);
  const tabs = [
    { id: "matches", label: "Home", icon: <Home size={22} />, onClick: onMatches, badge: 0 },
    { id: "discover", label: "Discover", icon: <Compass size={22} />, onClick: onDiscover, badge: 0 },
    { id: "liked", label: "Liked", icon: <Heart size={22} />, onClick: onLiked, badge: likedIds.length },
    { id: "chats", label: "Chats", icon: <MessageCircle size={22} />, onClick: onChats, badge: pendingCount },
    { id: "profile", label: "Profile", icon: <img src={profile.photo} alt="" />, onClick: onProfile, badge: 0 },
  ];
  return (
    <nav className="mobile-tab-bar" aria-label="Primary">
      {tabs.map((tab) => (
        <button key={tab.id} type="button" className={activeTab === tab.id ? "mobile-tab active" : "mobile-tab"}
          aria-current={activeTab === tab.id ? "page" : undefined} onClick={tab.onClick}>
          <span className="mobile-tab-icon">{tab.icon}{tab.badge > 0 && <span className="mobile-tab-badge">{tab.badge > 99 ? "99+" : tab.badge}</span>}</span>
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}

function LoginScreen({ onLogin, onSignup, status, error, isLoading }) {
  const [mode, setMode] = useState("login");
  const [credentials, setCredentials] = useState({
    email: "",
    password: "",
  });
  const [selectedImage, setSelectedImage] = useState(null);
  const [toast, setToast] = useState(null);
  const [signupData, setSignupData] = useState({
    email: "",
    phone: "",
    password: "",
    profile: {
      fullName: "",
      gender: "",
      age: "",
      heightCm: "",
      city: "",
      state: "",
      religion: "",
      community: "",
      motherTongue: "",
      education: "",
      profession: "",
      annualIncome: "",
      diet: "",
      smoking: "",
      drinking: "",
      familyType: "",
      wantsChildren: "",
      relocation: "",
      about: "",
      interests: "",
      lifeGoals: "",
      partnerExpectations: "",
      photoUrl: "",
    },
  });
  const spotlight = fallbackProfiles[1];

  function updateSignupProfile(field, value) {
    setSignupData((currentData) => ({
      ...currentData,
      profile: {
        ...currentData.profile,
        [field]:
          field === "age" || field === "heightCm" ? Number(value) : value,
      },
    }));
  }

  const filled = (value) => String(value ?? "").trim() !== "";
  const profileData = signupData.profile;
  const signupReady =
    filled(signupData.email) && /^\S+@\S+\.\S+$/.test(signupData.email.trim()) &&
    filled(signupData.phone) && filled(signupData.password) &&
    filled(profileData.fullName) && Number(profileData.age) > 0 &&
    Number(profileData.heightCm) > 0 && filled(profileData.gender) &&
    filled(profileData.city) && filled(profileData.state) &&
    filled(profileData.religion) && filled(profileData.community) &&
    filled(profileData.motherTongue) && filled(profileData.education) &&
    filled(profileData.profession) && filled(profileData.annualIncome) &&
    filled(profileData.diet) && filled(profileData.about) &&
    filled(profileData.lifeGoals) && filled(profileData.partnerExpectations) &&
    filled(profileData.interests) && filled(profileData.familyType) &&
    filled(profileData.wantsChildren) && filled(profileData.relocation);
  const submitSignup = () => {
    if (signupReady && !isLoading) onSignup(signupData, selectedImage);
  };

  const signupSteps = [
    {
      id: "who-you-are",
      question: "Who are you, really?",
      hint: "The basics first — SoulSync reads beyond them, but it starts here.",
      canContinue:
        filled(profileData.fullName) && Number(profileData.age) > 0 &&
        Number(profileData.heightCm) > 0 && filled(profileData.gender),
      content: (
        <div className="ss2-step-fields">
          <TextInput
            label="Full name"
            value={signupData.profile.fullName}
            onChange={(value) => updateSignupProfile("fullName", value)}
          />
          <div className="form-row">
            <TextInput
              label="Age"
              type="number"
              value={signupData.profile.age}
              onChange={(value) => updateSignupProfile("age", value)}
            />
            <TextInput
              label="Height cm"
              type="number"
              value={signupData.profile.heightCm}
              onChange={(value) => updateSignupProfile("heightCm", value)}
            />
          </div>
          <SelectInput
            label="Gender"
            value={signupData.profile.gender}
            options={["Male", "Female"]}
            onChange={(value) => updateSignupProfile("gender", value)}
          />
        </div>
      ),
    },
    {
      id: "your-world",
      question: "What does your world look like?",
      hint: "Your city, your roots, your work — the life someone would be joining.",
      canContinue:
        filled(profileData.city) && filled(profileData.state) &&
        filled(profileData.religion) && filled(profileData.community) &&
        filled(profileData.motherTongue) && filled(profileData.education) &&
        filled(profileData.profession) && filled(profileData.annualIncome) &&
        filled(profileData.diet),
      content: (
        <div className="ss2-step-fields">
          <div className="form-row">
            <TextInput
              label="City"
              value={signupData.profile.city}
              onChange={(value) => updateSignupProfile("city", value)}
            />
            <TextInput
              label="State"
              value={signupData.profile.state}
              onChange={(value) => updateSignupProfile("state", value)}
            />
          </div>
          <div className="form-row">
            <TextInput
              label="Religion"
              value={signupData.profile.religion}
              onChange={(value) => updateSignupProfile("religion", value)}
            />
            <TextInput
              label="Community"
              value={signupData.profile.community}
              onChange={(value) => updateSignupProfile("community", value)}
            />
          </div>
          <TextInput
            label="Mother tongue"
            value={signupData.profile.motherTongue}
            onChange={(value) => updateSignupProfile("motherTongue", value)}
          />
          <TextInput
            label="Education"
            value={signupData.profile.education}
            onChange={(value) => updateSignupProfile("education", value)}
          />
          <TextInput
            label="Profession"
            value={signupData.profile.profession}
            onChange={(value) => updateSignupProfile("profession", value)}
          />
          <div className="form-row">
            <TextInput
              label="Annual income"
              value={signupData.profile.annualIncome}
              onChange={(value) => updateSignupProfile("annualIncome", value)}
            />
            <SelectInput
              label="Diet"
              value={signupData.profile.diet}
              options={["Vegetarian", "Non-vegetarian", "Eggetarian"]}
              onChange={(value) => updateSignupProfile("diet", value)}
            />
          </div>
        </div>
      ),
    },
    {
      id: "what-matters",
      question: "What matters to you?",
      hint: "This is the part SoulSync actually matches on — be honest, be specific.",
      canContinue:
        filled(profileData.about) && filled(profileData.lifeGoals) &&
        filled(profileData.partnerExpectations) && filled(profileData.interests) &&
        filled(profileData.familyType) && filled(profileData.wantsChildren) &&
        filled(profileData.relocation),
      content: (
        <div className="ss2-step-fields">
          <TextArea
            label="About you"
            value={signupData.profile.about}
            onChange={(value) => updateSignupProfile("about", value)}
          />
          <TextInput
            label="Interests (comma separated)"
            value={signupData.profile.interests}
            onChange={(value) => updateSignupProfile("interests", value)}
          />
          <TextArea
            label="Life goals"
            value={signupData.profile.lifeGoals}
            onChange={(value) => updateSignupProfile("lifeGoals", value)}
          />
          <TextArea
            label="Partner expectations"
            value={signupData.profile.partnerExpectations}
            onChange={(value) =>
              updateSignupProfile("partnerExpectations", value)
            }
          />
          <div className="form-row">
            <SelectInput
              label="Family type"
              value={signupData.profile.familyType}
              options={["Nuclear family", "Joint family"]}
              onChange={(value) => updateSignupProfile("familyType", value)}
            />
            <SelectInput
              label="Wants children"
              value={signupData.profile.wantsChildren}
              options={["Yes", "Unsure", "No"]}
              onChange={(value) => updateSignupProfile("wantsChildren", value)}
            />
          </div>
          <TextInput
            label="Relocation preference"
            value={signupData.profile.relocation}
            onChange={(value) => updateSignupProfile("relocation", value)}
          />
        </div>
      ),
    },
    {
      id: "photo-and-account",
      question: "One photo, and you are in.",
      hint: "A recent photo helps the right person recognise you. Your account details stay private.",
      canContinue:
        filled(signupData.email) && /^\S+@\S+\.\S+$/.test(signupData.email.trim()) &&
        filled(signupData.phone) && filled(signupData.password) && !isLoading,
      content: (
        <div className="ss2-step-fields">
          <div className="premium-photo-card">
            <div className="photo-header">
              <div className="photo-icon-box">
                <Camera size={18} />
              </div>
              <div>
                <h3>Profile Photo</h3>
                <p>Add a recent photo to improve your profile visibility.</p>
              </div>
            </div>
            <input
              id="profilePhoto"
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => setSelectedImage(e.target.files[0])}
            />
            <label htmlFor="profilePhoto" className="compact-upload">
              <div className="compact-left">
                {selectedImage ? (
                  <img
                    src={URL.createObjectURL(selectedImage)}
                    className="mini-preview"
                    alt=""
                  />
                ) : (
                  <div className="upload-placeholder">
                    <Upload size={24} />
                  </div>
                )}
              </div>
              <div className="compact-right">
                <h4>
                  {selectedImage ? "Photo Selected" : "Upload Profile Photo"}
                </h4>
                <span>
                  {selectedImage ? selectedImage.name : "JPG, PNG • Max 10MB"}
                </span>
              </div>
              <ChevronRight size={20} />
            </label>
          </div>
          <TextInput
            label="Email"
            type="email"
            value={signupData.email}
            onChange={(value) =>
              setSignupData({ ...signupData, email: value })
            }
          />
          <TextInput
            label="Phone"
            value={signupData.phone}
            onChange={(value) =>
              setSignupData({ ...signupData, phone: value })
            }
          />
          <TextInput
            label="Password"
            type="password"
            autoComplete="new-password"
            value={signupData.password}
            onChange={(value) =>
              setSignupData({ ...signupData, password: value })
            }
          />
          <p className="ss2-signup-note">
            {isLoading
              ? "Creating your profile…"
              : "Signup and see who SoulSync finds for you."}
          </p>
        </div>
      ),
    },
  ];

  return (
    <main className="login-page">
      <CinematicIntro />
      <CinematicFX />
      <section className="login-visual">
        <img
          src={LOGIN_HERO_PHOTO}
          srcSet={`${LOGIN_HERO_PHOTO.replace("w=1800", "w=800")} 800w, ${LOGIN_HERO_PHOTO} 1800w`}
          sizes="(max-width: 979px) 100vw, 60vw"
          alt="Indian bride and groom smiling at their wedding"
        />
        <IntelligenceNetwork />
        <div className="login-brand-lockup">
          <span className="brand-mark">SS</span>
          <span>SoulSync AI</span>
        </div>
        <ThemeToggle className="ss2-login-theme" />
        <div className="login-photo-caption">
          <span className="caption-kicker">SoulSync AI</span>
          <h2 className="ss2-hero-title">
            Find someone who <span className="ss2-hero-serif">gets you.</span>
          </h2>
          <p className="ss2-hero-sub">
            Not just your profile. Your personality. Your ambitions. Your way
            of loving.
          </p>
          <span>
            Profile context, family expectations and AI-guided questions in one
            private match room.
          </span>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-panel-header">
          <p className="eyebrow">SoulSync AI</p>
          <h1>
            {mode === "login" ? "Welcome back." : "Tell us who you are."}
          </h1>
          <p className="intro-text">
            {mode === "login"
              ? "Your private match room is ready — ranked profiles, detailed biodata and SoulSync Intelligence, all in one calm place."
              : "A few honest answers, and SoulSync starts understanding who might truly matter to you."}
          </p>
        </div>

        <div className="login-proof-strip">
          <div>
            <strong>12</strong>
            <span>compatibility signals</span>
          </div>
          <div>
            <strong>AI</strong>
            <span>SoulSync Intelligence</span>
          </div>
          <div>
            <strong>1:1</strong>
            <span>profile comparison</span>
          </div>
        </div>

        <p className="login-status">{status}</p>

        {error && <p className="form-error" role="alert">{error}</p>}

        <div className="private-access">
          <div className="private-access-heading">
            <span>Private access</span>
            <small>Secure login</small>
          </div>

          <div className="auth-tabs">
            <button
              type="button"
              className={mode === "login" ? "tab-button active" : "tab-button"}
              aria-pressed={mode === "login"}
              onClick={() => setMode("login")}
            >
              Login
            </button>
            <button
              type="button"
              className={mode === "signup" ? "tab-button active" : "tab-button"}
              aria-pressed={mode === "signup"}
              onClick={() => setMode("signup")}
            >
              Signup
            </button>
          </div>

          {mode === "login" ? (
            <form
              className="auth-form"
              onSubmit={(event) => {
                event.preventDefault();
                onLogin(credentials);
              }}
            >
              <TextInput
                label="Email"
                type="email"
                value={credentials.email}
                onChange={(value) =>
                  setCredentials({ ...credentials, email: value })
                }
              />
              <TextInput
                label="Password"
                type="password"
                autoComplete="current-password"
                value={credentials.password}
                onChange={(value) =>
                  setCredentials({ ...credentials, password: value })
                }
              />
              <button className="primary-button" disabled={isLoading}>
                {isLoading
                  ? "Opening your match room..."
                  : "Open my private match room"}
              </button>
              <small className="form-hint">Your details stay private until you choose to share them.</small>
            </form>
          ) : (
            <form
              className="auth-form signup-form"
              onSubmit={(event) => {
                event.preventDefault();
                submitSignup();
              }}
            >
              <OnboardingSteps
                className="ss2-signup-steps"
                steps={signupSteps}
                onComplete={submitSignup}
              />
            </form>
          )}
        </div>
      </section>
    </main>
  );
}

function TextInput({
  label,
  type = "text",
  value,
  onChange,
  placeholder = "",
  autoComplete,
}) {
  const inputId = useId();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPassword = type === "password";
  const inputType = isPassword && passwordVisible ? "text" : type;

  return (
    <div
      className={
        isPassword ? "floating-input has-password-toggle" : "floating-input"
      }
    >
      <input
        id={inputId}
        type={inputType}
        value={value}
        placeholder=" "
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
        required
      />
      <label htmlFor={inputId}>{label}</label>
      {isPassword && (
        <button
          type="button"
          className="password-visibility-toggle"
          aria-label={passwordVisible ? "Hide password" : "Show password"}
          aria-pressed={passwordVisible}
          aria-controls={inputId}
          title={passwordVisible ? "Hide password" : "Show password"}
          onClick={() => setPasswordVisible((visible) => !visible)}
        >
          {passwordVisible ? (
            <EyeOff size={20} aria-hidden="true" />
          ) : (
            <Eye size={20} aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
}

function TextArea({ label, value, onChange }) {
  return (
    <label className="login-field">
      {label}
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows="4"
        required
      />
    </label>
  );
}

function SelectInput({
  label,
  value,
  options,
  onChange,
}) {
  return (
    <div className="login-field">
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required
      >
        <option value="" disabled>
          Select {label}
        </option>

        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}

function TopNav({
  profile,
  pendingRequestCount,
  conversationCount,
  onOpenRequestCenter,
  onGoMatches,
  onDiscover,
  onLiked,
  onConnections,
  onMessages,
  onOpenAdvisor,
  onOpenProfile,
  onDeleteAccount,
  onLogout,
  requests = [],
  conversations = [],
  onOpenFilters,
}) {
  const [showMenu, setShowMenu] = useState(false);
  useScrollLock(showMenu);
  const navProfileRef = useRef(null);
  useEffect(() => {
    if (!showMenu) return undefined;
    const handleClickOutside = (event) => {
      if (!navProfileRef.current?.contains(event.target)) setShowMenu(false);
    };
    const handleKey = (event) => {
      if (event.key === "Escape") setShowMenu(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [showMenu]);
  return (
    <nav className="top-nav" aria-label="Primary">
      <button className="brand-button" onClick={onGoMatches} aria-label="SoulSync AI — home">
        <span className="brand-mark small">SS</span>
        SoulSync AI
      </button>
      <div className="nav-links">
        <button type="button" onClick={onGoMatches}>Home</button>
        <button type="button" onClick={onDiscover}>Discover</button>
        <button type="button" onClick={onLiked}>Liked</button>
        <button type="button" onClick={onConnections} aria-label={pendingRequestCount > 0 ? `Connections, ${pendingRequestCount} waiting` : "Connections"}>
          Connections
          {pendingRequestCount > 0 && (
            <span className="nav-badge">{pendingRequestCount}</span>
          )}
        </button>
        <button type="button" onClick={onMessages} aria-label={`Messages, ${conversationCount} chats`}>
          Messages
          {conversationCount > 0 && <small>{conversationCount}</small>}
        </button>
        <button type="button" onClick={onOpenProfile}>Profile</button>
      </div>
      <div className="mobile-top-actions">
        <button type="button" className="mobile-icon-button" onClick={onOpenFilters} aria-label="Filters">
          <SlidersHorizontal size={20} />
        </button>
        <NotificationCenter requests={requests} conversations={conversations} currentProfileId={profile.id} onOpenRequests={onOpenRequestCenter} apiBase={API_BASE_URL} />
        <ThemeToggle />
      </div>
      <button className="nav-request-button" onClick={onOpenRequestCenter} aria-label={pendingRequestCount > 0 ? `Connection requests, ${pendingRequestCount} waiting` : "Connection requests"}>
        Requests
        {pendingRequestCount > 0 && (
          <span className="nav-badge">{pendingRequestCount}</span>
        )}
        <small>{conversationCount} chats</small>
      </button>
      <div
        className="nav-profile"
        ref={navProfileRef}
        role="button"
        tabIndex={0}
        aria-label="Your profile menu"
        aria-haspopup="menu"
        aria-expanded={showMenu}
        onClick={() => setShowMenu((open) => !open)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setShowMenu((open) => !open);
          }
        }}
      >
        <img src={profile.photo} alt="" />
        <span>{profile.fullName}</span>

        <ChevronDown size={18} className="dropdown-arrow" />

        {showMenu && (
          <div className="profile-dropdown" role="menu" onClick={(e) => e.stopPropagation()}>

            <div className="dropdown-header">
            <img src={profile.photo} alt="" className="dropdown-avatar" />

              <div>
                <h4>{profile.fullName}</h4>
                <p>SoulSync member</p>
              </div>
            </div>

            <button
              className="dropdown-item"
              onClick={() => {
                console.log("My Profile Clicked");
                setShowMenu(false);
                onOpenProfile();
              }}
            >
              <div>
                <User size={18} />
                <span>My Profile</span>
              </div>
              <ChevronRight size={16} />
            </button>

            <button
              className="dropdown-item"
              onClick={() => {
                setShowMenu(false);
                onOpenProfile();
              }}
            >
              <div>
                <Settings size={18} />
                <span>Settings</span>
              </div>
              <ChevronRight size={16} />
            </button>

            <button
              className="dropdown-item"
              onClick={() => {
                setShowMenu(false);
                onGoMatches();
              }}
            >
              <div>
                <Heart size={18} />
                <span>Discover</span>
              </div>
              <ChevronRight size={16} />
            </button>

            <div className="dropdown-divider"></div>

            <button
              className="dropdown-item"
              onClick={() => {
                setShowMenu(false);
                onLogout();
              }}
            >
              <div>
                <LogOut size={18} />
                <span>Logout</span>
              </div>
            </button>

            <button
              className="dropdown-item"
              onClick={onDeleteAccount}
            >
              Delete Account
            </button>

          </div>
        )}

</div>
    </nav>
  );
}


/* ---- Your SoulSync Journey: alignment constellation + next best action.
   Replaces the old Spotlight card (profiles already live in Discover below).
   Everything here is derived from real data: match scores, shared signals,
   requests/conversations, profile fields, liked count, and a local visit
   streak recorded per profile. ---- */
function profileCompleteness(profile) {
  const fields = [
    ["fullName", "your name"], ["age", "your age"], ["city", "your city"],
    ["state", "your state"], ["religion", "your religion"], ["community", "your community"],
    ["education", "your education"], ["profession", "your profession"],
    ["annualIncome", "your income"], ["about", "your About story"],
    ["lifeGoals", "your life goals"], ["partnerExpectations", "your partner expectations"],
    ["interests", "your interests"], ["values", "your values"], ["photo", "a photo"],
  ];
  const filled = ([key]) => {
    const v = profile?.[key];
    return Array.isArray(v) ? v.length > 0 : v != null && String(v).trim() !== "";
  };
  const done = fields.filter(filled);
  const missing = fields.filter((f) => !filled(f)).map(([, label]) => label);
  return { pct: Math.round((done.length / fields.length) * 100), missing };
}

function useVisitStreak(profileId) {
  const [days, setDays] = useState([]);
  useEffect(() => {
    if (profileId == null) return;
    const key = `soulsync-visits:${profileId}`;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const stamp = today.toISOString().slice(0, 10);
    let stored = [];
    try { stored = JSON.parse(window.localStorage.getItem(key) || "[]"); } catch { stored = []; }
    if (!Array.isArray(stored)) stored = [];
    if (!stored.includes(stamp)) {
      stored = [...stored, stamp].slice(-60);
      try { window.localStorage.setItem(key, JSON.stringify(stored)); } catch { /* private mode */ }
    }
    setDays(stored);
  }, [profileId]);
  const set = new Set(days);
  let streak = 0;
  const cursor = new Date(); cursor.setHours(0, 0, 0, 0);
  while (set.has(cursor.toISOString().slice(0, 10))) { streak += 1; cursor.setDate(cursor.getDate() - 1); }
  const monday = new Date(); monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday); d.setDate(monday.getDate() + i);
    return { label: "MTWTFSS"[i], visited: set.has(d.toISOString().slice(0, 10)), isToday: d.toDateString() === new Date().toDateString() };
  });
  return { streak: Math.max(streak, days.length ? 1 : 0), week };
}

function JourneyPanel({ profile, matches, likedCount, pendingIncoming, conversationCount, onOpenProfile, onOpenRequests, onGoLiked, onEditProfile }) {
  const { streak, week } = useVisitStreak(profile.id);
  const completeness = profileCompleteness(profile);
  const top = matches.slice(0, 6);
  const strongCount = matches.filter((m) => (m.overallScore ?? 0) >= 80).length;
  const avgTop = top.length ? Math.round(top.slice(0, 5).reduce((a, m) => a + (m.overallScore || 0), 0) / Math.min(5, top.length)) : 0;
  // Most frequent shared signal across top matches = this week's pattern.
  const signalCounts = {};
  top.forEach((m) => sharedSignals(profile, m.profile).chips.forEach((c) => { signalCounts[c.label] = (signalCounts[c.label] || 0) + 1; }));
  const topSignal = Object.entries(signalCounts).sort((a, b) => b[1] - a[1])[0];
  const weeklyInsight = !top.length
    ? "Your constellation is still forming — as SoulSync understands you better, your strongest alignments will gather here."
    : topSignal
      ? `This week your strongest alignments keep meeting you on ${topSignal[0]} — ${strongCount} ${strongCount === 1 ? "person is" : "people are"} at 80%+ with you.`
      : `${strongCount} ${strongCount === 1 ? "person is" : "people are"} at 80%+ alignment with you this week, averaging ${avgTop}% across your top matches.`;

  const scrollToDeck = () => document.getElementById("matches")?.scrollIntoView({ behavior: "smooth" });
  const nextAction = pendingIncoming > 0
    ? { title: `${pendingIncoming} ${pendingIncoming === 1 ? "person is" : "people are"} waiting on you`, body: "Respond to your pending interest requests — a timely answer keeps a real connection alive.", cta: "Review requests", run: onOpenRequests }
    : completeness.pct < 100
      ? { title: `Your profile is ${completeness.pct}% complete`, body: `Add ${completeness.missing[0]} — fuller profiles get sharper, more honest matches.`, cta: "Complete profile", run: onEditProfile }
      : conversationCount > 0
        ? { title: "Keep a conversation warm", body: `You have ${conversationCount} open ${conversationCount === 1 ? "chat" : "chats"}. One thoughtful message today beats ten swipes.`, cta: "Open chats", run: onOpenRequests }
        : { title: "Your next alignment is in the deck", body: "Swipe through today's strongest matches — right to like & connect, left to pass.", cta: "Open Discover deck", run: scrollToDeck };

  // Constellation geometry: higher score = closer orbit to you at the centre.
  const nodes = top.map((m, i) => {
    const angle = (i / Math.max(top.length, 1)) * Math.PI * 2 - Math.PI / 2 + (i % 2 ? 0.35 : -0.12);
    const radius = 118 - Math.min(38, Math.max(0, ((m.overallScore || 60) - 60)) * 0.95);
    return { m, x: 160 + Math.cos(angle) * radius, y: 118 + Math.sin(angle) * radius * 0.72, r: 15 + Math.max(0, ((m.overallScore || 60) - 70)) * 0.22 };
  });
  const initials = (name) => (name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <article className="ss2-journey ss2-rise" style={{ "--d": "220ms" }} aria-label="Your SoulSync journey">
      <header className="ss2-journey-head">
        <span className="ss2-journey-tag"><Orbit size={13} /> Your SoulSync journey</span>
        <span className="ss2-journey-streak" title="Days you have shown up for your journey">
          <Flame size={14} /> {streak}-day streak
        </span>
      </header>

      <div className="ss2-constellation" role="group" aria-label="Your alignment constellation: you at the centre, your strongest matches orbiting closer the higher the alignment">
        <svg viewBox="0 0 320 236" aria-hidden="true">
          <ellipse cx="160" cy="118" rx="118" ry="85" className="ss2-orbit-ring" />
          <ellipse cx="160" cy="118" rx="84" ry="60" className="ss2-orbit-ring faint" />
          {nodes.map(({ m, x, y }) => (
            <line key={`l-${m.profile.id}`} x1="160" y1="118" x2={x} y2={y} className="ss2-orbit-line"
              style={{ opacity: 0.18 + Math.max(0, ((m.overallScore || 60) - 60)) / 90 }} />
          ))}
        </svg>
        <span className="ss2-constellation-you" title="You">
          {profile.photo ? <img src={profile.photo} alt="" /> : initials(profile.fullName)}
        </span>
        {nodes.map(({ m, x, y, r }, i) => (
          <button key={m.profile.id} type="button" className="ss2-constellation-node"
            style={{ left: `${(x / 320) * 100}%`, top: `${(y / 236) * 100}%`, width: r * 2, height: r * 2, "--pulse-d": `${i * 0.45}s` }}
            onClick={() => onOpenProfile?.(m.profile.id)}
            aria-label={`${m.profile.fullName}, ${m.overallScore}% aligned — open profile`}
            title={`${firstName(m.profile.fullName)} · ${m.overallScore}% aligned`}>
            {m.profile.photo ? <img src={m.profile.photo} alt="" loading="lazy" /> : <span>{initials(m.profile.fullName)}</span>}
            <em>{m.overallScore}%</em>
          </button>
        ))}
        {nodes.length === 0 && <p className="ss2-constellation-empty">Your constellation is forming…</p>}
      </div>
      <p className="ss2-journey-insight"><InsightLabel /> {weeklyInsight}</p>

      <div className="ss2-journey-row">
        <div className="ss2-journey-complete">
          <ScoreRing score={completeness.pct} size={62} />
          <div>
            <strong>Profile {completeness.pct}% complete</strong>
            <span>{completeness.pct >= 100 ? "SoulSync sees the full you." : `Next: add ${completeness.missing[0]}.`}</span>
          </div>
        </div>
        <div className="ss2-journey-week" aria-label="Your activity this week">
          {week.map((d, i) => (
            <span key={i} className={`${d.visited ? "on" : ""} ${d.isToday ? "today" : ""}`} title={d.visited ? "You showed up" : "Not yet"}>{d.label}</span>
          ))}
        </div>
      </div>

      <div className="ss2-journey-next">
        <span className="ss2-journey-next-icon"><Target size={17} /></span>
        <div>
          <strong>{nextAction.title}</strong>
          <p>{nextAction.body}</p>
        </div>
        <button type="button" className="primary-button" onClick={nextAction.run}>{nextAction.cta}</button>
      </div>

      <nav className="ss2-journey-actions" aria-label="Quick actions">
        <button type="button" onClick={scrollToDeck}><Compass size={15} /> Discover deck</button>
        <button type="button" onClick={() => (onGoLiked ? onGoLiked() : scrollToDeck())}>
          <Heart size={15} /> Liked{likedCount > 0 && <em>{likedCount}</em>}
        </button>
        <button type="button" onClick={onOpenRequests}>
          <MessageCircle size={15} /> Requests{pendingIncoming > 0 && <em>{pendingIncoming}</em>}
        </button>
      </nav>
    </article>
  );
}


/* Liked / Passed profiles — separate grand popup (sir: not the same
   screen), opened from the deck's LIKE (right) / PASS (left) side panels,
   top nav, mobile tab bar and Journey quick action. Open/close is a
   MacBook-style genie unfold/fold toward the clicked side panel
   (origin: "left" | "right" | "center" — CSS in soulsync2.css).
   Backdrop blur, close X, Escape, outside click, scroll lock;
   phone = bottom sheet (CSS). */
function SwipeListModal({ kind = "liked", origin = "center", profile, matches, allProfiles = [], requests = [], conversations = [], onClose, onOpenProfile, onReport, onSendInterest, onWithdraw, onOpenConversation }) {
  useScrollLock(true); // background locked; only this popup scrolls
  const isPassedList = kind === "passed";
  const { likedIds } = useLiked(profile.id);
  const { passedIds } = usePassed(profile.id);
  const listIds = isPassedList ? passedIds : likedIds;
  const blockedIds = getBlockedIds();
  const visibleIds = listIds.filter((id) => !blockedIds.some((b) => Number(b) === Number(id)));
  // DEFER-MOUNT (deep lag fix): grid content is NOT mounted at all
  // during the genie travel — previously it mounted visibility:hidden,
  // so React rendered every MatchCard and browsers decoded every photo
  // on the animation frames. Shell + header only first frame; grid
  // mounts once after settle. On close it stays mounted but
  // content-visibility:hidden (CSS) so close frames paint shell only
  // without an unmount storm. Count is cheap (ids only).

  // Genie fold on close: play the closing animation, then unmount.
  // Perf (portfolio resume genie recipe): while travelling, only the
  // lightweight shell renders — the card grid stays hidden until the
  // popup settles, and hides again the moment closing starts. That
  // keeps image decode/paint off the animation frames entirely.
  const [closing, setClosing] = useState(false);
  const [settled, setSettled] = useState(false);
  const [mounted, setMounted] = useState(false);
  const closeTimerRef = useRef(null);
  const settleTimerRef = useRef(null);
  const mountTimerRef = useRef(null);
  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) { setMounted(true); setSettled(true); return undefined; }
    const mountTimer = window.setTimeout(() => setMounted(true), 470);
    mountTimerRef.current = mountTimer;
    settleTimerRef.current = window.setTimeout(() => setSettled(true), 575);
    return () => { window.clearTimeout(mountTimer); window.clearTimeout(settleTimerRef.current); };
  }, []);
  const requestClose = () => {
    if (closing) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) { onClose(); return; }
    window.clearTimeout(settleTimerRef.current);
    window.clearTimeout(mountTimerRef.current); // no grid mount mid-fold
    setSettled(false);
    setClosing(true);
    closeTimerRef.current = window.setTimeout(onClose, 450);
  };
  useEffect(() => () => window.clearTimeout(closeTimerRef.current), []);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && requestClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const listMatches = mounted ? visibleIds.map((id) =>
    matches.find((m) => Number(m.profile.id) === Number(id))
    || (() => { const p = allProfiles.find((x) => Number(x.id) === Number(id)); return p ? { profile: p, overallScore: 0, topReasons: [] } : null; })(),
  ).filter(Boolean) : [];
  const copy = isPassedList
    ? {
        eyebrow: "Passed profiles",
        title: "Everyone you passed, in one place.",
        count: `${visibleIds.length} ${visibleIds.length === 1 ? "person" : "people"} you passed`,
        label: "Passed profiles",
        closeLabel: "Close passed profiles",
        emptyTitle: "No one passed yet",
        emptyMessage: "Swipe left on someone and they will wait for you here, in case you change your mind.",
      }
    : {
        eyebrow: "Liked profiles",
        title: "Everyone you liked, in one place.",
        count: `${visibleIds.length} ${visibleIds.length === 1 ? "person" : "people"} you liked`,
        label: "Liked profiles",
        closeLabel: "Close liked profiles",
        emptyTitle: "No one liked yet",
        emptyMessage: "Swipe right on someone you like, or tap the heart, and they will wait for you here.",
      };

  return createPortal(
    <div className={`grand-backdrop ss2-liked-backdrop ss2-genie-backdrop${closing ? " is-closing" : ""}`}
      onMouseDown={(e) => e.target === e.currentTarget && requestClose()}>
      <section className={`ss2-liked-modal ss2-genie ss2-genie--${origin}${closing ? " is-closing" : ""}${settled ? " is-settled" : ""}`}
        role="dialog" aria-modal="true" aria-label={copy.label}>
        <header className="ss2-liked-header">
          <div>
            <p className="eyebrow">{copy.eyebrow}</p>
            <h3>{copy.title}</h3>
            <p className="ss2-liked-count">{copy.count}</p>
          </div>
          <button type="button" className="ss2-liked-close" onClick={requestClose} aria-label={copy.closeLabel} autoFocus>
            <X size={20} />
          </button>
        </header>
        {!mounted ? (
          <div className="ss2-modal-shell" aria-hidden="true" />
        ) : listMatches.length === 0 ? (
          <EmptyState title={copy.emptyTitle} message={copy.emptyMessage} />
        ) : (
          <div className="match-grid ss2-liked-grid">
            {listMatches.map((match) => (
              <MatchCard
                match={match}
                me={profile}
                key={match.profile.id}
                onOpenProfile={onOpenProfile}
                onReport={onReport}
                request={requestBetween(requests, profile.id, match.profile.id)}
                conversation={conversationBetween(conversations, profile.id, match.profile.id)}
                onPass={() => (isPassedList
                  ? removePassed(match.profile.id, profile.id) // bring them back to the deck
                  : addPassed(match.profile.id, profile.id))} // move Liked -> Passed
                onSendInterest={() => { addLiked(match.profile.id, profile.id); onSendInterest?.(match.profile.id); }}
                onWithdraw={onWithdraw}
                onOpenConversation={onOpenConversation}
              />
            ))}
          </div>
        )}
      </section>
    </div>,
    document.body,
  );
}

function Dashboard({ profile, matches, allProfiles = [], requests = [], conversations = [], onOpenRequests, status, onOpenProfile, onReport, onLogout, view = "matches", onSendInterest, onWithdraw, onOpenConversation, onGoLiked, onGoPassed, onEditProfile }) {
  const [filteredIds, setFilteredIds] = useState(null);
  // Passed persists per user (soulsync-passed:<id>), exactly like Liked —
  // left-swiped profiles stay out of the deck and collect in the Passed
  // popup (deck PASS panel). Restart deck clears the Passed list.
  const { passedIds } = usePassed(profile.id);
  const [swipedRightIds, setSwipedRightIds] = useState([]); // deck-session only; Liked list itself persists
  const [deckHistory, setDeckHistory] = useState([]);
  const [discoverMode, setDiscoverMode] = useState("deck");
  const { likedIds } = useLiked(profile.id);
  const blockedIds = getBlockedIds();
  const sourceProfiles = matches.map((m) => m.profile);
  // Liked is a popup (LikedModal), not a same-screen view — Discover only here.
  const baseMatches = matches.filter((m) => !blockedIds.some((id) => Number(id) === Number(m.profile.id))
    && (!filteredIds || filteredIds.some((id) => Number(id) === Number(m.profile.id))));
  const displayMatches = baseMatches.filter((m) => !passedIds.some((id) => Number(id) === Number(m.profile.id)));
  const deckMatches = displayMatches.filter((m) => !swipedRightIds.some((id) => Number(id) === Number(m.profile.id)));
  const passProfile = (id) => { // left swipe = pass -> Passed list, not liked
    const wasLiked = isLiked(id, profile.id);
    addPassed(id, profile.id); // also removes from Liked (mutually exclusive)
    setDeckHistory((h) => [...h, { id, action: "pass", wasLiked }]);
  };
  const likeProfile = (id, { sendInterest = true } = {}) => { // right swipe = like + connect
    addLiked(id, profile.id); // also removes from Passed (mutually exclusive)
    if (sendInterest) onSendInterest?.(id);
    setSwipedRightIds((ids) => (ids.some((x) => Number(x) === Number(id)) ? ids : [...ids, id]));
    setDeckHistory((h) => [...h, { id, action: "like" }]);
  };
  const undoDeck = () => { const last = deckHistory[deckHistory.length - 1]; if (!last) return;
    setDeckHistory((h) => h.slice(0, -1));
    if (last.action === "pass") { removePassed(last.id, profile.id); if (last.wasLiked) addLiked(last.id, profile.id); }
    else { setSwipedRightIds((ids) => ids.filter((id) => Number(id) !== Number(last.id))); removeLiked(last.id, profile.id); } };
  const restartDeck = () => { clearPassed(profile.id); setSwipedRightIds([]); setDeckHistory([]); }; // Liked list is kept; Passed clears so they return
  const bestScore = matches[0]?.overallScore ?? 0;
  const bestMatch = displayMatches[0] || matches[0] || null;
  const worthExploring =
    displayMatches.filter((match) => (match.overallScore ?? 0) >= 75).length ||
    displayMatches.length;
  const greeting = greetingFor(new Date(), profile.fullName);
  const thoughtText = bestMatch
    ? `${firstName(bestMatch.profile.fullName)} is at ${bestMatch.overallScore}% alignment with you today. ${matchInsight(profile, bestMatch.profile, bestMatch)}`
    : "Your person is not a profile to scroll past. When SoulSync finds someone who truly fits your world, they will appear here first.";
  const tickerItems = [...new Set(displayMatches.flatMap((m) => [
    ...sharedSignals(profile, m.profile).chips.map((c) => c.label),
    ...(m.topReasons || []),
  ]))].slice(0, 10);
  const ticker = tickerItems.length ? tickerItems : ["Emotional honesty", "Family first", "Growth together", "Shared values", "Real conversation"];
  // Deck side stacks: ONLY profiles the user actually passed / liked
  // (newest first). Both panels start empty — nobody is pre-filled;
  // upcoming members stay behind the deck card, one behind one.
  const resolveSwiped = (ids) => ids.map((id) =>
    matches.find((m) => Number(m.profile.id) === Number(id))
    || (() => { const found = allProfiles.find((x) => Number(x.id) === Number(id)); return found ? { profile: found, overallScore: 0 } : null; })(),
  ).filter(Boolean).filter((m) => !blockedIds.some((id) => Number(id) === Number(m.profile.id)));
  const likedProfiles = resolveSwiped(likedIds);
  const passedProfiles = resolveSwiped(passedIds);

  return (
    <>
      <section className="dashboard-hero ss2-alive-hero" id="today" aria-label="Your SoulSync today">
        <div className="ss2-alive-glow" aria-hidden="true" />
        <div className="ss2-alive-network" aria-hidden="true"><IntelligenceNetwork /></div>
        <div className="ss2-alive-grid">
          <div className="ss2-alive-copy">
            <p className="eyebrow ss2-rise" style={{ "--d": "0ms" }}><span className="ss2-live-dot" /> Your SoulSync today</p>
            <h1 className="ss2-rise" style={{ "--d": "90ms" }}>{greeting}.</h1>
            <p className="intro-text ss2-rise" style={{ "--d": "180ms" }}>
              <strong>{worthExploring} connection{worthExploring === 1 ? "" : "s"} worth exploring</strong> — ranked by who you are, not just your biodata.
            </p>
            <div className="hero-stats ss2-alive-stats ss2-rise" style={{ "--d": "270ms" }}>
              <div className="metric ss2-alive-stat"><span className="ss2-stat-icon rose"><Heart size={18} /></span><strong><CountUp value={worthExploring} /></strong><span>connections worth exploring</span></div>
              <div className="metric ss2-alive-stat"><span className="ss2-stat-icon violet"><Sparkles size={18} /></span><strong><CountUp value={bestScore} suffix="%" /></strong><span>strongest alignment today</span></div>
              <div className="metric ss2-alive-stat"><span className="ss2-stat-icon peach"><MessageCircle size={18} /></span><strong><CountUp value={6} /></strong><span>pre-marriage questions in each report</span></div>
            </div>
            <div className="ss2-rise" style={{ "--d": "360ms" }}><ThoughtCard text={thoughtText} /></div>
          </div>

          <JourneyPanel profile={profile} matches={matches} likedCount={likedIds.length}
            pendingIncoming={requests.filter((r) => r.status === "PENDING" && Number(r.receiverProfile?.id) === Number(profile.id)).length}
            conversationCount={conversations.length}
            onOpenProfile={onOpenProfile} onOpenRequests={onOpenRequests}
            onGoLiked={() => onGoLiked?.("center")} onEditProfile={onEditProfile} />
        </div>
        <div className="ss2-ticker" aria-hidden="true">
          <div className="ss2-ticker-track">
            {[...ticker, ...ticker].map((item, i) => <span key={i}><Heart size={11} /> {item}</span>)}
          </div>
        </div>
      </section>

      <section className="feat-dashboard-tools" id="dashboard-tools">
        <AdvancedFilters key={sourceProfiles.length} profiles={sourceProfiles} onFiltered={(list) => setFilteredIds(list.map((x) => x.id))} />
      </section>
      <section className="match-section" id="matches">
        <div className="section-heading ss2-discover-heading">
          <div>
            <p className="eyebrow">Discover</p>
            <h3>
              {"People who might actually get you."}
            </h3>
            {discoverMode === "deck" && <p className="ss2-deck-guide">Hold and drag the card — right to like & connect, left to pass.<span className="ss2-deck-guide-keys"> Or use ← → keys.</span></p>}
          </div>
          {(
            <div className="ss2-mode-toggle" role="tablist" aria-label="Discover view">
              <button type="button" role="tab" aria-selected={discoverMode === "deck"} className={discoverMode === "deck" ? "on" : ""} onClick={() => setDiscoverMode("deck")}><Layers size={15} /> Deck</button>
              <button type="button" role="tab" aria-selected={discoverMode === "grid"} className={discoverMode === "grid" ? "on" : ""} onClick={() => setDiscoverMode("grid")}><LayoutGrid size={15} /> Grid</button>
            </div>
          )}
        </div>
        {status && status.toLowerCase().includes("getting your world ready") && displayMatches.length === 0 ? (
          <>
            <p className="ss2-loading-note" role="status">SoulSync is understanding who fits your world…</p>
            <SkeletonCards count={6} />
          </>
        ) : displayMatches.length === 0 ? <EmptyState title="No one new to discover yet" message="SoulSync is still looking. Try widening your filters — your person may be one adjustment away." /> : null}
        {discoverMode === "deck" ? (
          <SwipeDeck matches={deckMatches} total={baseMatches.length} me={profile} requests={requests} conversations={conversations}
            likedCount={likedIds.length} passedCount={passedIds.length}
            likedProfiles={likedProfiles} passedProfiles={passedProfiles} filtersActive={!!filteredIds}
            onGoLiked={() => onGoLiked?.("right")} onGoPassed={() => onGoPassed?.("left")}
            onOpenProfile={onOpenProfile} onReport={onReport} onPass={passProfile} onLike={likeProfile} onWithdraw={onWithdraw}
            onOpenConversation={onOpenConversation} canUndo={deckHistory.length > 0} onUndo={undoDeck} onRestart={restartDeck} />
        ) : (
          <>
            {passedIds.length > 0 && displayMatches.length === 0 && (
              <button type="button" className="secondary-button pass-reset" onClick={restartDeck}>Show passed profiles again</button>
            )}
            <div className="match-grid">
              {displayMatches.map((match) => (
                <MatchCard
                  match={match}
                  me={profile}
                  key={match.profile.id}
                  onOpenProfile={onOpenProfile}
                  onReport={onReport}
                  request={requestBetween(requests, profile.id, match.profile.id)}
                  conversation={conversationBetween(conversations, profile.id, match.profile.id)}
                  onPass={() => passProfile(match.profile.id)}
                  onSendInterest={() => onSendInterest?.(match.profile.id)}
                  onWithdraw={onWithdraw}
                  onOpenConversation={onOpenConversation}
                />
              ))}
            </div>
          </>
        )}
      </section>
      <section className="feat-dashboard-tools">
        <WhoViewedMe profileId={profile.id} apiBase={API_BASE_URL} profiles={allProfiles} onOpenProfile={onOpenProfile} />
        <PrivacyControls profile={profile} apiBase={API_BASE_URL} />
        <BiodataGenerator profile={profile} />
      </section>
      <SiteFooter />
    </>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <strong>SoulSync AI</strong>
      <span>Meet with clarity, before families meet.</span>
      <span>Privacy · Safety · Contact</span>
      <span>© {new Date().getFullYear()} SoulSync AI</span>
    </footer>
  );
}

function SwipeDeck({ matches, total, me, requests, conversations, likedCount = 0, passedCount = 0, likedProfiles = [], passedProfiles = [], filtersActive = false, onGoLiked, onGoPassed, onOpenProfile, onReport, onPass, onLike, onWithdraw, onOpenConversation, canUndo, onUndo, onRestart }) {
  // Drag lives in refs + direct DOM transform: React state here meant stale
  // dx on pointer-up and a re-render per mousemove, so real mouse drags
  // felt stuck / never crossed the threshold.
  const [flying, setFlying] = useState(0);
  const flyingRef = useRef(0);
  const dragRef = useRef(null); // { pointerId, startX, startY, x, y, samples:[{t,x}] }
  const cleanupRef = useRef(null);
  const cardRef = useRef(null);
  const suppressClickRef = useRef(0);
  const likeStampRef = useRef(null);
  const passStampRef = useRef(null);
  const top = matches[0] || null;
  const next = matches[1] || null;
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const paintDrag = (x, y) => {
    const card = cardRef.current;
    if (card) {
      const rot = Math.max(-14, Math.min(14, x / 14));
      card.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg)`;
    }
    if (likeStampRef.current) likeStampRef.current.style.opacity = String(Math.max(0, Math.min(1, x / 80)));
    if (passStampRef.current) passStampRef.current.style.opacity = String(Math.max(0, Math.min(1, -x / 80)));
  };
  const resetCard = (animate) => {
    const card = cardRef.current;
    if (card) {
      card.classList.remove("dragging");
      card.style.transition = animate ? "transform .38s cubic-bezier(.2,.9,.25,1.15)" : "none";
      card.style.transform = "";
    }
    if (likeStampRef.current) likeStampRef.current.style.opacity = "0";
    if (passStampRef.current) passStampRef.current.style.opacity = "0";
  };
  useEffect(() => () => { cleanupRef.current?.(); }, []);

  const fly = (dir) => {
    if (!top || flyingRef.current) return;
    const id = top.profile.id;
    const request = requestBetween(requests, me.id, id);
    const conversation = conversationBetween(conversations, me.id, id);
    const commit = () => {
      if (dir > 0) { onLike(id, { sendInterest: !conversation && request?.status !== "PENDING" }); if (conversation) onOpenConversation?.(conversation); }
      else onPass(id);
    };
    if (reduced) { resetCard(false); commit(); return; }
    flyingRef.current = dir; setFlying(dir);
    const card = cardRef.current;
    const y = (dragRef.current?.y || 0) - 30;
    if (card) {
      card.classList.remove("dragging");
      card.style.transition = "transform .32s ease-in";
      card.style.transform = `translate(${dir * (window.innerWidth * 0.7 + 240)}px, ${y}px) rotate(${dir * 16}deg)`;
    }
    window.setTimeout(() => {
      flyingRef.current = 0; setFlying(0);
      resetCard(false); // same DOM node becomes the next top card
      commit();
    }, 320);
  };
  const flyRef = useRef(fly); flyRef.current = fly;
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (document.querySelector(".modal-backdrop, [role='dialog']")) return;
      const el = document.getElementById("matches");
      if (el) { const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > window.innerHeight) return; }
      e.preventDefault(); flyRef.current(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!top) {
    return (
      <div className="ss2-deck-end">
        <span className="ss2-deck-end-icon"><Sparkles size={30} /></span>
        <h4>{total === 0 ? "Your next meaningful connection hasn't appeared yet." : "You've seen everyone for now."}</h4>
        <p>{total === 0 ? "Try widening your filters — your person may be one adjustment away." : "SoulSync will keep looking. Meanwhile, revisit the deck or explore your liked profiles."}</p>
        <div className="ss2-deck-end-actions">
          {canUndo && <button type="button" className="secondary-button" onClick={onUndo}><RotateCcw size={15} /> Undo last</button>}
          {total > 0 && <button type="button" className="primary-button" onClick={onRestart}>Restart deck</button>}
          {passedCount > 0 && <button type="button" className="secondary-button" onClick={() => onGoPassed?.()}><X size={15} /> View passed ({passedCount})</button>}
          {likedCount > 0 && <button type="button" className="secondary-button" onClick={() => onGoLiked?.()}><Heart size={15} /> View liked ({likedCount})</button>}
        </div>
      </div>
    );
  }
  const profile = top.profile;
  const shared = sharedSignals(me, profile);
  const request = requestBetween(requests, me.id, profile.id);
  const conversation = conversationBetween(conversations, me.id, profile.id);
  // ONE press + drag swipes — no double-tap/click first. Pointer events are
  // primary; a plain mousedown fallback (same handler, dragRef-guarded so it
  // can never double-start) covers any browser/overlay that eats the first
  // pointerdown on laptop.
  const onPointerDown = (e) => {
    if (flyingRef.current || dragRef.current) return;
    if (e.isPrimary === false) return;
    if ((e.pointerType === "mouse" || e.type === "mousedown") && e.button !== 0) return;
    // Interactive elements inside the card keep their own clicks.
    if (e.target.closest?.("button, a, input, select, textarea, [role='button']")) return;
    e.preventDefault(); // no native image drag / text selection
    const card = e.currentTarget;
    dragRef.current = { pointerId: e.pointerId ?? "mouse", startX: e.clientX, startY: e.clientY, x: 0, y: 0, samples: [{ t: Date.now(), x: e.clientX }] };
    card.classList.add("dragging");
    card.style.transition = "none";
    try { card.setPointerCapture?.(e.pointerId); } catch { /* window listeners below still track */ }

    const onMove = (ev) => {
      const d = dragRef.current;
      if (!d || (ev.pointerId ?? "mouse") !== d.pointerId) return;
      ev.preventDefault();
      d.x = ev.clientX - d.startX;
      d.y = (ev.clientY - d.startY) * 0.35;
      const now = Date.now();
      d.samples.push({ t: now, x: ev.clientX });
      while (d.samples.length > 2 && now - d.samples[0].t > 120) d.samples.shift();
      paintDrag(d.x, d.y);
    };
    const onUp = (ev) => {
      const d = dragRef.current;
      if (!d || (ev.pointerId ?? "mouse") !== d.pointerId) return;
      cleanupRef.current?.(); cleanupRef.current = null;
      dragRef.current = null;
      const dx = d.x;
      // A real drag must never fall through as a click/double-click after.
      if (Math.abs(dx) > 6) suppressClickRef.current = Date.now();
      const first = d.samples[0]; const last = d.samples[d.samples.length - 1];
      const velocity = last && first && last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0;
      if (dx > 56 || (dx > 18 && velocity > 0.35)) fly(1);
      else if (dx < -56 || (dx < -18 && velocity < -0.35)) fly(-1);
      else resetCard(true);
    };
    // Window-level tracking: drag keeps working even if the pointer
    // leaves the card or pointer capture is unavailable/refused.
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("mousemove", onMove, { passive: false });
    window.addEventListener("mouseup", onUp);
    cleanupRef.current = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  };

  const renderCard = (match, isTop) => {
    const p = match.profile; const sh = sharedSignals(me, p);
    return (
      <article className={isTop ? "ss2-deck-card top" : "ss2-deck-card peek"} aria-hidden={!isTop}
        ref={isTop ? cardRef : undefined}
        {...(isTop ? {
          onPointerDown,
          onMouseDown: onPointerDown,
          onDragStart: (e) => e.preventDefault(),
          onClickCapture: (e) => { if (Date.now() - suppressClickRef.current < 400) { e.preventDefault(); e.stopPropagation(); } },
          onDoubleClick: (e) => e.preventDefault(),
          title: "Drag left to pass, right to like & connect",
        } : {})}>
        <div className="ss2-deck-photo">
          <img src={p.photo} alt={`${p.fullName} profile`} draggable="false" />
          <span className="ss2-deck-shade" aria-hidden="true" />
          <span className="score-chip">{match.overallScore}% compatible</span>
          {isTop && <><span className="ss2-stamp like" ref={likeStampRef} style={{ opacity: 0 }}>LIKE</span><span className="ss2-stamp pass" ref={passStampRef} style={{ opacity: 0 }}>PASS</span></>}
          <span className="ss2-deck-name">{p.fullName}, {p.age}<small>{p.profession} · {p.city}</small></span>
        </div>
        <div className="ss2-deck-body">
          {sh.chips.length > 0 && <div className="ss2-card-chips">{sh.chips.slice(0, 4).map((chip) => <span key={chip.label} className={chip.kind === "values" ? "ss2-card-chip ss2-card-chip--values" : "ss2-card-chip"}>{chip.label}</span>)}</div>}
          <div className="ss2-card-insight"><InsightLabel /><p>{matchInsight(me, p, match)}</p></div>
          {p.about && <p className="ss2-deck-about">{p.about}</p>}
        </div>
      </article>
    );
  };

  const seen = Math.max(0, total - matches.length);
  const progress = total ? Math.round(((seen + 1) / total) * 100) : 0;

  // Side stack (visual only — clicking the panel opens the big genie
  // popup): profiles the user passed/liked pile up here, newest in
  // front. Empty list = clean empty panel, nothing pre-filled.
  const renderSideStack = (list, side) => {
    if (!list.length) return null;
    const visible = list.slice(0, 5);
    const fan = side === "left" ? -1 : 1;
    return (
      <div className={`ss2-deck-stack ss2-deck-stack--${side}`} aria-hidden="true">
        {visible.map((m, i) => (
          <span key={m.profile.id} className="ss2-deck-stack-card"
            style={{
              zIndex: visible.length - i,
              transform: `translate(-50%, -50%) translate(${fan * i * 16}px, ${i * 14}px) rotate(${fan * (2 + i * 4)}deg) scale(${1 - i * 0.045})`,
            }}>
            <span className={`ss2-deck-stack-inner${i === 0 ? " is-newest" : ""}`}>
              <img src={m.profile.photo} alt="" loading="lazy" decoding="async" draggable="false" />
              <em>{m.profile.fullName}{m.overallScore ? ` · ${m.overallScore}%` : ""}</em>
            </span>
          </span>
        ))}
        {list.length > visible.length && (
          <span className="ss2-deck-stack-more">+{list.length - visible.length}</span>
        )}
      </div>
    );
  };

  return (
    <div className="ss2-deck-stage">
      <div className="ss2-deck-ambient" aria-hidden="true"><IntelligenceNetwork /></div>
      <aside className={`ss2-deck-visual ss2-deck-visual--left ss2-deck-visual--clickable${passedProfiles.length ? "" : " is-empty"}`}
        aria-label="Passed profiles"
        onClick={() => onGoPassed?.()} title="See everyone you passed">
        <span className="ss2-deck-visual-glow" aria-hidden="true" />
        <button type="button" className="ss2-deck-hint ss2-deck-hint--pass"
          onClick={(e) => { e.stopPropagation(); onGoPassed?.(); }}
          aria-label="Open passed profiles">
          <X size={18} /> PASS <b>←</b>
        </button>
        <span className="ss2-deck-float ss2-deck-float--a" aria-hidden="true" />
        <span className="ss2-deck-float ss2-deck-float--b" aria-hidden="true" />
        {renderSideStack(passedProfiles, "left")}
        <button type="button" className="ss2-deck-passed-chip"
          onClick={(e) => { e.stopPropagation(); onGoPassed?.(); }}
          aria-label="Open passed profiles">
          <X size={16} /> {passedCount}
        </button>
        <span className="ss2-deck-progress" aria-hidden="true"><i><b style={{ width: `${progress}%` }} /></i><em>{seen + 1} / {total}</em></span>
      </aside>

      <div className="ss2-deck-wrap">
      <p className="ss2-deck-count" aria-live="polite">{matches.length} of {total} to discover</p>
      <div className="ss2-deck" aria-busy={!!flying}>
        {next && renderCard(next, false)}
        {renderCard(top, true)}
      </div>
      <div className="ss2-deck-actions" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" className="ss2-deck-btn pass" onClick={() => fly(-1)} aria-label={`Pass on ${profile.fullName}`}><X size={26} /><span>Pass</span></button>
        <span className="ss2-deck-save"><LikeButton profileId={profile.id} ownerId={me.id} label={false} /><span>Like</span></span>
        <button type="button" className="ss2-deck-btn small" onClick={() => onOpenProfile(profile.id)} aria-label={`Explore ${profile.fullName}`}><Compass size={20} /><span>Explore</span></button>
        <button type="button" className="ss2-deck-btn small" onClick={() => onReport(profile.id)} aria-label={`Ask AI about ${profile.fullName}`}><Sparkles size={20} /><span>AI</span></button>
        {conversation ? (
          <button type="button" className="ss2-deck-btn connect" onClick={() => onOpenConversation?.(conversation)} aria-label={`Chat with ${profile.fullName}`}><MessageCircle size={26} /><span>Chat</span></button>
        ) : request?.status === "PENDING" && Number(request.senderProfile?.id) === Number(me.id) ? (
          <button type="button" className="ss2-deck-btn connect sent" onClick={() => onWithdraw?.(request)} aria-label={`Unsend interest to ${profile.fullName}`}><Check size={26} /><span>Unsend</span></button>
        ) : request?.status === "PENDING" ? (
          <button type="button" className="ss2-deck-btn connect sent" onClick={() => fly(1)} aria-label="Interest sent, next profile"><Check size={26} /><span>Sent</span></button>
        ) : (
          <button type="button" className="ss2-deck-btn connect" onClick={() => fly(1)} aria-label={`Connect with ${profile.fullName}`}><Heart size={26} /><span>Connect</span></button>
        )}
      </div>
      {canUndo && <button type="button" className="ss2-deck-undo" onClick={onUndo}><RotateCcw size={14} /> Undo last swipe</button>}
      </div>

      <aside className={`ss2-deck-visual ss2-deck-visual--right ss2-deck-visual--clickable${likedProfiles.length ? "" : " is-empty"}`}
        aria-label="Liked profiles"
        onClick={() => onGoLiked?.()} title="See everyone you liked">
        <span className="ss2-deck-visual-glow" aria-hidden="true" />
        <button type="button" className="ss2-deck-hint ss2-deck-hint--like"
          onClick={(e) => { e.stopPropagation(); onGoLiked?.(); }}
          aria-label="Open liked profiles">
          <b>→</b> LIKE <Heart size={18} />
        </button>
        <span className="ss2-deck-float ss2-deck-float--a" aria-hidden="true" />
        <span className="ss2-deck-float ss2-deck-float--b" aria-hidden="true" />
        {renderSideStack(likedProfiles, "right")}
        <button type="button" className="ss2-deck-liked-chip" onClick={(e) => { e.stopPropagation(); onGoLiked?.(); }} aria-label="Open liked profiles">
          <Heart size={16} /> {likedCount}
        </button>
        <span className="ss2-deck-progress" aria-hidden="true"><i><b style={{ width: `${progress}%` }} /></i><em>{matches.length} left</em></span>
      </aside>
    </div>
  );
}

function MatchCard({ match, me, onOpenProfile, onReport, request, conversation, onPass, onSendInterest, onWithdraw, onOpenConversation }) {
  const profile = match.profile;
  const shared = sharedSignals(me, profile);

  return (
    <article className="match-card">
      <button
        className="image-button match-image-wrap"
        onClick={() => onOpenProfile(profile.id)}
      >
        <img src={profile.photo} alt={`${profile.fullName} profile`} loading="lazy" decoding="async" />
        <span className="score-chip">{match.overallScore}% compatible</span>
        <span className="match-overlay">
          <span className="match-overlay-name">{profile.fullName}, {profile.age}</span>
          <span className="match-overlay-meta">{profile.profession} · {profile.city}</span>
          {match.topReasons?.[0] && <span className="match-overlay-reason">{match.topReasons[0]}</span>}
        </span>
      </button>
      <div className="app-actions" aria-label={`Actions for ${profile.fullName}`}>
        <button type="button" className="app-action pass" onClick={onPass} aria-label={`Pass on ${profile.fullName}`}><X size={24} /></button>
        <LikeButton profileId={profile.id} ownerId={me.id} label={false} />
        {conversation ? (
          <button type="button" className="app-action chat" onClick={() => onOpenConversation?.(conversation)} aria-label={`Chat with ${profile.fullName}`}><MessageCircle size={24} /></button>
        ) : request?.status === "PENDING" && Number(request.senderProfile?.id) === Number(me.id) ? (
          <button type="button" className="app-action interest sent" onClick={() => onWithdraw?.(request)} aria-label={`Unsend interest to ${profile.fullName}`} title="Unsend interest"><Check size={24} /></button>
        ) : request?.status === "PENDING" ? (
          <button type="button" className="app-action interest sent" disabled aria-label="Interest sent"><Check size={24} /></button>
        ) : (
          <button type="button" className="app-action interest" onClick={onSendInterest} aria-label={`Send interest to ${profile.fullName}`}><Heart size={24} /></button>
        )}
        <button type="button" className="app-action ai" onClick={() => onReport(profile.id)} aria-label={`Ask AI about ${profile.fullName}`}><Sparkles size={22} /></button>
      </div>
      <div className="match-card-body">
        <div className="match-title-row">
          <div>
            <h3>{profile.fullName}</h3>
            <p>
              {profile.age} · {profile.profession} · {profile.city}
            </p>
          </div>
        </div>
        {shared.chips.length > 0 && (
          <div className="ss2-card-chips" aria-label={`Shared with ${profile.fullName}`}>
            {shared.chips.map((chip) => (
              <span
                key={chip.label}
                className={chip.kind === "values" ? "ss2-card-chip ss2-card-chip--values" : "ss2-card-chip"}
              >
                {chip.label}
              </span>
            ))}
          </div>
        )}
        <div className="ss2-card-insight">
          <InsightLabel />
          <p>{matchInsight(me, profile, match)}</p>
        </div>
        <p>{profile.about}</p>
        <ul className="reason-list">
          {match.topReasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        <div className="card-actions">
          {conversation ? (
            <button type="button" className="primary-button small mobile-interest-btn" onClick={() => onOpenConversation?.(conversation)} aria-label={`Chat with ${profile.fullName}`}>
              Chat now
            </button>
          ) : request?.status === "PENDING" && Number(request.senderProfile?.id) === Number(me.id) ? (
            <button type="button" className="secondary-button small mobile-interest-btn" onClick={() => onWithdraw?.(request)} aria-label={`Unsend interest to ${profile.fullName}`}>
              Interest sent ✓ · Unsend
            </button>
          ) : request?.status === "PENDING" ? (
            <button type="button" className="primary-button small mobile-interest-btn" disabled>
              Interest sent ✓
            </button>
          ) : (
            <button type="button" className="primary-button small mobile-interest-btn" onClick={onSendInterest} aria-label={`Connect with ${profile.fullName}`}>
              Connect
            </button>
          )}
          <button
            type="button"
            className="secondary-button"
            onClick={() => onOpenProfile(profile.id)}
            aria-label={`Explore ${profile.fullName}'s profile`}
          >
            Explore
          </button>
          <button
            type="button"
            className="primary-button small"
            onClick={() => onReport(profile.id)}
            aria-label={`See compatibility intelligence for ${profile.fullName}`}
          >
            Compatibility
          </button>
          <button
            type="button"
            className="secondary-button ss2-card-pass"
            onClick={onPass}
            aria-label={`Pass on ${profile.fullName}`}
          >
            Pass
          </button>
          <LikeButton profileId={profile.id} ownerId={me.id} />
        </div>
      </div>
    </article>
  );
}

function ProfileDetail({
  loggedInProfile,
  profile,
  request,
  conversation,
  report,
  matchScore,
  isAssistantOpen,
  isReportLoading,
  aiMessages,
  onBack,
  onToggleAssistant,
  onReport,
  onSendAiMessage,
  onSendInterest,
  onWithdraw,
  onUnfollow,
  onOpenConversation,
}) {
  return (
    <div className="ss2-detail-page">
      <div className="ss2-detail-ambient" aria-hidden="true">
        <img className="ss2-detail-ambient-photo" src={profile.photo} alt="" />
        <div className="ss2-detail-glow" />
        <div className="ss2-detail-network">
          <IntelligenceNetwork />
        </div>
        <div className="ss2-detail-grain" />
      </div>
      <section className="detail-hero">
        <button className="text-button" onClick={onBack}>
          Back to my matches
        </button>
        <div className="detail-layout">
          <div className="detail-photo-frame">
            <img
              className="detail-photo"
              src={profile.photo}
              alt={`${profile.fullName} profile`}
            />
            <div className="detail-photo-caption">
              <span>
                {profile.city}, {profile.state}
              </span>
              <strong>{profile.profession}</strong>
            </div>
          </div>
          <div className="detail-copy">
            <p className="eyebrow">Identity</p>
            <h1>{profile.fullName}</h1>
            <p className="intro-text">{profile.about}</p>
            <div className="ss2-card-insight">
              <InsightLabel />
              <p>{matchInsight(loggedInProfile, profile, { topReasons: [] })}</p>
            </div>
            <div className="profile-facts">
              <span>{profile.age} years</span>
              <span>{profile.heightCm} cm</span>
              <span>{profile.religion}</span>
              <span>{profile.community}</span>
              <span>{profile.city}</span>
              <span>{profile.annualIncome}</span>
              {profile.phone ? <span>📞 {profile.phone}</span> : profile.phoneHidden ? <span>📞 Phone after mutual interest</span> : null}
            </div>
            <button
              className="primary-button"
              onClick={onReport}
              disabled={isReportLoading}
            >
              {isReportLoading
                ? "SoulSync is understanding this match…"
                : `Compatibility with ${firstName(profile.fullName)}`}
            </button>
            <button
              className="secondary-button detail-chat-button"
              onClick={onToggleAssistant}
              id="advisor"
            >
              Ask SoulSync AI
            </button>
            <ConnectionActions
              request={request}
              conversation={conversation}
              loggedInProfile={loggedInProfile}
              profile={profile}
              onSendInterest={onSendInterest}
              onWithdraw={onWithdraw}
              onUnfollow={onUnfollow}
              onOpenConversation={onOpenConversation}
            />
            <LikeButton profileId={profile.id} ownerId={loggedInProfile.id} />
            <ReportBlockMenu profile={profile} onBlock={onBack} />
          </div>
        </div>
      </section>

      <section className="ss2-story" aria-label={`${profile.fullName}'s story`}>
        <div className="ss2-story-grid">
          <article className="ss2-story-section">
            <p className="eyebrow">Identity</p>
            <h3 className="ss2-story-title">Who {firstName(profile.fullName)} is</h3>
            <p className="ss2-story-text">{profile.about}</p>
            <p className="ss2-story-text">
              {[`${profile.age} years`, `${profile.heightCm} cm`, profile.religion,
                profile.community, profile.motherTongue].filter(Boolean).join(" · ")}
            </p>
          </article>
          <article className="ss2-story-section">
            <p className="eyebrow">Their world</p>
            <h3 className="ss2-story-title">The life you would join</h3>
            <p className="ss2-story-text">
              <strong>{profile.profession}</strong>
              {profile.education ? ` · ${profile.education}` : ""}
              {profile.annualIncome ? ` · ${profile.annualIncome}` : ""}
            </p>
            <p className="ss2-story-text">
              Based in {profile.city}, {profile.state}. {profile.relocation}
            </p>
            <p className="ss2-story-text">
              {[profile.diet, profile.familyType].filter(Boolean).join(" · ")}
            </p>
          </article>
          <article className="ss2-story-section">
            <p className="eyebrow">What matters to them</p>
            <h3 className="ss2-story-title">Goals, family, expectations</h3>
            <p className="ss2-story-text">
              {profile.lifeGoals ?? "Ask directly about long-term goals."}
            </p>
            {profile.partnerExpectations && (
              <p className="ss2-story-text">{profile.partnerExpectations}</p>
            )}
            <p className="ss2-story-text">
              Children: {profile.wantsChildren || "Ask them directly"}
            </p>
            {listOf(profile.interests).length > 0 && (
              <div className="ss2-story-chips">
                {listOf(profile.interests).map((interest) => (
                  <span key={interest} className="ss2-card-chip">{interest}</span>
                ))}
              </div>
            )}
          </article>
          <article className="ss2-story-section">
            <p className="eyebrow">Your connection</p>
            <h3 className="ss2-story-title">Where you already meet</h3>
            {sharedSignals(loggedInProfile, profile).chips.length > 0 ? (
              <div className="ss2-story-chips">
                {sharedSignals(loggedInProfile, profile).chips.map((chip) => (
                  <span
                    key={chip.label}
                    className={chip.kind === "values" ? "ss2-card-chip ss2-card-chip--values" : "ss2-card-chip"}
                  >
                    {chip.label}
                  </span>
                ))}
              </div>
            ) : null}
            <p className="ss2-story-text">
              {matchInsight(loggedInProfile, profile, { topReasons: [] })}
            </p>
          </article>
        </div>
        <article className="ss2-story-section">
          <InsightLabel>SOULSYNC INSIGHT</InsightLabel>
          <h3 className="ss2-story-title">
            How you and {firstName(profile.fullName)} align
          </h3>
          <p className="ss2-story-text">
            {isReportLoading
              ? "SoulSync is understanding this match…"
              : "Personality, life goals, communication, lifestyle and values — read together, not as a single number."}
          </p>
          <CompatibilityIntelligence
            score={report?.overallScore ?? matchScore}
            profile={profile}
            me={loggedInProfile}
            report={report}
          />
        </article>
      </section>

      <div className="detail-sticky-actions">
        {conversation ? (
          <button type="button" className="primary-button" onClick={() => onOpenConversation(conversation)}><MessageCircle size={18} /> Chat</button>
        ) : request?.status === "PENDING" && Number(request.senderProfile?.id) === Number(loggedInProfile.id) ? (
          <button type="button" className="secondary-button" onClick={() => onWithdraw?.(request)} aria-label={`Unsend interest to ${profile.fullName}`}><Check size={18} /> Interest sent · Unsend</button>
        ) : request?.status === "PENDING" ? (
          <button type="button" className="primary-button" disabled><Check size={18} /> Interest sent</button>
        ) : (
          <button type="button" className="primary-button" onClick={onSendInterest} aria-label={`Connect with ${profile.fullName}`}><Heart size={18} /> Connect</button>
        )}
        <button type="button" className="secondary-button" onClick={onToggleAssistant}><Sparkles size={18} /> SoulSync AI</button>
        <LikeButton profileId={profile.id} ownerId={loggedInProfile.id} label={false} />
      </div>

      {isAssistantOpen && (
        <AssistantPopover
          messages={aiMessages}
          me={loggedInProfile}
          profile={profile}
          onClose={onToggleAssistant}
          onReport={onReport}
          onSendMessage={onSendAiMessage}
        />
      )}

      <section className="feat-detail-extras">
        <KundliMatch user={loggedInProfile} match={profile} />
        <CompatibilityReportDownload user={loggedInProfile} match={profile} report={report} />
        <BiodataGenerator profile={profile} />
      </section>
      {report && <ReportDialog report={report} />}
    </div>
  );
}

function ConnectionActions({
  request,
  conversation,
  loggedInProfile,
  profile,
  onSendInterest,
  onWithdraw,
  onUnfollow,
  onOpenConversation,
}) {
  if (conversation || request?.status === "ACCEPTED") {
    return (
      <div className="connection-note">
        {conversation && (
          <button className="primary-button" onClick={() => onOpenConversation(conversation)}>
            Open private chat
          </button>
        )}
        {request?.id > 0 && (
          <button type="button" className="secondary-button" onClick={() => onUnfollow?.(request, profile?.fullName)}>
            Unfollow
          </button>
        )}
      </div>
    );
  }

  if (request?.status === "PENDING") {
    const mine = Number(request.senderProfile?.id) === Number(loggedInProfile?.id);
    return (
      <div className="connection-note">
        <p>Interest request is pending. Private chat unlocks after acceptance.</p>
        {mine && (
          <button type="button" className="secondary-button" onClick={() => onWithdraw?.(request)}>
            Unsend interest
          </button>
        )}
      </div>
    );
  }

  if (request?.status === "DECLINED") {
    return (
      <button className="primary-button" onClick={onSendInterest}>
        Connect
      </button>
    );
  }

  return (
    <button className="primary-button" onClick={onSendInterest}>
      Connect
    </button>
  );
}

function AssistantPopover({ messages, me, profile, onClose, onReport, onSendMessage }) {
  useScrollLock(true); // background locked; only this chat scrolls
  const contentReady = useDeferredContent(340);
  const [closing, requestClose] = useSmoothClose(onClose);
  const [message, setMessage] = useState(
    "Is this a good match for me? Tell me honestly.",
  );
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && requestClose();
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); };
  }, [requestClose]);

  return (
    <div className={`grand-backdrop${closing ? " is-closing" : ""}`} onMouseDown={(e) => e.target === e.currentTarget && requestClose()}>
    <div className={`assistant-popover${closing ? " is-closing" : ""}`} role="dialog" aria-modal="true" aria-label="SoulSync Intelligence">
      <div className="assistant-chat-header">
        <div className="assistant-avatar">AI</div>
        <div>
          <InsightLabel>SOULSYNC INTELLIGENCE</InsightLabel>
          <h3>{greetingFor(new Date(), me?.fullName)}.</h3>
        </div>
        <button className="assistant-close" onClick={requestClose} aria-label="Close SoulSync Intelligence">
          Close
        </button>
      </div>

{contentReady ? (<>      <div className="ss2-assistant-home">
        <p>
          {profile
            ? `I have read both your profiles. Ask me about ${firstName(profile.fullName)} — honestly, gently, and with your future in mind.`
            : "Ask me about a match, your profile, or what to say next."}
        </p>
        <div className="ss2-prompt-chips" aria-label="Suggested questions">
          {[
            {
              label: "Understand a match",
              prompt: profile
                ? `Help me understand ${firstName(profile.fullName)} as a person — personality, ambitions and way of loving. Is this match right for me?`
                : "Help me understand this match as a person. Is it right for me?",
            },
            {
              label: "Start a conversation",
              prompt: profile
                ? `Give me a warm, specific first message I can send to ${firstName(profile.fullName)}, based on what we share.`
                : "Give me a warm, specific first message based on what we share.",
            },
            {
              label: "Improve my profile",
              prompt: "How can I improve my profile so the right person truly gets who I am?",
            },
            {
              label: "Relationship advice",
              prompt: profile
                ? `What should ${firstName(profile.fullName)} and I discuss honestly before our families meet?`
                : "What should we discuss honestly before our families meet?",
            },
            {
              label: "Understand compatibility",
              prompt: profile
                ? `Explain my compatibility with ${firstName(profile.fullName)} — personality, life goals, communication, lifestyle and values.`
                : "Explain our compatibility — personality, life goals, communication, lifestyle and values.",
            },
          ].map((chip) => (
            <button
              key={chip.label}
              type="button"
              className="ss2-prompt-chip"
              onClick={() => onSendMessage(chip.prompt)}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      <div className="chat-window">
        {messages.map((chatMessage, index) => (
          <div
            className={`chat-bubble ${chatMessage.role}`}
            key={`${chatMessage.role}-${index}`}
          >
            <AiText text={chatMessage.content} />
          </div>
        ))}
      </div>

      <form
        className="assistant-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!message.trim()) {
            return;
          }
          onSendMessage(message.trim());
          setMessage("");
        }}
      >
        <textarea
          autoFocus
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder="Ask about this match, family, career, city, children plans..."
          rows="3"
          aria-label="Ask SoulSync Intelligence"
        />
        <div className="assistant-actions">
          <button type="button" className="secondary-button" onClick={onReport}>
            Compatibility report
          </button>
          <button className="primary-button small">Ask SoulSync AI</button>
        </div>
      </form>
</>) : <div className="ss2-modal-shell" aria-hidden="true" />}
          </div>
    </div>
  );
}

function RequestCenter({
  loggedInProfile,
  requests,
  conversations,
  onClose,
  onAccept,
  onDecline,
  onWithdraw,
  onUnfollow,
  onOpenConversation,
}) {
  useScrollLock(true); // background locked; only this panel scrolls
  const contentReady = useDeferredContent(340);
  const [closing, requestClose] = useSmoothClose(onClose);
  const now = useNowTick(30000);
  const connected = requests.filter(
    (request) => request.status === "ACCEPTED" &&
      (request.senderProfile.id === loggedInProfile.id || request.receiverProfile.id === loggedInProfile.id),
  );
  const incoming = requests.filter(
    (request) => request.receiverProfile.id === loggedInProfile.id && request.status === "PENDING",
  );
  const outgoing = requests.filter(
    (request) => request.senderProfile.id === loggedInProfile.id && request.status === "PENDING",
  );

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && requestClose();
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); };
  }, [requestClose]);

  return (
    <div className={`grand-backdrop${closing ? " is-closing" : ""}`} onMouseDown={(e) => e.target === e.currentTarget && requestClose()}>
    <aside className={`request-center${closing ? " is-closing" : ""}`} role="dialog" aria-modal="true" aria-label="Connection requests and messages">
      <button className="assistant-close" onClick={requestClose} aria-label="Close connection requests">
        Close
      </button>
      <p className="eyebrow">Connection Requests</p>
      <h3>People interested in you.</h3>

{contentReady ? (<>      <div className="request-center-section" id="connection-requests">
        <h4>People interested in you</h4>
        {incoming.length === 0 ? (
          <p>No one is waiting on your answer yet. When someone feels a connection, they will appear here.</p>
        ) : (
          incoming.map((request) => (
            <InterestRequestItem
              key={request.id}
              request={request}
              profile={request.senderProfile}
              loggedInProfile={loggedInProfile}
              onAccept={onAccept}
              onDecline={onDecline}
              onWithdraw={onWithdraw}
              onUnfollow={onUnfollow}
              now={now}
              onOpenConversation={onOpenConversation}
            />
          ))
        )}
      </div>

      <div className="request-center-section" id="your-chats">
        <h4>Messages</h4>
        {conversations.length === 0 ? (
          <p>Connect with someone to unlock a private conversation.</p>
        ) : (
          conversations.map((conversation) => {
            const otherProfile = otherConversationProfile(
              conversation,
              loggedInProfile.id,
            );
            return (
              <button
                className="conversation-row"
                key={conversation.id}
                onClick={() => onOpenConversation(conversation)}
              >
                <img src={otherProfile.photo} alt="" />
                <span>
                  <strong>{otherProfile.fullName}</strong>
                  <small>Open private chat</small>
                </span>
              </button>
            );
          })
        )}
      </div>

      {connected.length > 0 && (
        <div className="request-center-section">
          <h4>Connected</h4>
          {connected.map((request) => (
            <InterestRequestItem
              key={request.id}
              request={request}
              profile={request.senderProfile.id === loggedInProfile.id ? request.receiverProfile : request.senderProfile}
              loggedInProfile={loggedInProfile}
              onAccept={onAccept}
              onDecline={onDecline}
              onWithdraw={onWithdraw}
              onUnfollow={onUnfollow}
              now={now}
              onOpenConversation={onOpenConversation}
            />
          ))}
        </div>
      )}

      <div className="request-center-section">
        <h4>Sent by you</h4>
        {outgoing.length === 0 ? (
          <p>You have not reached out to anyone yet. Someone who gets you may be one Connect away.</p>
        ) : (
          outgoing.map((request) => (
            <InterestRequestItem
              key={request.id}
              request={request}
              profile={request.receiverProfile}
              loggedInProfile={loggedInProfile}
              onAccept={onAccept}
              onDecline={onDecline}
              onWithdraw={onWithdraw}
              onUnfollow={onUnfollow}
              now={now}
              onOpenConversation={onOpenConversation}
            />
          ))
        )}
      </div>
</>) : <div className="ss2-modal-shell" aria-hidden="true" />}
          </aside>
    </div>
  );
}

function InterestRequestItem({
  request,
  profile,
  loggedInProfile,
  onAccept,
  onDecline,
  onWithdraw,
  onUnfollow,
  now,
  onOpenConversation,
}) {
  const isReceiver = request.receiverProfile.id === loggedInProfile.id;

  return (
    <article className="request-item">
      <img src={profile.photo} alt="" />
      <div>
        <h4>{profile.fullName}</h4>
        <p>
          {profile.age} · {profile.profession} · {profile.city}
        </p>
        <span className={`request-status ${request.status.toLowerCase()}`}>
          {request.status}
        </span>
        {request.createdAt && (
          <small style={{ display: "block", opacity: 0.75, marginTop: 2 }}>
            {isReceiver ? "Received" : "Sent"} {relativeTime(request.createdAt, now)} · {new Date(request.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
          </small>
        )}
        <div className="ss2-request-insight">
          <InsightLabel />
          <p>{matchInsight(loggedInProfile, profile, { topReasons: [] })}</p>
          {sharedSignals(loggedInProfile, profile).chips.length > 0 && (
            <div className="ss2-card-chips">
              {sharedSignals(loggedInProfile, profile).chips.map((chip) => (
                <span
                  key={chip.label}
                  className={chip.kind === "values" ? "ss2-card-chip ss2-card-chip--values" : "ss2-card-chip"}
                >
                  {chip.label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      {request.status === "PENDING" && isReceiver && (
        <div className="request-actions">
          <button
            className="primary-button small"
            onClick={() => onAccept(request.id)}
            aria-label={`Connect with ${profile.fullName}`}
          >
            Connect
          </button>
          <button
            className="secondary-button"
            onClick={() => onDecline(request.id)}
            aria-label={`Not now for ${profile.fullName}`}
          >
            Not now
          </button>
        </div>
      )}
      {request.status === "PENDING" && !isReceiver && (
        <div className="request-actions">
          <button
            className="secondary-button"
            onClick={() => onWithdraw?.(request)}
            aria-label={`Unsend interest to ${profile.fullName}`}
          >
            Unsend
          </button>
        </div>
      )}
      {request.status === "ACCEPTED" && (
        <div className="request-actions">
          {request.conversationId && (
            <button className="secondary-button" onClick={() => onOpenConversation({
              id: request.conversationId, profileOne: request.senderProfile,
              profileTwo: request.receiverProfile, interestRequestId: request.id,
            })}>Chat</button>
          )}
          <button className="secondary-button" onClick={() => onUnfollow?.(request, profile.fullName)}>Unfollow</button>
        </div>
      )}
    </article>
  );
}

function PersonChatPopover({
  conversation,
  loggedInProfile,
  messages,
  onClose,
  onSendMessage,
  onUnfollow,
}) {
  useScrollLock(true); // background locked; only this chat scrolls
  const contentReady = useDeferredContent(340);
  const [closing, requestClose] = useSmoothClose(onClose);
  const [draft, setDraft] = useState("");
  const otherProfile = otherConversationProfile(
    conversation,
    loggedInProfile.id,
  );
  const [presence, setPresence] = useState(null);
  useEffect(() => {
    let alive = true;
    const check = () => fetch(`${API_BASE_URL}/presence/${otherProfile.id}?conversationId=${conversation.id}`)
      .then((r) => (r.ok ? r.json() : null)).then((d) => { if (alive && d) setPresence(d); }).catch(() => {});
    check();
    const id = setInterval(check, 3000);
    return () => { alive = false; clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otherProfile.id, conversation.id]);
  const typingRef = useRef(0);
  const signalTyping = () => {
    const nowMs = Date.now();
    if (nowMs - typingRef.current < 2500) return;
    typingRef.current = nowMs;
    fetch(`${API_BASE_URL}/presence/${loggedInProfile.id}/heartbeat`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ typingConversationId: conversation.id }),
    }).catch(() => {});
  };
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && requestClose();
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); };
  }, [requestClose]);

  return (
    <div className={`grand-backdrop${closing ? " is-closing" : ""}`} onMouseDown={(e) => e.target === e.currentTarget && requestClose()}>
    <aside className={`person-chat-popover${closing ? " is-closing" : ""}`} role="dialog" aria-modal="true" aria-label="Private chat">
      <div className="person-chat-header">
        <img src={otherProfile.photo} alt="" />
        <div>
          <p className="eyebrow">Private chat</p>
          <h3>{otherProfile.fullName}</h3>
          <small style={{ opacity: 0.8 }}>
            {presence?.typing ? "typing…" : presence?.online ? "online" : presence?.lastSeen ? `last seen ${relativeTime(presence.lastSeen)}` : ""}
          </small>
        </div>
        {onUnfollow && <button className="secondary-button" onClick={onUnfollow}>Unfollow</button>}
        <button className="assistant-close" onClick={requestClose} aria-label="Close private chat">
          Close
        </button>
      </div>

{contentReady ? (<>      <div className="person-chat-window">
        {messages.length === 0 ? (
          <p className="empty-chat">
            You are connected. Say hello like a person, not a profile — an opener idea below can help.
          </p>
        ) : (
          messages.map((message) => {
            const mine = message.senderProfileId === loggedInProfile.id;
            return (
              <div
                className={mine ? "person-message mine" : "person-message"}
                key={message.id}
              >
                <small>{mine ? "You" : message.senderName}</small>
                <p>{message.message}</p>
              </div>
            );
          })
        )}
      </div>

      <ConversationStarters
        className="ss2-chat-starters"
        me={loggedInProfile}
        other={otherProfile}
        dismissKey={`${loggedInProfile.id}:${conversation.id ?? otherProfile.id}`}
        onUse={(text) => setDraft(text)}
      />

      <form
        className="person-chat-form"
        onSubmit={(event) => {
          event.preventDefault();
          onSendMessage(draft);
          setDraft("");
        }}
      >
        <textarea
          autoFocus
          value={draft}
          onChange={(event) => { setDraft(event.target.value); if (event.target.value.trim()) signalTyping(); }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={`Write to ${firstName(otherProfile.fullName)}...`}
          rows="3"
          aria-label={`Message ${firstName(otherProfile.fullName)}`}
        />
        <button className="primary-button small">Send</button>
      </form>
</>) : <div className="ss2-modal-shell" aria-hidden="true" />}
          </aside>
    </div>
  );
}

function ProfileInfo({ title, lines }) {
  return (
    <article className="info-block">
      <h3>{title}</h3>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </article>
  );
}

function ProfileSignature({ profile }) {
  return (
    <article className="profile-signature">
      <div className="signature-avatar-wrap">
        <img src={profile.photo} alt={`${profile.fullName} profile`} />
      </div>
      <div>
        <p className="eyebrow">Logged in as</p>
        <h3>{profile.fullName}</h3>
        <p>{profile.profession}</p>
        <p>
          {profile.city}, {profile.state}
        </p>
      </div>
      <div className="signature-chips">
        <span>{profile.gender}</span>
        <span>{profile.age} years</span>
        <span>{profile.community}</span>
      </div>
    </article>
  );
}

function Metric({ number, label }) {
  return (
    <div className="metric">
      <strong>{number}</strong>
      <span>{label}</span>
    </div>
  );
}

function ReportDialog({ report }) {
  return (
    <section className="report-dialog">
      <div className="report-panel">
        <div className="report-header">
          <InsightLabel>COMPATIBILITY INTELLIGENCE</InsightLabel>
          <h2>{report.overallScore}/100 compatibility</h2>
          <p>{report.summary}</p>
          <strong>Confidence: {report.confidence}</strong>
        </div>
        {report.aiNarrative && (
          <article className="ai-narrative">
            <InsightLabel />
            <AiText text={report.aiNarrative} />
          </article>
        )}
        <div className="score-list">
          {report.statistics.map((statistic) => (
            <article className="score-row" key={statistic.label}>
              <div>
                <h3>{statistic.label}</h3>
                <p>{statistic.reason}</p>
              </div>
              <meter min="0" max="100" value={statistic.score}></meter>
              <b>{statistic.score}%</b>
            </article>
          ))}
        </div>
        <ReportList title="What is good" items={report.strengths} />
        <ReportList title="What to discuss carefully" items={report.concerns} />
        <ReportList
          title="Questions before marriage"
          items={report.questionsToAsk}
        />
        <HighlightList
          title="Best things to feel positive about"
          items={report.strengths}
        />
        <div className="recommendation">
          <h3>Recommendation</h3>
          <p>{report.recommendation}</p>
          <small>{report.disclaimer}</small>
        </div>
      </div>
    </section>
  );
}

function AiText({ text }) {
  const blocks = text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return (
    <div className="ai-text">
      {blocks.map((block) => {
        const lines = block
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);
        const isBulletList = lines.every((line) => /^[-*]\s+/.test(line));

        if (isBulletList) {
          return (
            <ul key={block}>
              {lines.map((line) => (
                <li key={line}>
                  {renderInlineAiText(line.replace(/^[-*]\s+/, ""))}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={block}>{renderInlineAiText(block.replace(/^[-*]\s+/, ""))}</p>
        );
      })}
    </div>
  );
}

function renderInlineAiText(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={part}>{part.slice(2, -2)}</strong>;
    }
    return part.replace(/\*/g, "");
  });
}

function HighlightList({ title, items }) {
  return (
    <div className="highlight-list">
      <h3>{title}</h3>
      <div>
        {items.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </div>
    </div>
  );
}

function ReportList({ title, items }) {
  return (
    <div className="report-list">
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function buildFallbackMatches(allProfiles, profileId) {
  const loggedInProfile = allProfiles.find(
    (candidate) => candidate.id === Number(profileId),
  );

  return allProfiles
    .filter((candidate) => candidate.id !== Number(profileId))
    .filter((candidate) => isOppositeGender(loggedInProfile, candidate))
    .map((candidate, index) => ({
      profile: candidate,
      overallScore: [88, 82, 78, 73, 69][index % 5],
      confidence: "Preview",
      topReasons: [
        `${candidate.city} / ${candidate.profession}`,
        `${candidate.familyType} and ${candidate.diet} lifestyle`,
        "Discuss location, money, parents and conflict style before engagement.",
      ],
      recommendation: "Open profile and ask AI for a detailed report.",
    }))
    .sort((left, right) => right.overallScore - left.overallScore);
}

function buildFallbackReport(user, match) {
  return {
    overallScore: 78,
    confidence: "Local preview",
    summary: `${user.fullName} and ${match.fullName} need a profile-specific backend report. This preview shows the exact report format.`,
    statistics: [
      {
        label: "Location",
        score: 74,
        reason:
          "City and relocation should be discussed before the family meeting.",
      },
      {
        label: "Lifestyle",
        score: 85,
        reason: "Daily habits and values appear workable from the profile.",
      },
      {
        label: "Family expectations",
        score: 70,
        reason: "Discuss parent-care, festivals and decision-making.",
      },
      {
        label: "Communication readiness",
        score: 82,
        reason: "Use the questions below before saying yes.",
      },
    ],
    strengths: [
      "Profiles include career, family and life-goal signals.",
      "The report is designed for discussion, not blind approval.",
    ],
    concerns: [
      "Live API is not connected yet.",
      "Profile text is incomplete for emotional conflict style.",
    ],
    questionsToAsk: [
      "Where will we live after marriage?",
      "How will money, savings and family support work?",
      "What happens when we disagree strongly?",
    ],
    recommendation:
      "Start with a serious conversation. Let AI prepare questions, then trust real-world meetings.",
    disclaimer:
      "This report estimates compatibility from profile data. It cannot predict marriage success.",
  };
}

function profile(
  id,
  fullName,
  gender,
  age,
  heightCm,
  city,
  state,
  religion,
  community,
  profession,
  education,
  annualIncome,
  diet,
  familyType,
  wantsChildren,
  relocation,
  about,
  lifeGoals,
) {
  return {
    id,
    fullName,
    gender,
    age,
    heightCm,
    city,
    state,
    religion,
    community,
    profession,
    education,
    annualIncome,
    diet,
    familyType,
    wantsChildren,
    relocation,
    about,
    lifeGoals,
    photo: photoForProfile({ id, gender }),
  };
}

function withPhotos(apiProfiles) {
  return apiProfiles.map((apiProfile) => withPhoto(apiProfile));
}

const HIDDEN_PHOTO_PLACEHOLDER = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2138"/><stop offset="1" stop-color="#171221"/></linearGradient></defs><rect width="600" height="750" fill="url(#g)"/><circle cx="300" cy="300" r="90" fill="#4a3a63"/><path d="M140 750c20-130 90-190 160-190s140 60 160 190z" fill="#4a3a63"/><text x="300" y="660" text-anchor="middle" font-family="sans-serif" font-size="30" fill="#d9c9f5">Photo after mutual interest</text></svg>');
function withPhoto(profileToDecorate) {
  return {
    ...profileToDecorate,
    photo: profileToDecorate.photoHidden
      ? HIDDEN_PHOTO_PLACEHOLDER
      : profileToDecorate.photoUrl || photoForProfile(profileToDecorate),
  };
}

function photoForProfile(profileToDecorate, fallbackIndex = 0) {
  if (profilePhotoByName[profileToDecorate.fullName]) {
    return profilePhotoByName[profileToDecorate.fullName];
  }

  const photos = profileToDecorate.gender?.toLowerCase() === "male"
    ? maleProfilePhotos
    : femaleProfilePhotos;
  const index = Math.max(0, (profileToDecorate.id ?? fallbackIndex + 1) - 1);
  return photos[index % photos.length];
}

function isOppositeGender(one, two) {
  return one?.gender && two?.gender && one.gender.toLowerCase() !== two.gender.toLowerCase();
}

function upsertProfile(currentProfiles, profileToSave) {
  const exists = currentProfiles.some(
    (profile) => profile.id === profileToSave.id,
  );
  if (exists) {
    return currentProfiles.map((profile) =>
      profile.id === profileToSave.id ? profileToSave : profile,
    );
  }
  return [...currentProfiles, profileToSave];
}

function demoLogin(credentials) {
  const demoAccounts = {
    "aarav@example.com": 1,
    "ananya@example.com": 2,
    "kabir@example.com": 3,
    "meera@example.com": 4,
    "rohan@example.com": 5,
    "priya@example.com": 6,
  };
  const profileId = demoAccounts[credentials.email.toLowerCase()];
  if (!profileId || credentials.password !== "Password@123") {
    return null;
  }
  return fallbackProfiles.find(
    (profileToFind) => profileToFind.id === profileId,
  );
}

function withPhotosOnRequest(request) {
  return {
    ...request,
    senderProfile: withPhoto(request.senderProfile),
    receiverProfile: withPhoto(request.receiverProfile),
  };
}

function withPhotosOnConversation(conversation) {
  return {
    ...conversation,
    profileOne: withPhoto(conversation.profileOne),
    profileTwo: withPhoto(conversation.profileTwo),
  };
}

function requestBetween(requests, profileOneId, profileTwoId) {
  return requests.find(
    (request) =>
      (request.senderProfile.id === profileOneId &&
        request.receiverProfile.id === profileTwoId) ||
      (request.senderProfile.id === profileTwoId &&
        request.receiverProfile.id === profileOneId),
  );
}

function conversationBetween(conversations, profileOneId, profileTwoId) {
  return conversations.find(
    (conversation) =>
      (conversation.profileOne.id === profileOneId &&
        conversation.profileTwo.id === profileTwoId) ||
      (conversation.profileOne.id === profileTwoId &&
        conversation.profileTwo.id === profileOneId),
  );
}

function otherConversationProfile(conversation, profileId) {
  return conversation.profileOne.id === profileId
    ? conversation.profileTwo
    : conversation.profileOne;
}

function upsertInterestRequest(requests, requestToSave) {
  const exists = requests.some((request) => request.id === requestToSave.id);
  if (!exists) {
    return [requestToSave, ...requests];
  }
  return requests.map((request) =>
    request.id === requestToSave.id ? requestToSave : request,
  );
}

function upsertConversation(conversations, conversationToSave) {
  const exists = conversations.some(
    (conversation) => conversation.id === conversationToSave.id,
  );
  if (!exists) {
    return [conversationToSave, ...conversations];
  }
  return conversations.map((conversation) =>
    conversation.id === conversationToSave.id
      ? conversationToSave
      : conversation,
  );
}

function upsertChatMessage(messages, messageToSave) {
  const exists = messages.some((message) => message.id === messageToSave.id);
  if (exists) {
    return messages.map((message) =>
      message.id === messageToSave.id ? messageToSave : message,
    );
  }
  return [...messages, messageToSave];
}

function playNotificationTone(type) {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) {
    return;
  }

  try {
    const context = new AudioContext();
    const notes = type === "request" ? [660, 880] : [760];
    notes.forEach((frequency, index) => {
      const startAt = context.currentTime + index * 0.12;
      const oscillator = context.createOscillator();
      const gain = context.createGain();

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, startAt);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.13, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.22);

      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + 0.24);
    });
    window.setTimeout(() => context.close(), 700);
  } catch {
    // Browsers may block notification sound until the user interacts with the page.
  }
}

function replaceLastAssistantMessage(messages, content) {
  const nextMessages = [...messages];
  for (let index = nextMessages.length - 1; index >= 0; index -= 1) {
    if (nextMessages[index].role === "assistant") {
      nextMessages[index] = { role: "assistant", content };
      return nextMessages;
    }
  }
  return [...nextMessages, { role: "assistant", content }];
}

function firstName(fullName) {
  return fullName.split(" ")[0];
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
      <InstallPrompt />
    </ErrorBoundary>
  </StrictMode>,
);
registerServiceWorker();
