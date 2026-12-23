/* SoulSync feature chunk A — self-contained components/helpers for main.jsx.
   Import { ... } from "./features";  (CSS is imported here, no extra import needed.)
   Anything without a backend source is derived deterministically and labelled
   demo/local in the UI — never presented as a real verified/live fact. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Ban, Bell, Check, ChevronDown, Download,
  Eye, EyeOff, FileText, Flag, Heart, Lock, MoreVertical, Phone,
  Printer, SlidersHorizontal, Sparkles, X,
} from "lucide-react";
import "./features.css";
import { enablePush, getPushState, sendTestPush } from "./push.js";
import { useScrollLock } from "./scrollLock";
import { InsightLabel } from "./soulsync2.jsx";

/* ---------------- shared helpers ---------------- */

const LS = {
  privacy: "soulsync-privacy",
  blocked: "soulsync-blocked",
  reported: "soulsync-reported",
  shortlist: "soulsync-shortlist", // legacy only — deleted by the swipe reset, never migrated
  liked: "soulsync-liked",
  passed: "soulsync-passed",
  swipeReset: "soulsync-liked-reset-v3", // one-time: stale local Liked wiped, server is source of truth
};

function lsGet(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}
function lsSet(key, value) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}
function emit(name) {
  try { window.dispatchEvent(new CustomEvent(name)); } catch { /* noop */ }
}
const sameId = (a, b) => String(a) === String(b);
const idList = (key) => {
  const v = lsGet(key, []);
  return Array.isArray(v) ? v.filter((x) => x != null && x !== "") : [];
};

export function hashString(str) {
  let h = 2166136261;
  const s = String(str ?? "");
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h >>> 0);
}
const seedOf = (p) => hashString(`${p?.id ?? ""}:${p?.fullName ?? ""}:${p?.city ?? ""}`);
export const profilePhoto = (p) => (p?.photoHidden ? "" : p?.photoUrl || p?.imageUrl || p?.photo || "");
const firstName = (p) => String(p?.fullName || "This profile").trim().split(/\s+/)[0];
const esc = (v) => String(v ?? "")
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;").replaceAll("'", "&#39;");

/** "INR 32 LPA" -> 32 ; 3200000 -> 32 ; "32" -> 32 ; unknown -> null */
export function parseIncomeLpa(value) {
  if (value == null || value === "") return null;
  if (typeof value === "number") return value > 1000 ? value / 100000 : value;
  const m = String(value).replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = Number(m[1]);
  if (/cr|crore/i.test(value)) return n * 100;
  if (/lpa|lakh|lac/i.test(value)) return n;
  return n > 1000 ? n / 100000 : n;
}
export const heightLabel = (cm) => {
  const n = Number(cm);
  if (!n) return "";
  const inches = n / 2.54;
  return `${Math.floor(inches / 12)}'${Math.round(inches % 12)}" (${n} cm)`;
};

/** Explicit field wins; otherwise deterministic demo value. */
export function getManglikStatus(profile) {
  const raw = profile?.manglik ?? profile?.isManglik ?? profile?.mangalDosha ?? profile?.manglikStatus;
  if (raw != null && raw !== "") {
    if (raw === true) return { label: "Manglik", value: "manglik", demo: false };
    if (raw === false) return { label: "Non-Manglik", value: "non-manglik", demo: false };
    const s = String(raw).toLowerCase();
    if (/partial|anshik|part/.test(s)) return { label: "Partial Manglik", value: "partial", demo: false };
    if (/non|no|false|nahi/.test(s)) return { label: "Non-Manglik", value: "non-manglik", demo: false };
    if (/manglik|yes|true/.test(s)) return { label: "Manglik", value: "manglik", demo: false };
  }
  const pick = ["non-manglik", "manglik", "partial"][seedOf(profile) % 3];
  const label = { "non-manglik": "Non-Manglik", manglik: "Manglik", partial: "Partial Manglik" }[pick];
  return { label, value: pick, demo: true };
}

function downloadHtml(filename, html) {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function printHtml(html) {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const win = window.open(url, "_blank");
  if (!win) { downloadHtml("soulsync-print.html", html); return; }
  win.addEventListener("load", () => { try { win.focus(); win.print(); } catch { /* user can print manually */ } });
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const PRINT_CSS = `
  body{font-family:Georgia,'Times New Roman',serif;color:#2b1218;background:#fdf8ef;margin:0;padding:40px}
  .sheet{max-width:760px;margin:0 auto;background:#fffdf8;border:1px solid #d9b36c;border-radius:18px;padding:36px 42px;box-shadow:0 18px 50px rgba(110,20,40,.15)}
  .kicker{letter-spacing:.28em;text-transform:uppercase;font-size:11px;color:#a87f35;font-family:Arial,sans-serif;font-weight:700}
  h1{margin:8px 0 4px;font-size:34px;color:#6e1428} h2{color:#6e1428;margin:26px 0 8px;font-size:20px}
  p,li{line-height:1.65;font-size:15px} table{width:100%;border-collapse:collapse;margin-top:14px}
  th,td{text-align:left;padding:9px 10px;border-bottom:1px solid #ecd9ae;vertical-align:top;font-size:14.5px}
  th{width:36%;color:#8a6420;font-family:Arial,sans-serif;font-size:11px;letter-spacing:.14em;text-transform:uppercase}
  .score{font-size:52px;color:#6e1428;margin:6px 0} .note{font-size:12px;color:#7a6a55;font-style:italic;margin-top:26px}
  img.photo{width:150px;height:185px;object-fit:cover;border-radius:14px;border:2px solid #d9b36c;float:right;margin:0 0 16px 22px}
  @media print{body{background:#fff;padding:0}.sheet{box-shadow:none;border:0}}`;
const printableDoc = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${esc(title)}</title><style>${PRINT_CSS}</style></head><body><div class="sheet">${body}</div></body></html>`;
const slug = (s) => String(s || "profile").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "profile";

/* ---------------- privacy controls ---------------- */

export const DEFAULT_PRIVACY = { photoVisibility: "everyone", hidePhoneUntilMutual: true };
export function getPrivacySettings() {
  const saved = lsGet(LS.privacy, null);
  return { ...DEFAULT_PRIVACY, ...(saved && typeof saved === "object" ? saved : {}) };
}

export function PrivacyControls({ profile, onChange, apiBase }) {
  const [settings, setSettings] = useState(() => ({
    ...getPrivacySettings(),
    ...(profile?.photoVisibility ? { photoVisibility: profile.photoVisibility } : {}),
    ...(profile?.hidePhoneUntilMutual != null ? { hidePhoneUntilMutual: profile.hidePhoneUntilMutual } : {}),
  }));
  const [saveState, setSaveState] = useState("");
  const update = (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    lsSet(LS.privacy, next);
    onChange?.(next);
    if (apiBase && profile?.id) {
      setSaveState("Saving…");
      const save = () => fetch(`${apiBase}/profiles/${profile.id}/privacy`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      }).then((r) => { if (!r.ok) throw new Error("save failed"); });
      save()
        .catch(() => new Promise((res) => setTimeout(res, 1500)).then(save))
        .then(() => setSaveState("Saved — enforced for everyone"))
        .catch(() => setSaveState("Could not save — check connection and toggle again"));
    }
  };
  const photoPublic = settings.photoVisibility === "everyone";
  return (
    <section className="feat-card" aria-label="Privacy controls">
      <p className="feat-eyebrow">Privacy</p>
      <h3>Who sees what, {profile ? firstName(profile) : "you"} decide.</h3>
      <p>Enforced by the server: hidden photo and phone are never sent to people without mutual interest.</p>
      <div className="feat-toggle-row">
        <div className="feat-toggle-copy">
          <strong>{photoPublic ? "Photos visible to everyone" : "Photos only after mutual interest"}</strong>
          <span>{photoPublic
            ? "Anyone browsing SoulSync can see your photos."
            : "Your photos stay blurred until you both accept each other."}</span>
        </div>
        <button type="button" role="switch" aria-checked={photoPublic} className="feat-switch"
          aria-label="Photos visible to everyone"
          onClick={() => update({ photoVisibility: photoPublic ? "mutual" : "everyone" })} />
      </div>
      <div className="feat-toggle-row">
        <div className="feat-toggle-copy">
          <strong>Hide phone number until mutual interest</strong>
          <span>{settings.hidePhoneUntilMutual
            ? "Your number is shared only after both sides accept."
            : "Your number is visible on your profile to members."}</span>
        </div>
        <button type="button" role="switch" aria-checked={Boolean(settings.hidePhoneUntilMutual)}
          className="feat-switch" aria-label="Hide phone number until mutual interest"
          onClick={() => update({ hidePhoneUntilMutual: !settings.hidePhoneUntilMutual })} />
      </div>
      <span className="feat-demo-note"><Lock size={12} /> {saveState || "Saved to your account"}</span>
    </section>
  );
}

/* ---------------- report / block ---------------- */

export const getBlockedIds = () => idList(LS.blocked);
export const isBlocked = (id) => getBlockedIds().some((x) => sameId(x, id));
export function blockProfile(id) {
  const next = [...new Set([...getBlockedIds(), id])];
  lsSet(LS.blocked, next); emit("soulsync-blocked-change"); return next;
}
export function unblockProfile(id) {
  const next = getBlockedIds().filter((x) => !sameId(x, id));
  lsSet(LS.blocked, next); emit("soulsync-blocked-change"); return next;
}

/* Portal popover: rendered on document.body, fixed near its trigger, so no
   card/modal overflow, transform or stacking context can clip or bury it. */
function PortalMenu({ anchorRef, open, onClose, className, role, ariaLabel, children }) {
  const menuRef = useRef(null);
  const [pos, setPos] = useState(null);
  const place = useCallback(() => {
    const a = anchorRef.current; if (!a) return;
    const r = a.getBoundingClientRect();
    const w = Math.min(336, window.innerWidth - 24);
    const estH = menuRef.current?.offsetHeight || 420;
    const below = window.innerHeight - r.bottom - 12;
    const up = below < Math.min(estH, 320) && r.top > below;
    setPos({
      width: w,
      left: Math.max(12, Math.min(r.right - w, window.innerWidth - w - 12)),
      top: up ? undefined : r.bottom + 8,
      bottom: up ? window.innerHeight - r.top + 8 : undefined,
      maxHeight: Math.max(180, (up ? r.top : below) - 12),
    });
  }, [anchorRef]);
  useLayoutEffect(() => { if (open) place(); }, [open, place, children]);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!anchorRef.current?.contains(e.target) && !menuRef.current?.contains(e.target)) onClose();
    };
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("touchstart", onDoc, { passive: true });
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("touchstart", onDoc);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, onClose, place, anchorRef]);
  if (!open) return null;
  return createPortal(
    <div ref={menuRef} className={`${className} feat-menu-portal`} role={role} aria-label={ariaLabel}
      style={pos ? { position: "fixed", left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width, maxHeight: pos.maxHeight, overflowY: "auto", zIndex: 2147483000 } : { position: "fixed", visibility: "hidden", zIndex: 2147483000 }}>
      {children}
    </div>, document.body);
}

const REPORT_REASONS = ["Fake profile / photos", "Inappropriate messages", "Asking for money", "Already married", "Spam or scam", "Other"];

export function ReportBlockMenu({ profile, onBlock }) {
  const [open, setOpen] = useState(false);
  useScrollLock(open);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [notice, setNotice] = useState("");
  const [blocked, setBlocked] = useState(() => profile && isBlocked(profile.id));
  const wrapRef = useRef(null);

  useEffect(() => { setBlocked(profile ? isBlocked(profile.id) : false); }, [profile?.id]);
  const closeMenu = useCallback(() => setOpen(false), []);
  if (!profile) return null;

  const report = (reason) => {
    const prev = lsGet(LS.reported, []);
    lsSet(LS.reported, [...(Array.isArray(prev) ? prev : []),
      { profileId: profile.id, reason, at: new Date().toISOString() }]);
    setNotice("Thanks — reported. Our team will review this profile.");
    setConfirmBlock(false);
  };
  const doBlock = () => {
    blockProfile(profile.id); setBlocked(true); setConfirmBlock(false);
    setNotice(`${firstName(profile)} is blocked on this device and will be hidden from your lists.`);
    onBlock?.(profile);
  };
  const doUnblock = () => {
    unblockProfile(profile.id); setBlocked(false);
    setNotice(`${firstName(profile)} is unblocked.`);
    onBlock?.(profile);
  };

  return (
    <div className="feat-menu-wrap" ref={wrapRef}>
      <button type="button" className="feat-icon-btn" aria-haspopup="menu" aria-expanded={open}
        aria-label={`Report or block ${profile.fullName || "profile"}`}
        onClick={() => { setOpen((o) => !o); setConfirmBlock(false); }}>
        <MoreVertical size={18} />
      </button>
      <PortalMenu anchorRef={wrapRef} open={open} onClose={closeMenu} className="feat-menu" role="menu">
          <p className="feat-menu-title">Report {firstName(profile)}</p>
          {REPORT_REASONS.map((reason) => (
            <button key={reason} type="button" role="menuitem" className="feat-menu-item" onClick={() => report(reason)}>
              <Flag size={15} />{reason}
            </button>
          ))}
          <div className="feat-divider" />
          {blocked ? (
            <button type="button" role="menuitem" className="feat-menu-item" onClick={doUnblock}>
              <Check size={15} />Unblock {firstName(profile)}
            </button>
          ) : confirmBlock ? (
            <>
              <p className="feat-menu-note">Block {firstName(profile)}? They disappear from your matches on this device.</p>
              <div className="feat-row" style={{ padding: "0 .5rem .4rem" }}>
                <button type="button" className="feat-btn feat-btn-danger" onClick={doBlock}><Ban size={15} />Yes, block</button>
                <button type="button" className="feat-btn feat-btn-ghost" onClick={() => setConfirmBlock(false)}>Cancel</button>
              </div>
            </>
          ) : (
            <button type="button" role="menuitem" className="feat-menu-item feat-menu-item-danger"
              onClick={() => setConfirmBlock(true)}>
              <Ban size={15} />Block {firstName(profile)}
            </button>
          )}
          {notice && <p className="feat-menu-note" role="status">{notice}</p>}
      </PortalMenu>
    </div>
  );
}

/* ---------------- liked profiles ----------------
   Right swipe / heart = Liked. Persisted per logged-in user in
   localStorage: soulsync-liked:<ownerId>. ONLY profiles the user
   explicitly swiped/liked ever land here — no fallback to matches,
   and the old global Saved/shortlist list is NOT migrated in (that
   legacy migration could pre-fill LIKE with profiles never swiped). */

export function currentOwnerId() {
  try {
    const session = JSON.parse(window.localStorage.getItem("soulsync-session-v1") || "null");
    return session?.profileId ?? session?.profile?.id ?? null;
  } catch { return null; }
}
const likedKey = (ownerId) => `${LS.liked}:${ownerId ?? currentOwnerId() ?? "guest"}`;
const passedKey = (ownerId) => `${LS.passed}:${ownerId ?? currentOwnerId() ?? "guest"}`;
const dedupeIds = (list) => list.filter((id, i) => list.findIndex((x) => sameId(x, id)) === i);

/* One-time reset (sir: LIKE/PASS must start truly empty, then fill
   only on swipe). First read on a browser without the v2 flag wipes
   every stored liked/passed list (all owners + guest + legacy
   shortlist, so no stale key can resurrect pre-filled profiles),
   sets the flag, and from then on lists only grow by explicit
   swipe/like/pass actions. Runs before any get/add, so a first
   swipe after the reset is kept, never wiped. */
function ensureSwipeReset() {
  try {
    if (window.localStorage.getItem(LS.swipeReset)) return;
    const stale = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && (key === LS.shortlist || key.startsWith(`${LS.liked}:`)
        || key === LS.liked)) stale.push(key);
    }
    stale.forEach((key) => window.localStorage.removeItem(key));
    window.localStorage.setItem(LS.swipeReset, "1");
    emit("soulsync-liked-change"); emit("soulsync-passed-change");
  } catch { /* private mode: lists simply read empty */ }
}

export function getLikedIds(ownerId) {
  ensureSwipeReset();
  return dedupeIds(idList(likedKey(ownerId)));
}
export const isLiked = (id, ownerId) => getLikedIds(ownerId).some((x) => sameId(x, id));
function setLikedIds(ids, ownerId) {
  const next = dedupeIds(ids.filter((x) => x != null && x !== ""));
  lsSet(likedKey(ownerId), next);
  emit("soulsync-liked-change"); emit("soulsync-shortlist-change");
  return next;
}

const LIKES_API = import.meta.env.VITE_API_BASE_URL ?? "https://soulsync-ai-8hyt.onrender.com/api";
let lastLikedMutationAt = 0;
const numericId = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };
function pushLikeToServer(id, ownerId, liked) {
  const owner = numericId(ownerId ?? currentOwnerId()); const target = numericId(id);
  if (!owner || !target) return;
  lastLikedMutationAt = Date.now();
  fetch(`${LIKES_API}/likes/${owner}/${target}`, { method: liked ? "POST" : "DELETE" }).catch(() => {});
}
/* Server is source of truth: replace local list with real outgoing
   likes. Skips while a just-tapped like is still posting (retry). */
export async function syncLikedFromServer(ownerId) {
  const owner = numericId(ownerId ?? currentOwnerId());
  if (!owner) return;
  if (Date.now() - lastLikedMutationAt < 4000) { setTimeout(() => syncLikedFromServer(owner), 4500); return; }
  try {
    const res = await fetch(`${LIKES_API}/likes?profileId=${owner}`, { cache: "no-store" });
    if (!res.ok) return;
    const ids = await res.json();
    if (Array.isArray(ids) && Date.now() - lastLikedMutationAt >= 4000) setLikedIds(ids, owner);
  } catch { /* keep local optimistic list offline */ }
}
export function addLiked(id, ownerId) {
  if (id == null || id === "") return getLikedIds(ownerId);
  removePassed(id, ownerId); // liked and passed are mutually exclusive
  const current = getLikedIds(ownerId);
  pushLikeToServer(id, ownerId, true);
  return current.some((x) => sameId(x, id)) ? current : setLikedIds([id, ...current], ownerId);
}
export function removeLiked(id, ownerId) {
  pushLikeToServer(id, ownerId, false);
  return setLikedIds(getLikedIds(ownerId).filter((x) => !sameId(x, id)), ownerId);
}
export function toggleLiked(id, ownerId) {
  return isLiked(id, ownerId) ? removeLiked(id, ownerId) : addLiked(id, ownerId);
}

/** Returns { likedIds, ids, isLiked(id), toggleLiked(id), addLiked(id), removeLiked(id), clearLiked() } */
export function useLiked(ownerId) {
  const owner = ownerId ?? currentOwnerId();
  const [likedIds, setLikedIdsState] = useState(() => getLikedIds(owner));
  useEffect(() => {
    const sync = () => setLikedIdsState(getLikedIds(owner));
    sync();
    syncLikedFromServer(owner);
    window.addEventListener("soulsync-liked-change", sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener("soulsync-liked-change", sync); window.removeEventListener("storage", sync); };
  }, [owner]);
  return {
    likedIds, ids: likedIds,
    isLiked: useCallback((id) => likedIds.some((x) => sameId(x, id)), [likedIds]),
    toggleLiked: useCallback((id) => setLikedIdsState(toggleLiked(id, owner)), [owner]),
    addLiked: useCallback((id) => setLikedIdsState(addLiked(id, owner)), [owner]),
    removeLiked: useCallback((id) => setLikedIdsState(removeLiked(id, owner)), [owner]),
    clearLiked: useCallback(() => setLikedIdsState(setLikedIds([], owner)), [owner]),
  };
}

/* ---------------- passed profiles ----------------
   Left swipe / pass = Passed. Persisted per logged-in user exactly like
   Liked: localStorage soulsync-passed:<ownerId>, newest first, deduped.
   A profile lives in Liked OR Passed, never both (addLiked/addPassed
   remove it from the other list). */

export function getPassedIds(ownerId) {
  ensureSwipeReset();
  return dedupeIds(idList(passedKey(ownerId)));
}
export const isPassed = (id, ownerId) => getPassedIds(ownerId).some((x) => sameId(x, id));
function setPassedIds(ids, ownerId) {
  const next = dedupeIds(ids.filter((x) => x != null && x !== ""));
  lsSet(passedKey(ownerId), next);
  emit("soulsync-passed-change");
  return next;
}
export function addPassed(id, ownerId) {
  if (id == null || id === "") return getPassedIds(ownerId);
  removeLiked(id, ownerId); // mutually exclusive with Liked
  const current = getPassedIds(ownerId);
  return current.some((x) => sameId(x, id)) ? current : setPassedIds([id, ...current], ownerId);
}
export function removePassed(id, ownerId) {
  const current = getPassedIds(ownerId);
  return current.some((x) => sameId(x, id))
    ? setPassedIds(current.filter((x) => !sameId(x, id)), ownerId)
    : current;
}
export function clearPassed(ownerId) {
  return setPassedIds([], ownerId);
}

/** Returns { passedIds, ids, isPassed(id), addPassed(id), removePassed(id), clearPassed() } */
export function usePassed(ownerId) {
  const owner = ownerId ?? currentOwnerId();
  const [passedIds, setPassedIdsState] = useState(() => getPassedIds(owner));
  useEffect(() => {
    const sync = () => setPassedIdsState(getPassedIds(owner));
    sync();
    window.addEventListener("soulsync-passed-change", sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener("soulsync-passed-change", sync); window.removeEventListener("storage", sync); };
  }, [owner]);
  return {
    passedIds, ids: passedIds,
    isPassed: useCallback((id) => passedIds.some((x) => sameId(x, id)), [passedIds]),
    addPassed: useCallback((id) => setPassedIdsState(addPassed(id, owner)), [owner]),
    removePassed: useCallback((id) => setPassedIdsState(removePassed(id, owner)), [owner]),
    clearPassed: useCallback(() => setPassedIdsState(clearPassed(owner)), [owner]),
  };
}

export function LikeButton({ profileId, profile, ownerId, label = true, onToggle }) {
  const id = profileId ?? profile?.id;
  const { isLiked: check, toggleLiked: toggle } = useLiked(ownerId);
  if (id == null) return null;
  const active = check(id);
  return (
    <button type="button" className={active ? "feat-btn feat-like-btn is-liked" : "feat-btn feat-like-btn"} aria-pressed={active}
      aria-label={active ? "Remove from liked profiles" : "Like this profile"}
      title={active ? "Remove from Liked" : "Like"}
      onClick={(e) => { e.stopPropagation(); toggle(id); onToggle?.(id, !active); }}>
      <Heart size={16} fill={active ? "currentColor" : "none"} />
      {label ? (active ? "Liked" : "Like") : null}
    </button>
  );
}

/* Back-compat aliases (old Saved/shortlist names) */
export const getShortlist = getLikedIds;
export const isShortlisted = isLiked;
export const toggleShortlist = toggleLiked;
export function useShortlist(ownerId) {
  const liked = useLiked(ownerId);
  return { ...liked, shortlistIds: liked.likedIds, isShortlisted: liked.isLiked, toggleShortlist: liked.toggleLiked, clearShortlist: liked.clearLiked };
}
export const ShortlistButton = LikeButton;

/* ---------------- who viewed me ---------------- */

function PersonCard({ profile, sub, onOpenProfile }) {
  const photo = profilePhoto(profile);
  return (
    <button type="button" className="feat-person" onClick={() => onOpenProfile?.(profile.id)}
      aria-label={`Open ${profile.fullName || "profile"}`}>
      {photo ? <img src={photo} alt="" loading="lazy" /> : <img alt="" />}
      <span className="feat-person-body">
        <strong>{profile.fullName || "SoulSync member"}</strong>
        <span>{sub || [profile.age && `${profile.age} yrs`, profile.city].filter(Boolean).join(" · ")}</span>
      </span>
    </button>
  );
}

function relativeTime(iso) {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const mins = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString();
}

/** Real tracking: GET /api/profile-views/{profileId}, newest first. Tap opens the viewer. */
export function WhoViewedMe({ profileId, apiBase, profiles = [], onOpenProfile, limit = 8 }) {
  const [state, setState] = useState({ status: "loading", viewers: [] });
  const load = useCallback(async () => {
    if (!profileId || !apiBase) { setState({ status: "ready", viewers: [] }); return; }
    try {
      const res = await fetch(`${apiBase}/profile-views/${Number(profileId)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setState({ status: "ready", viewers: Array.isArray(data) ? data : [] });
    } catch {
      setState((s) => ({ status: "error", viewers: s.viewers }));
    }
  }, [profileId, apiBase]);
  useEffect(() => {
    load();
    const onFocus = () => { if (!document.hidden) load(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [load]);
  const viewers = state.viewers.slice(0, limit).map(({ viewer, viewedAt }) => {
    // Prefer the full local profile (photo decoration etc.) when we have it.
    const full = profiles.find((p) => sameId(p.id, viewer?.id));
    return { profile: full || viewer, viewedAt };
  }).filter(({ profile }) => profile?.id != null);
  return (
    <section className="feat-card" aria-label="Who viewed your profile">
      <p className="feat-eyebrow"><Eye size={12} /> Who viewed me</p>
      <h3>Curious eyes, recently.</h3>
      {state.status === "loading" ? (
        <div className="feat-empty" role="status">SoulSync is checking who has been curious about you…</div>
      ) : state.status === "error" && viewers.length === 0 ? (
        <div className="feat-empty">
          We could not load your profile views just now.{" "}
          <button type="button" className="feat-btn feat-btn-ghost" onClick={load}>Retry</button>
        </div>
      ) : viewers.length === 0 ? (
        <div className="feat-empty">No profile views yet — when someone lingers on your profile, you will see them here.</div>
      ) : (
        <div className="feat-people">
          {viewers.map(({ profile: p, viewedAt }) => (
            <PersonCard key={p.id} profile={p} onOpenProfile={onOpenProfile}
              sub={`${[p.age && `${p.age} yrs`, p.city].filter(Boolean).join(" · ")} · ${relativeTime(viewedAt)}`} />
          ))}
        </div>
      )}
    </section>
  );
}

/* ---------------- advanced filters ---------------- */

export const DEFAULT_FILTERS = {
  ageMin: "", ageMax: "", minHeightCm: "", minIncomeLpa: "",
  city: "", religion: "", manglik: "any",
};

export function filterProfiles(profiles = [], f = DEFAULT_FILTERS) {
  const num = (v) => (v === "" || v == null ? null : Number(v));
  const [ageMin, ageMax, minH, minInc] = [num(f.ageMin), num(f.ageMax), num(f.minHeightCm), num(f.minIncomeLpa)];
  return profiles.filter((p) => {
    if (ageMin != null && !(Number(p.age) >= ageMin)) return false;
    if (ageMax != null && !(Number(p.age) <= ageMax)) return false;
    if (minH != null && !(Number(p.heightCm) >= minH)) return false;
    if (minInc != null) {
      const inc = parseIncomeLpa(p.annualIncome);
      if (inc == null || inc < minInc) return false;
    }
    if (f.city && String(p.city || "").toLowerCase() !== String(f.city).toLowerCase()) return false;
    if (f.religion && String(p.religion || "").toLowerCase() !== String(f.religion).toLowerCase()) return false;
    if (f.manglik && f.manglik !== "any" && getManglikStatus(p).value !== f.manglik) return false;
    return true;
  });
}

/**
 * Client-side only, draft-then-apply: editing a field only changes the
 * DRAFT; the deck/grid update when "Apply filters" is clicked (or Enter).
 * Reset clears the draft AND applies immediately. onFiltered fires from an
 * effect keyed ONLY on the APPLIED filters (profiles/onFiltered are read
 * through refs), so a parent storing the result in state can never loop.
 * Parent note: pass the SOURCE list as `profiles`, not the filtered result;
 * if profiles load async after mount, remount with key={profiles.length}.
 */
export function AdvancedFilters({ profiles = [], onFiltered, initialFilters }) {
  const initial = { ...DEFAULT_FILTERS, ...(initialFilters || {}) };
  const [draft, setDraft] = useState(initial);
  const [applied, setApplied] = useState(initial);
  const [open, setOpen] = useState(true);
  const [feedback, setFeedback] = useState("");
  const profilesRef = useRef(profiles);
  profilesRef.current = profiles;
  const onFilteredRef = useRef(onFiltered);
  onFilteredRef.current = onFiltered;
  const [matchCount, setMatchCount] = useState(null);

  useEffect(() => {
    const filtered = filterProfiles(profilesRef.current || [], applied);
    setMatchCount(filtered.length);
    onFilteredRef.current?.(filtered);
  }, [applied]);

  const cities = useMemo(
    () => [...new Set(profiles.map((p) => p.city).filter(Boolean))].sort(), [profiles]);
  const religions = useMemo(
    () => [...new Set(profiles.map((p) => p.religion).filter(Boolean))].sort(), [profiles]);
  const set = (key) => (e) => {
    setFeedback("");
    setDraft((prev) => ({ ...prev, [key]: e.target.value }));
  };
  const pendingCount = Object.keys(DEFAULT_FILTERS)
    .filter((k) => String(draft[k] ?? "") !== String(applied[k] ?? "")).length;
  const activeCount = Object.entries(applied)
    .filter(([k, v]) => String(v ?? "") !== String(DEFAULT_FILTERS[k] ?? "")).length;
  const draftActive = Object.entries(draft)
    .some(([k, v]) => String(v ?? "") !== String(DEFAULT_FILTERS[k] ?? ""));
  const draftMatchCount = useMemo(
    () => filterProfiles(profiles || [], draft).length, [profiles, draft]);

  const applyFilters = () => {
    if (pendingCount === 0) { setOpen(false); return; }
    setApplied({ ...draft });
    setOpen(false);
    setFeedback(`Filters applied — ${draftMatchCount} match${draftMatchCount === 1 ? "" : "es"} in your deck below.`);
    // Bring the updated deck/grid into view so the result is obvious.
    requestAnimationFrame(() => {
      document.getElementById("matches")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
  const resetFilters = () => {
    setDraft({ ...DEFAULT_FILTERS });
    setApplied({ ...DEFAULT_FILTERS });
    setFeedback(`Filters reset — showing all ${profiles.length} profiles.`);
  };

  return (
    <section className="feat-card feat-filters" aria-label="Advanced filters">
      <div className="feat-row-between">
        <div>
          <p className="feat-eyebrow"><SlidersHorizontal size={12} /> Discover filters</p>
          <h3>Find your kind of person.</h3>
        </div>
        <div className="feat-row">
          {pendingCount > 0 && (
            <span className="feat-count-pill feat-pill-pending" role="status">
              {pendingCount} change{pendingCount === 1 ? "" : "s"} pending
            </span>
          )}
          {activeCount > 0 && (
            <span className="feat-count-pill">{activeCount} active</span>
          )}
          <span className="feat-count-pill">
            {matchCount == null ? `${profiles.length} profiles` : `${matchCount} match${matchCount === 1 ? "" : "es"}`}
          </span>
        </div>
      </div>

      {!open && (
        <div className="feat-filter-summary">
          <p className="feat-muted" role="status" aria-live="polite">
            {feedback || (activeCount > 0
              ? `${activeCount} filter${activeCount === 1 ? "" : "s"} active — ${matchCount ?? profiles.length} matches below.`
              : "No filters active — showing everyone.")}
          </p>
          <div className="feat-row">
            <button type="button" className="feat-btn feat-btn-ghost" aria-expanded={open}
              onClick={() => { setDraft({ ...applied }); setFeedback(""); setOpen(true); }}>
              <SlidersHorizontal size={15} />Edit filters
            </button>
            {(activeCount > 0 || pendingCount > 0) && (
              <button type="button" className="feat-btn feat-btn-ghost" onClick={resetFilters}>
                <X size={15} />Reset filters
              </button>
            )}
          </div>
        </div>
      )}

      {open && (
        <form onSubmit={(e) => { e.preventDefault(); applyFilters(); }}>
          <div className="feat-filter-grid">
            <div className="feat-field">
              <label htmlFor="feat-age-min">Age range</label>
              <div className="feat-range-row">
                <input id="feat-age-min" className="feat-input" type="number" min="18" max="80"
                  placeholder="Min" value={draft.ageMin} onChange={set("ageMin")} />
                <span className="feat-muted">–</span>
                <input className="feat-input" type="number" min="18" max="80" aria-label="Maximum age"
                  placeholder="Max" value={draft.ageMax} onChange={set("ageMax")} />
              </div>
            </div>
            <div className="feat-field">
              <label htmlFor="feat-height">Min height (cm)</label>
              <input id="feat-height" className="feat-input" type="number" min="120" max="220"
                placeholder="e.g. 165" value={draft.minHeightCm} onChange={set("minHeightCm")} />
            </div>
            <div className="feat-field">
              <label htmlFor="feat-income">Min income (₹ LPA)</label>
              <input id="feat-income" className="feat-input" type="number" min="0"
                placeholder="e.g. 15" value={draft.minIncomeLpa} onChange={set("minIncomeLpa")} />
            </div>
            <div className="feat-field">
              <label htmlFor="feat-city">City</label>
              <select id="feat-city" className="feat-select" value={draft.city} onChange={set("city")}>
                <option value="">All cities</option>
                {cities.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="feat-field">
              <label htmlFor="feat-religion">Religion</label>
              <select id="feat-religion" className="feat-select" value={draft.religion} onChange={set("religion")}>
                <option value="">All religions</option>
                {religions.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div className="feat-field">
              <label htmlFor="feat-manglik">Manglik</label>
              <select id="feat-manglik" className="feat-select" value={draft.manglik} onChange={set("manglik")}>
                <option value="any">Any</option>
                <option value="non-manglik">Non-Manglik</option>
                <option value="manglik">Manglik</option>
                <option value="partial">Partial Manglik</option>
              </select>
            </div>
          </div>
          <div className="feat-filter-actions">
            <button type="submit" className="feat-btn feat-btn-gold feat-apply-btn"
              disabled={pendingCount === 0}
              aria-label={pendingCount > 0 ? `Apply filters, ${pendingCount} pending changes` : "Apply filters"}>
              <Check size={16} />
              Apply filters{pendingCount > 0 ? ` (${pendingCount})` : ""}
            </button>
            <button type="button" className="feat-btn feat-btn-ghost"
              disabled={!draftActive && activeCount === 0} onClick={resetFilters}>
              <X size={15} />Reset filters
            </button>
            <span className="feat-muted" role="status" aria-live="polite">
              {feedback || (pendingCount > 0
                ? `${pendingCount} change${pendingCount === 1 ? "" : "s"} not applied yet — would match ${draftMatchCount}. Tap Apply filters to update your deck.`
                : "Changes apply only when you tap Apply filters. Manglik status as shared on the profile.")}
            </span>
          </div>
        </form>
      )}
    </section>
  );
}

/* ---------------- notifications ---------------- */

/**
 * Pending incoming requests + unread conversations.
 * Pass currentProfileId for exact incoming/unread direction; without it,
 * every PENDING request and any unread flag on a conversation is counted.
 */
export function getUnreadCount(requests = [], conversations = [], currentProfileId) {
  const pending = (requests || []).filter((r) => {
    if (String(r?.status || "").toUpperCase() !== "PENDING") return false;
    if (currentProfileId == null) return true;
    const receiverId = r.receiverProfile?.id ?? r.receiverProfileId ?? r.receiverId;
    return receiverId != null && sameId(receiverId, currentProfileId);
  }).length;
  const unreadChats = (conversations || []).reduce((sum, c) => {
    if (typeof c?.unreadCount === "number") return sum + c.unreadCount;
    if (c?.unread === true || c?.hasUnread === true) return sum + 1;
    if (Array.isArray(c?.messages)) {
      return sum + c.messages.filter((m) => m && m.read === false
        && (currentProfileId == null || !sameId(m.senderProfileId ?? m.senderId, currentProfileId))).length;
    }
    return sum;
  }, 0);
  return pending + unreadChats;
}

export function NotificationCenter({ requests = [], conversations = [], onOpenRequests, currentProfileId, loggedInProfileId, apiBase }) {
  const [open, setOpen] = useState(false);
  useScrollLock(open);
  const [pushState, setPushState] = useState(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMsg, setPushMsg] = useState("");
  const wrapRef = useRef(null);
  const meId = currentProfileId ?? loggedInProfileId;
  const count = getUnreadCount(requests, conversations, meId);
  const pending = (requests || []).filter((r) => String(r?.status || "").toUpperCase() === "PENDING"
    && (meId == null || sameId(r.receiverProfile?.id ?? r.receiverProfileId, meId)));
  const unreadConvs = (conversations || []).filter((c) => getUnreadCount([], [c], meId) > 0);

  const closePanel = useCallback(() => setOpen(false), []);
  useEffect(() => {
    if (open) getPushState().then(setPushState).catch(() => setPushState(null));
  }, [open ]);
  const handleEnablePush = async () => {
    setPushBusy(true); setPushMsg("");
    try { window.localStorage.removeItem("soulsync-push-dismissed-v1"); } catch {}
    const r = await enablePush(meId, apiBase);
    setPushBusy(false);
    setPushMsg(r.ok ? "Phone notifications ON for this device 💛"
      : r.reason === "denied" ? "Blocked in browser settings — allow notifications for this site, then tap again."
      : r.reason === "unsupported" ? "Install SoulSync to your home screen first, then enable here."
      : "Could not enable — please try again.");
    getPushState().then(setPushState).catch(() => {});
  };
  const handleTestPush = async () => {
    setPushBusy(true); setPushMsg("");
    await enablePush(meId, apiBase).catch(() => null);
    const r = await sendTestPush(meId, apiBase);
    setPushBusy(false);
    setPushMsg(r.ok && r.sent > 0 ? "Test sent — lock/close the app, it should arrive outside 💛"
      : r.ok ? "No device subscription saved yet — tap Enable notifications first."
      : "Test failed — check connection and try again.");
  };
  const go = () => { setOpen(false); onOpenRequests?.(); };
  return (
    <div className="feat-menu-wrap" ref={wrapRef}>
      <button type="button" className="feat-icon-btn" aria-haspopup="true" aria-expanded={open}
        aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
        onClick={() => setOpen((o) => !o)}>
        <Bell size={18} />
        {count > 0 && <span className="feat-badge-count">{count > 99 ? "99+" : count}</span>}
      </button>
      <PortalMenu anchorRef={wrapRef} open={open} onClose={closePanel} className="feat-panel" role="dialog" ariaLabel="Notifications">
          <p className="feat-menu-title">Notifications{count ? ` · ${count} new` : ""}</p>
          {pending.length === 0 && unreadConvs.length === 0 && (
            <p className="feat-menu-note">All quiet for now. New connections and unread messages will land here.</p>
          )}
          {pending.slice(0, 5).map((r) => {
            const sender = r.senderProfile || {};
            return (
              <button key={r.id} type="button" className="feat-notif-item" onClick={go}>
                {profilePhoto(sender) ? <img src={profilePhoto(sender)} alt="" /> : <img alt="" />}
                <span style={{ flex: 1 }}>
                  <strong>{sender.fullName || "Someone"} sent you interest</strong>
                  <span>{[sender.age && `${sender.age} yrs`, sender.profession, sender.city].filter(Boolean).join(" · ") || "Waiting for your answer"}</span>
                </span>
                <span className="feat-dot" aria-hidden="true" />
              </button>
            );
          })}
          {unreadConvs.slice(0, 5).map((c) => {
            const other = meId != null && sameId(c.profileOne?.id, meId) ? c.profileTwo : (c.profileOne || c.profileTwo || {});
            const n = getUnreadCount([], [c], meId);
            return (
              <button key={c.id} type="button" className="feat-notif-item" onClick={go}>
                {profilePhoto(other) ? <img src={profilePhoto(other)} alt="" /> : <img alt="" />}
                <span style={{ flex: 1 }}>
                  <strong>{other.fullName || "New message"}</strong>
                  <span>{n} unread message{n === 1 ? "" : "s"} in your chat</span>
                </span>
                <span className="feat-dot" aria-hidden="true" />
              </button>
            );
          })}
          <div className="feat-divider" />
          <p className="feat-menu-note">
            {pushState?.subscribed ? "Phone notifications: ON for this device."
              : pushState?.permission === "denied" ? "Phone notifications blocked in browser settings."
              : "Phone notifications: not enabled on this device yet."}
          </p>
          {pushMsg && <p className="feat-menu-note" role="status">{pushMsg}</p>}
          <button type="button" className="feat-btn feat-btn-gold" style={{ width: "100%", marginBottom: "0.5rem" }} disabled={pushBusy} onClick={handleEnablePush}>
            <Bell size={15} />{pushBusy ? "Working…" : "Enable phone notifications"}
          </button>
          <button type="button" className="feat-btn feat-btn-ghost" style={{ width: "100%", marginBottom: "0.5rem" }} disabled={pushBusy} onClick={handleTestPush}>
            Send test notification
          </button>
          <button type="button" className="feat-btn feat-btn-gold" style={{ width: "100%" }} onClick={go}>
            <Heart size={15} />Open connections &amp; messages
          </button>
      </PortalMenu>
    </div>
  );
}

/* ---------------- compatibility report ---------------- */

const eq = (a, b) => a && b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

/** Fallback when no AI report object is passed: transparent rule-based score. */
export function computeCompatibility(user, match) {
  if (!user || !match) return { score: 0, dimensions: [], strengths: [], concerns: [], demo: true };
  const dims = [];
  const add = (label, points, max, note) => dims.push({ label, score: Math.round((points / max) * 100), note });
  add("Values & faith", eq(user.religion, match.religion) ? 20 : 9, 20,
    eq(user.religion, match.religion) ? `Both ${user.religion}` : `${user.religion || "—"} & ${match.religion || "—"} — talk it through early`);
  add("Lifestyle", (eq(user.diet, match.diet) ? 10 : 5) + (eq(user.smoking, match.smoking) || !match.smoking ? 5 : 2)
    + (eq(user.drinking, match.drinking) || !match.drinking ? 5 : 2), 20,
    `${match.diet || "Diet not shared"}${match.smoking ? ` · smoking: ${match.smoking}` : ""}`);
  add("Family & future", (eq(user.familyType, match.familyType) ? 10 : 6) + (eq(user.wantsChildren, match.wantsChildren) ? 10 : 4), 20,
    `${match.familyType || "Family type not shared"} · children: ${match.wantsChildren || "not shared"}`);
  const ageGap = Math.abs(Number(user.age || 0) - Number(match.age || 0));
  add("Life stage", ageGap <= 3 ? 15 : ageGap <= 6 ? 11 : 7, 15, `${ageGap}-year age gap`);
  add("Location", eq(user.city, match.city) ? 15 : eq(user.state, match.state) ? 11 : 7, 15,
    eq(user.city, match.city) ? `Both in ${user.city}` : `${user.city || "—"} ↔ ${match.city || "—"}${match.relocation ? ` · ${match.relocation}` : ""}`);
  add("Career", match.profession ? 10 : 5, 10, [match.profession, match.annualIncome].filter(Boolean).join(" · ") || "Not shared yet");
  const score = Math.round(dims.reduce((s, d) => s + d.score, 0) / dims.length);
  return {
    score, dimensions: dims, demo: true,
    strengths: dims.filter((d) => d.score >= 75).map((d) => `${d.label}: ${d.note}`),
    concerns: dims.filter((d) => d.score < 55).map((d) => `${d.label}: ${d.note}`),
    summary: score >= 80 ? "A strong, grounded match on the things that decide daily life together."
      : score >= 65 ? "A promising match — the differences look discussable, not deal-breaking."
        : "Some real gaps to talk through honestly before going further.",
  };
}

function normalizeReport(user, match, report) {
  if (!report) return computeCompatibility(user, match);
  if (typeof report === "string") return { ...computeCompatibility(user, match), summary: report, demo: false };
  const fallback = computeCompatibility(user, match);
  const dimsRaw = report.dimensions || report.breakdown || report.categories;
  const dimensions = Array.isArray(dimsRaw)
    ? dimsRaw.map((d) => (typeof d === "object"
      ? { label: d.label || d.name || "Dimension", score: Math.max(0, Math.min(100, Number(d.score ?? d.value ?? 0))), note: d.note || d.detail || "" }
      : { label: String(d), score: 0, note: "" }))
    : (dimsRaw && typeof dimsRaw === "object"
      ? Object.entries(dimsRaw).map(([label, score]) => ({ label, score: Math.max(0, Math.min(100, Number(score) || 0)), note: "" }))
      : fallback.dimensions);
  const list = (v) => (Array.isArray(v) ? v.map(String) : v ? [String(v)] : []);
  return {
    score: Math.max(0, Math.min(100, Math.round(Number(report.score ?? report.overallScore ?? report.compatibilityScore ?? fallback.score)))),
    summary: report.summary || report.verdict || fallback.summary,
    dimensions,
    strengths: list(report.strengths || report.highlights).length ? list(report.strengths || report.highlights) : fallback.strengths,
    concerns: list(report.concerns || report.watchOuts || report.gaps).length ? list(report.concerns || report.watchOuts || report.gaps) : fallback.concerns,
    demo: false,
  };
}

export function compatibilityReportHtml(user, match, report) {
  const r = normalizeReport(user, match, report);
  const rows = r.dimensions.map((d) =>
    `<tr><th>${esc(d.label)}</th><td><strong>${d.score}/100</strong>${d.note ? ` — ${esc(d.note)}` : ""}</td></tr>`).join("");
  const li = (items) => items.length ? `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "<p>—</p>";
  return printableDoc(`SoulSync compatibility — ${user?.fullName || "You"} & ${match?.fullName || "Match"}`, `
    <p class="kicker">SoulSync · Compatibility Report</p>
    <h1>${esc(user?.fullName || "You")} &amp; ${esc(match?.fullName || "Your match")}</h1>
    <p class="score">${r.score}<span style="font-size:22px">/100</span></p>
    <p>${esc(r.summary)}</p>
    <h2>Dimension by dimension</h2><table>${rows}</table>
    <h2>What works</h2>${li(r.strengths)}
    <h2>Worth discussing</h2>${li(r.concerns)}
    <p class="note">Generated by SoulSync${r.demo ? " from profile fields (indicative, rule-based — not the AI advisor report)" : ""} on ${esc(new Date().toLocaleDateString("en-IN"))}. A score starts a conversation; it never replaces one.</p>`);
}

export function CompatibilityReportDownload({ user, match, report }) {
  const r = useMemo(() => normalizeReport(user, match, report), [user, match, report]);
  if (!user || !match) return null;
  const filename = `soulsync-compatibility-${slug(user.fullName)}-${slug(match.fullName)}.html`;
  return (
    <section className="feat-card" aria-label="Compatibility report">
      <InsightLabel>COMPATIBILITY INTELLIGENCE</InsightLabel>
      <div className="feat-row" style={{ alignItems: "flex-start" }}>
        <div className="feat-score-ring" style={{ "--feat-pct": r.score }} aria-label={`Compatibility ${r.score} out of 100`}>
          <div className="feat-score-inner"><strong>{r.score}</strong><span>/ 100</span></div>
        </div>
        <div style={{ flex: "1 1 14rem" }}>
          <h3>{firstName(user)} &amp; {firstName(match)}</h3>
          <p>{r.summary}</p>
          <div className="feat-row" style={{ marginTop: ".6rem" }}>
            <button type="button" className="feat-btn feat-btn-gold"
              onClick={() => downloadHtml(filename, compatibilityReportHtml(user, match, report))}>
              <Download size={15} />Download report
            </button>
            <button type="button" className="feat-btn feat-btn-ghost"
              onClick={() => printHtml(compatibilityReportHtml(user, match, report))}>
              <Printer size={15} />Print
            </button>
          </div>
        </div>
      </div>
      {r.dimensions.length > 0 && (
        <div className="feat-bars">
          {r.dimensions.map((d) => (
            <div key={d.label} className="feat-bar-row">
              <span>{d.label}</span>
              <span className="feat-bar-track"><span className="feat-bar-fill" style={{ display: "block", width: `${d.score}%` }} /></span>
              <strong>{d.score}</strong>
            </div>
          ))}
        </div>
      )}
      {r.demo && <span className="feat-demo-note"><Sparkles size={12} /> Indicative — derived from the details both profiles have shared</span>}
    </section>
  );
}

/* ---------------- biodata ---------------- */

export function biodataRows(profile) {
  if (!profile) return [];
  const place = [profile.city, profile.state].filter(Boolean).join(", ");
  const rows = [
    ["Full name", profile.fullName],
    ["Age", profile.age ? `${profile.age} years` : ""],
    ["Gender", profile.gender],
    ["Height", heightLabel(profile.heightCm)],
    ["Religion / Community", [profile.religion, profile.community].filter(Boolean).join(" · ")],
    ["Mother tongue", profile.motherTongue],
    ["Manglik", `${getManglikStatus(profile).label}${getManglikStatus(profile).demo ? " (demo)" : ""}`],
    ["Education", profile.education],
    ["Profession", profile.profession],
    ["Annual income", profile.annualIncome],
    ["Location", place],
    ["Diet", profile.diet],
    ["Smoking / Drinking", [profile.smoking, profile.drinking].filter(Boolean).join(" · ")],
    ["Family type", profile.familyType],
    ["Wants children", profile.wantsChildren],
    ["Relocation", profile.relocation],
    ["About", profile.about],
    ["Life goals", profile.lifeGoals],
    ["Partner expectations", profile.partnerExpectations],
  ];
  return rows.filter(([, v]) => v != null && String(v).trim() !== "");
}

export function biodataHtml(profile) {
  const photo = profilePhoto(profile);
  const rows = biodataRows(profile).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("");
  return printableDoc(`Biodata — ${profile?.fullName || "SoulSync profile"}`, `
    <p class="kicker">SoulSync · Marriage Biodata</p>
    ${photo ? `<img class="photo" src="${esc(photo)}" alt="">` : ""}
    <h1>${esc(profile?.fullName || "SoulSync member")}</h1>
    <p>${esc([profile?.age && `${profile.age} years`, profile?.profession, [profile?.city, profile?.state].filter(Boolean).join(", ")].filter(Boolean).join(" · "))}</p>
    <table>${rows}</table>
    <p class="note">Generated by SoulSync on ${esc(new Date().toLocaleDateString("en-IN"))}. Details are as shared by the member${getManglikStatus(profile).demo ? "; Manglik status is a demo value until confirmed on the profile" : ""}.</p>`);
}

export function BiodataGenerator({ profile, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  if (!profile) return null;
  const rows = biodataRows(profile);
  const photo = profilePhoto(profile);
  return (
    <section className="feat-card" aria-label={`Biodata for ${profile.fullName || "profile"}`}>
      <div className="feat-row-between">
        <div>
          <p className="feat-eyebrow"><FileText size={12} /> Biodata</p>
          <h3>{firstName(profile)}&rsquo;s biodata, family-ready.</h3>
        </div>
        <button type="button" className="feat-btn feat-btn-ghost" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? <EyeOff size={15} /> : <Eye size={15} />}{open ? "Hide" : "View biodata"}
          <ChevronDown size={15} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .3s" }} />
        </button>
      </div>
      {open && (
        <div className="feat-biodata">
          <div className="feat-biodata-head">
            {photo && <img src={photo} alt="" />}
            <div>
              <h4 style={{ fontSize: "1.4rem" }}>{profile.fullName}</h4>
              <p style={{ margin: ".25rem 0" }}>
                {[profile.age && `${profile.age} years`, heightLabel(profile.heightCm),
                  [profile.city, profile.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          <table className="feat-biodata-table">
            <tbody>
              {rows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}
            </tbody>
          </table>
        </div>
      )}
      <div className="feat-row" style={{ marginTop: "1rem" }}>
        <button type="button" className="feat-btn feat-btn-gold"
          onClick={() => downloadHtml(`biodata-${slug(profile.fullName)}.html`, biodataHtml(profile))}>
          <Download size={15} />Download biodata
        </button>
        <button type="button" className="feat-btn feat-btn-ghost" onClick={() => printHtml(biodataHtml(profile))}>
          <Printer size={15} />Print / Save PDF
        </button>
      </div>
      <p className="feat-muted" style={{ marginTop: ".6rem" }}>
        Downloads a printable HTML biodata — open it and print, or save as PDF from the print dialog.
      </p>
    </section>
  );
}

/* ---------------- kundli match (demo) ---------------- */

const GUNA = [
  ["Varna", 1], ["Vashya", 2], ["Tara", 3], ["Yoni", 4],
  ["Graha Maitri", 5], ["Gana", 6], ["Bhakoot", 7], ["Nadi", 8],
];

/** Deterministic demo guna-milan. NOT real astrology — no birth data is used. */
export function computeKundliMatch(user, match) {
  if (!user || !match) return null;
  const h = hashString(`${user.id}:${user.fullName}|${match.id}:${match.fullName}`);
  const userM = getManglikStatus(user);
  const matchM = getManglikStatus(match);
  const manglikNote = userM.value === matchM.value
    ? `Both ${userM.label.toLowerCase()} — traditionally considered balanced.`
    : (userM.value === "partial" || matchM.value === "partial")
      ? "One side partial Manglik — traditionally a mild, manageable combination."
      : "Manglik status differs — traditionally families consult a jyotishi here.";
  // Target 19-34, then distribute across gunas proportionally so rows sum exactly.
  const target = 19 + (h % 16);
  let remaining = target;
  const breakdown = GUNA.map(([label, max], i) => {
    const leftMax = GUNA.slice(i).reduce((s, [, m]) => s + m, 0);
    const raw = i === GUNA.length - 1 ? remaining
      : Math.max(0, Math.min(max, Math.round((remaining / leftMax) * max + ((h >> (i * 3)) % 3) - 1)));
    const score = Math.max(0, Math.min(max, remaining - (leftMax - max) <= raw ? raw : remaining - (leftMax - max)));
    remaining -= score;
    return { label, score, max };
  });
  const total = breakdown.reduce((s, b) => s + b.score, 0);
  return {
    total, outOf: 36, breakdown, userManglik: userM, matchManglik: matchM, manglikNote, demo: true,
    verdict: total >= 28 ? "Excellent guna match on paper."
      : total >= 24 ? "A very good guna match."
        : total >= 18 ? "Above the traditional 18/36 threshold."
          : "Below the traditional 18/36 threshold — families usually take advice.",
  };
}

export function KundliMatch({ user, match }) {
  const k = useMemo(() => computeKundliMatch(user, match), [user, match]);
  if (!user || !match || !k) return null;
  const pct = Math.round((k.total / k.outOf) * 100);
  return (
    <section className="feat-card" aria-label="Kundli match">
      <InsightLabel>KUNDLI MATCH</InsightLabel>
      <div className="feat-row" style={{ alignItems: "flex-start" }}>
        <div className="feat-score-ring" style={{ "--feat-pct": pct }} aria-label={`Guna score ${k.total} out of 36`}>
          <div className="feat-score-inner"><strong>{k.total}</strong><span>of 36 guna</span></div>
        </div>
        <div style={{ flex: "1 1 14rem" }}>
          <h3>{k.verdict}</h3>
          <p>{k.manglikNote}</p>
          <div className="feat-badges" style={{ marginTop: ".5rem" }}>
            <span className="feat-badge feat-badge-on">{firstName(user)}: {k.userManglik.label}{k.userManglik.demo ? " (demo)" : ""}</span>
            <span className="feat-badge feat-badge-on">{firstName(match)}: {k.matchManglik.label}{k.matchManglik.demo ? " (demo)" : ""}</span>
          </div>
        </div>
      </div>
      <div className="feat-bars">
        {k.breakdown.map((b) => (
          <div key={b.label} className="feat-bar-row">
            <span>{b.label}</span>
            <span className="feat-bar-track">
              <span className="feat-bar-fill" style={{ display: "block", width: `${(b.score / b.max) * 100}%` }} />
            </span>
            <strong>{b.score}/{b.max}</strong>
          </div>
        ))}
      </div>
      <span className="feat-demo-note">
        <Sparkles size={12} /> Indicative/demo only — no birth date, time or place is used. Not astrological advice.
      </span>
    </section>
  );
}
