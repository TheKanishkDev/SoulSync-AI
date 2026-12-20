import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Heart,
  MessageCircle,
  Moon,
  Quote,
  Sparkles,
  Sun,
  X,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* SoulSync 2.0 — presentational components.                           */
/* Styling lives in a separate stylesheet; every class is ss2-*.       */
/* No new dependencies: React + lucide-react only.                     */
/* ------------------------------------------------------------------ */

const THEME_STORAGE_KEY = "soulsync-theme";

/* ------------------------------ helpers ------------------------------ */

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function toNumber(value) {
  if (isFiniteNumber(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(/%$/, ""));
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function firstName(name) {
  if (typeof name !== "string") return "";
  return name.trim().split(/\s+/)[0] || "";
}

function normalizeText(value) {
  return typeof value === "string"
    ? value.trim().toLowerCase().replace(/\s+/g, " ")
    : "";
}

/** Accepts an array, a comma/semicolon/pipe separated string, or null. */
function normalizeList(value) {
  let raw = [];
  if (Array.isArray(value)) raw = value;
  else if (typeof value === "string") raw = value.split(/[,;|]/);
  else if (value != null && typeof value === "object") raw = Object.values(value);

  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const text =
      typeof item === "string"
        ? item.trim()
        : item && typeof item === "object"
          ? String(item.name || item.label || item.title || "").trim()
          : "";
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out;
}

function listFrom(person, keys) {
  if (!person || typeof person !== "object") return [];
  for (const key of keys) {
    const list = normalizeList(person[key]);
    if (list.length) return list;
  }
  return [];
}

function fieldFrom(person, keys) {
  if (!person || typeof person !== "object") return "";
  for (const key of keys) {
    const value = person[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (isFiniteNumber(value)) return String(value);
    if (typeof value === "boolean") return value ? "yes" : "no";
  }
  return "";
}

function sharedItems(a, b) {
  const bKeys = new Set(b.map((item) => item.toLowerCase()));
  return a.filter((item) => bKeys.has(item.toLowerCase()));
}

/** Deterministic 0..1 from a string — same input, same output, every render. */
function seededUnit(seed) {
  let hash = 0x811c9dc5;
  const text = String(seed || "soulsync");
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0x5bd1e995);
  hash ^= hash >>> 15;
  return (hash >>> 0) / 4294967295;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

/* --------------------------- InsightLabel ---------------------------- */

/**
 * Small eyebrow label. Defaults to "SOULSYNC INSIGHT".
 * Props: { children?, className? }
 */
export function InsightLabel({ children, className = "" }) {
  return (
    <span className={`ss2-insight-label ${className}`.trim()}>
      <Sparkles className="ss2-insight-label-icon" size={12} aria-hidden="true" />
      <span className="ss2-insight-label-text">{children || "SOULSYNC INSIGHT"}</span>
    </span>
  );
}

/* ------------------------ IntelligenceNetwork ------------------------ */

/**
 * Elegant ambient canvas: many tiny points drift, two compatible points
 * converge and a subtle connection line forms, then the cycle loops gently.
 * - prefers-reduced-motion: one static aligned frame, no animation.
 * - Pauses when offscreen (IntersectionObserver) or tab hidden.
 * - devicePixelRatio capped at 2. Full cleanup on unmount.
 * Props: { className? }  (purely decorative — aria-hidden)
 */
export function IntelligenceNetwork({ className = "" }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return undefined;
    const wrap = canvas.parentElement;
    const ctx = canvas.getContext("2d");
    if (!wrap || !ctx) return undefined;

    const CYCLE_MS = 9000;
    const motionQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;

    let destroyed = false;
    let reduced = Boolean(motionQuery && motionQuery.matches);
    let visible = true;
    let rafId = 0;
    let running = false;
    let elapsed = 0;
    let lastFrame = 0;
    let width = 0;
    let height = 0;
    let points = [];
    let pairs = [];

    function palette() {
      const light =
        typeof document !== "undefined" &&
        document.documentElement.dataset.theme === "light";
      return light
        ? {
            point: "122, 74, 96",
            gold: "176, 124, 52",
            line: "150, 104, 124",
            hero: "190, 74, 104",
            core: "255, 250, 248",
          }
        : {
            point: "255, 205, 218",
            gold: "240, 198, 132",
            line: "235, 170, 190",
            hero: "255, 150, 178",
            core: "255, 246, 248",
          };
    }

    function build() {
      const rect = wrap.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));
      if (nextWidth === width && nextHeight === height && points.length) return;
      width = nextWidth;
      height = nextHeight;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = clamp(Math.round((width * height) / 9000), 56, 130);
      const rng = mulberry32(20261220);
      points = Array.from({ length: count }, () => ({
        x: rng() * width,
        y: rng() * height,
        r: 0.6 + rng() * 1.4,
        phase: rng() * Math.PI * 2,
        speed: 0.18 + rng() * 0.45,
        depth: 0.35 + rng() * 0.65,
        warm: rng() > 0.82,
      }));

      const threshold = Math.min(118, Math.max(64, width * 0.16));
      pairs = [];
      for (let i = 0; i < points.length; i += 1) {
        for (let j = i + 1; j < points.length; j += 1) {
          const dx = points[i].x - points[j].x;
          const dy = points[i].y - points[j].y;
          const dist = Math.hypot(dx, dy);
          if (dist < threshold) pairs.push({ i, j, strength: 1 - dist / threshold });
        }
      }
    }

    function draw(progress, staticFrame) {
      if (!width || !height) return;
      const colors = palette();
      const t = staticFrame ? 0 : elapsed / 1000;
      ctx.clearRect(0, 0, width, height);

      const positions = points.map((p) => ({
        x: p.x + (staticFrame ? 0 : Math.sin(t * p.speed + p.phase) * 6 * p.depth),
        y: p.y + (staticFrame ? 0 : Math.cos(t * p.speed * 0.85 + p.phase) * 5 * p.depth),
      }));

      ctx.lineWidth = 1;
      for (const pair of pairs) {
        const a = positions[pair.i];
        const b = positions[pair.j];
        ctx.strokeStyle = `rgba(${colors.line}, ${(pair.strength * 0.1).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      points.forEach((p, index) => {
        const twinkle = staticFrame
          ? 0.85
          : 0.72 + 0.28 * Math.sin(t * (0.6 + p.speed) + p.phase * 2);
        const alpha = (0.16 + 0.5 * p.depth) * twinkle;
        ctx.fillStyle = `rgba(${p.warm ? colors.gold : colors.point}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(positions[index].x, positions[index].y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });

      /* The two compatible points. */
      const converge = easeInOutCubic(smoothstep(0.12, 0.52, progress));
      const separate = easeInOutCubic(smoothstep(0.86, 1, progress));
      const k = converge * (1 - separate);
      const lineAlpha =
        smoothstep(0.38, 0.58, progress) * (1 - smoothstep(0.84, 0.97, progress));

      const cx = width / 2;
      const cy = height / 2;
      const offset = clamp(Math.min(width, height) * 0.035, 10, 18);
      const bob = staticFrame ? 0 : Math.sin(t * 0.9) * 2.5;
      const startA = { x: width * 0.22, y: height * 0.62 };
      const startB = { x: width * 0.78, y: height * 0.38 };
      const endA = { x: cx - offset, y: cy + offset * 0.4 + bob };
      const endB = { x: cx + offset, y: cy - offset * 0.4 - bob };
      const heroA = {
        x: startA.x + (endA.x - startA.x) * k,
        y: startA.y + (endA.y - startA.y) * k,
      };
      const heroB = {
        x: startB.x + (endB.x - startB.x) * k,
        y: startB.y + (endB.y - startB.y) * k,
      };

      if (lineAlpha > 0.01) {
        const glowRadius = clamp(Math.min(width, height) * 0.22, 34, 72);
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowRadius);
        glow.addColorStop(0, `rgba(${colors.hero}, ${(0.16 * lineAlpha).toFixed(3)})`);
        glow.addColorStop(1, `rgba(${colors.hero}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        const gradient = ctx.createLinearGradient(heroA.x, heroA.y, heroB.x, heroB.y);
        gradient.addColorStop(0, `rgba(${colors.gold}, ${(0.75 * lineAlpha).toFixed(3)})`);
        gradient.addColorStop(1, `rgba(${colors.hero}, ${(0.85 * lineAlpha).toFixed(3)})`);
        ctx.save();
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 1.2;
        ctx.shadowColor = `rgba(${colors.hero}, 0.55)`;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(heroA.x, heroA.y);
        ctx.lineTo(heroB.x, heroB.y);
        ctx.stroke();
        ctx.restore();

        const pulse = staticFrame ? 0.5 : (elapsed % 2400) / 2400;
        const pulseX = heroA.x + (heroB.x - heroA.x) * pulse;
        const pulseY = heroA.y + (heroB.y - heroA.y) * pulse;
        ctx.fillStyle = `rgba(${colors.core}, ${(0.8 * lineAlpha * Math.sin(pulse * Math.PI)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pulseX, pulseY, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const hero of [heroA, heroB]) {
        ctx.fillStyle = `rgba(${colors.hero}, 0.16)`;
        ctx.beginPath();
        ctx.arc(hero.x, hero.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(${colors.core}, 0.95)`;
        ctx.beginPath();
        ctx.arc(hero.x, hero.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${colors.hero}, 0.8)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(hero.x, hero.y, 4.4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    function frame(now) {
      if (destroyed || !running) return;
      const dt = lastFrame ? Math.min(now - lastFrame, 50) : 16;
      lastFrame = now;
      elapsed += dt;
      draw((elapsed % CYCLE_MS) / CYCLE_MS, false);
      rafId = window.requestAnimationFrame(frame);
    }

    function updateRunning() {
      const modalOpen = document.body?.classList.contains("modal-scroll-locked");
      const shouldRun = !reduced && visible && !document.hidden && !destroyed && !modalOpen;
      if (shouldRun && !running) {
        running = true;
        lastFrame = 0;
        rafId = window.requestAnimationFrame(frame);
      } else if (!shouldRun && running) {
        running = false;
        window.cancelAnimationFrame(rafId);
      }
    }

    function drawStatic() {
      build();
      draw(0.68, true); // aligned moment, held still
    }

    build();
    if (reduced) drawStatic();
    else updateRunning();

    let resizeObserver = null;
    let resizeRaf = 0;
    const onResize = () => {
      window.cancelAnimationFrame(resizeRaf);
      resizeRaf = window.requestAnimationFrame(() => {
        if (destroyed) return;
        build();
        if (reduced) draw(0.68, true);
      });
    };
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(wrap);
    } else {
      window.addEventListener("resize", onResize);
    }

    let intersectionObserver = null;
    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          visible = entries.some((entry) => entry.isIntersecting);
          updateRunning();
        },
        { threshold: 0.02 },
      );
      intersectionObserver.observe(wrap);
    }

    const onVisibility = () => updateRunning();
    document.addEventListener("visibilitychange", onVisibility);

    /* Pause rAF entirely while any modal is open (popup lag fix):
       background canvas must not repaint behind the genie. */
    let modalObserver = null;
    if (typeof MutationObserver !== "undefined" && document.body) {
      modalObserver = new MutationObserver(() => updateRunning());
      modalObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }

    const onMotionChange = (event) => {
      reduced = Boolean(event.matches);
      if (reduced) {
        updateRunning();
        drawStatic();
      } else {
        updateRunning();
      }
    };
    if (motionQuery) {
      if (typeof motionQuery.addEventListener === "function") {
        motionQuery.addEventListener("change", onMotionChange);
      } else if (typeof motionQuery.addListener === "function") {
        motionQuery.addListener(onMotionChange);
      }
    }

    let themeObserver = null;
    if (typeof MutationObserver !== "undefined") {
      themeObserver = new MutationObserver(() => {
        if (reduced && !destroyed) draw(0.68, true);
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });
    }

    return () => {
      destroyed = true;
      running = false;
      window.cancelAnimationFrame(rafId);
      window.cancelAnimationFrame(resizeRaf);
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener("resize", onResize);
      if (intersectionObserver) intersectionObserver.disconnect();
      if (themeObserver) themeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      if (modalObserver) modalObserver.disconnect();
      if (motionQuery) {
        if (typeof motionQuery.removeEventListener === "function") {
          motionQuery.removeEventListener("change", onMotionChange);
        } else if (typeof motionQuery.removeListener === "function") {
          motionQuery.removeListener(onMotionChange);
        }
      }
    };
  }, []);

  return (
    <div className={`ss2-network ${className}`.trim()} aria-hidden="true">
      <canvas ref={canvasRef} className="ss2-network-canvas" />
    </div>
  );
}

/* --------------------- CompatibilityIntelligence --------------------- */

const DIMENSION_DEFS = [
  { label: "Personality", key: "personality" },
  { label: "Life Goals", key: "lifeGoals" },
  { label: "Communication", key: "communication" },
  { label: "Lifestyle", key: "lifestyle" },
  { label: "Values", key: "values" },
];

function reportDimensionValue(report, def) {
  if (!report || typeof report !== "object") return null;
  const sources = [report.dimensions, report.breakdown, report.bars, report];
  for (const source of sources) {
    if (!source || typeof source !== "object") continue;
    if (Array.isArray(source)) {
      const entry = source.find((item) => {
        if (!item || typeof item !== "object") return false;
        const name = normalizeText(item.label || item.name || item.key || item.dimension);
        return name === def.label.toLowerCase() || name === def.key.toLowerCase();
      });
      if (entry) {
        const value = toNumber(entry.value ?? entry.score ?? entry.percent ?? entry.percentage);
        if (value !== null) return clamp(Math.round(value), 0, 100);
      }
    } else {
      const raw = source[def.key] ?? source[def.label] ?? source[def.label.toLowerCase()];
      if (raw != null) {
        const value =
          typeof raw === "object"
            ? toNumber(raw.value ?? raw.score ?? raw.percent ?? raw.percentage)
            : toNumber(raw);
        if (value !== null) return clamp(Math.round(value), 0, 100);
      }
    }
  }
  return null;
}

/** Score 45–96 from how many of the given fields match; null if no data. */
function fieldMatchSignal(me, profile, keyGroups) {
  let matches = 0;
  let compared = 0;
  for (const keys of keyGroups) {
    const mine = normalizeText(fieldFrom(me, keys));
    const theirs = normalizeText(fieldFrom(profile, keys));
    if (!mine || !theirs) continue;
    compared += 1;
    if (mine === theirs) matches += 1;
  }
  if (!compared) return null;
  return 52 + (matches / compared) * 44;
}

/** Score 50–97 from list overlap; null if either side shared nothing. */
function overlapSignal(listA, listB) {
  if (!listA.length || !listB.length) return null;
  const shared = sharedItems(listA, listB).length;
  const ratio = shared / Math.max(1, Math.min(listA.length, listB.length));
  return 50 + clamp(ratio, 0, 1) * 47;
}

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "want",
  "wants", "life", "good", "will", "into", "your", "mine", "their",
]);

function textOverlapSignal(textA, textB) {
  const tokens = (text) =>
    new Set(
      normalizeText(text)
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length > 3 && !STOPWORDS.has(word)),
    );
  const a = tokens(textA);
  const b = tokens(textB);
  if (!a.size || !b.size) return null;
  let shared = 0;
  a.forEach((word) => {
    if (b.has(word)) shared += 1;
  });
  return 52 + clamp(shared / Math.min(a.size, b.size), 0, 1) * 44;
}

function combineSignals(signals) {
  const usable = signals.filter((value) => value !== null && value !== undefined);
  if (!usable.length) return null;
  return usable.reduce((sum, value) => sum + value, 0) / usable.length;
}

function dimensionLevel(value) {
  if (value >= 85) return "Strong alignment";
  if (value >= 70) return "Good alignment";
  if (value >= 55) return "Some alignment";
  return "Worth exploring";
}

/**
 * Five-dimension compatibility view.
 * Props: { score?, profile, me, report?, className? }
 * Dimensions come from `report` when supplied; otherwise they are derived
 * deterministically from shared interests and matching profile fields
 * (stable across renders — no random values) and labelled indicative.
 */
export function CompatibilityIntelligence({ score, profile, me, report, className = "" }) {
  const safeProfile = profile && typeof profile === "object" ? profile : {};
  const safeMe = me && typeof me === "object" ? me : {};
  const [mounted, setMounted] = useState(false);

  const model = useMemo(() => {
    const myInterests = listFrom(safeMe, ["interests", "hobbies", "interest"]);
    const theirInterests = listFrom(safeProfile, ["interests", "hobbies", "interest"]);
    const sharedInterests = sharedItems(myInterests, theirInterests);
    const myValues = listFrom(safeMe, ["values", "coreValues"]);
    const theirValues = listFrom(safeProfile, ["values", "coreValues"]);
    const sharedValues = sharedItems(myValues, theirValues);

    const reportScore =
      report && typeof report === "object"
        ? toNumber(report.score ?? report.overallScore ?? report.compatibilityScore ?? report.overall)
        : null;
    const givenScore = toNumber(score);
    const anchor =
      givenScore !== null && givenScore > 0
        ? clamp(Math.round(givenScore), 0, 100)
        : reportScore !== null && reportScore > 0
          ? clamp(Math.round(reportScore), 0, 100)
          : clamp(
              Math.round(
                62 +
                  Math.min(sharedInterests.length, 4) * 4 +
                  Math.min(sharedValues.length, 3) * 3,
              ),
              58,
              92,
            );

    const signals = {
      personality: combineSignals([
        overlapSignal(myInterests, theirInterests),
        overlapSignal(
          listFrom(safeMe, ["personality", "traits", "personalityTraits"]),
          listFrom(safeProfile, ["personality", "traits", "personalityTraits"]),
        ),
        textOverlapSignal(fieldFrom(safeMe, ["about", "bio"]), fieldFrom(safeProfile, ["about", "bio"])),
      ]),
      lifeGoals: combineSignals([
        overlapSignal(
          listFrom(safeMe, ["lifeGoals", "goals"]),
          listFrom(safeProfile, ["lifeGoals", "goals"]),
        ),
        textOverlapSignal(
          fieldFrom(safeMe, ["lifeGoals", "goals", "partnerExpectations"]),
          fieldFrom(safeProfile, ["lifeGoals", "goals", "partnerExpectations"]),
        ),
        fieldMatchSignal(safeMe, safeProfile, [
          ["wantsChildren", "childrenPreference"],
          ["relocation", "willingToRelocate"],
          ["maritalStatus"],
        ]),
      ]),
      communication: combineSignals([
        fieldMatchSignal(safeMe, safeProfile, [
          ["motherTongue", "language", "primaryLanguage"],
          ["communicationStyle"],
        ]),
        overlapSignal(
          listFrom(safeMe, ["languages", "languagesKnown"]),
          listFrom(safeProfile, ["languages", "languagesKnown"]),
        ),
      ]),
      lifestyle: combineSignals([
        fieldMatchSignal(safeMe, safeProfile, [
          ["diet", "dietaryPreference"],
          ["smoking"],
          ["drinking"],
          ["city"],
          ["state"],
          ["familyType"],
        ]),
        overlapSignal(myInterests, theirInterests),
      ]),
      values: combineSignals([
        overlapSignal(myValues, theirValues),
        fieldMatchSignal(safeMe, safeProfile, [
          ["religion"],
          ["community"],
          ["familyType"],
          ["manglikStatus", "manglik"],
        ]),
      ]),
    };

    const seedBase = [
      safeMe.id || safeMe.fullName || safeMe.name || "me",
      safeProfile.id || safeProfile.fullName || safeProfile.name || "profile",
    ].join("|");

    let anyDerived = false;
    const dimensions = DIMENSION_DEFS.map((def) => {
      const fromReport = reportDimensionValue(report, def);
      if (fromReport !== null) {
        return { ...def, value: fromReport, derived: false };
      }
      anyDerived = true;
      const jitter = (seededUnit(`${seedBase}|${def.key}`) - 0.5) * 8;
      const signal = signals[def.key];
      const raw =
        signal === null
          ? anchor - 2 + jitter
          : anchor * 0.55 + signal * 0.45 + jitter * 0.5;
      return { ...def, value: clamp(Math.round(raw), 38, 98), derived: true };
    });

    let why = "";
    if (report && typeof report === "object") {
      const candidate =
        report.whyThisWorks || report.why || report.summary || report.reason;
      if (typeof candidate === "string" && candidate.trim()) why = candidate.trim();
      else if (Array.isArray(report.reasons) && report.reasons.length) {
        why = report.reasons.filter((r) => typeof r === "string").join(" ");
      }
    }
    if (!why) {
      const parts = [];
      if (sharedInterests.length >= 2) {
        parts.push(`you both enjoy ${sharedInterests[0]} and ${sharedInterests[1]}`);
      } else if (sharedInterests.length === 1) {
        parts.push(`you share a love of ${sharedInterests[0]}`);
      }
      const myCity = fieldFrom(safeMe, ["city"]);
      const theirCity = fieldFrom(safeProfile, ["city"]);
      if (myCity && normalizeText(myCity) === normalizeText(theirCity)) {
        parts.push(`you are both based in ${theirCity}`);
      }
      const myTongue = fieldFrom(safeMe, ["motherTongue", "language"]);
      const theirTongue = fieldFrom(safeProfile, ["motherTongue", "language"]);
      if (myTongue && normalizeText(myTongue) === normalizeText(theirTongue)) {
        parts.push(`you share ${theirTongue} as a language`);
      }
      if (sharedValues.length) {
        parts.push(`your values meet on ${sharedValues.slice(0, 2).join(" and ")}`);
      }
      const myChildren = fieldFrom(safeMe, ["wantsChildren"]);
      const theirChildren = fieldFrom(safeProfile, ["wantsChildren"]);
      if (myChildren && normalizeText(myChildren) === normalizeText(theirChildren)) {
        parts.push("you are aligned on family plans");
      }
      if (parts.length) {
        why = `${capitalize(parts[0])}${parts[1] ? `, and ${parts[1]}` : ""}.`;
      } else {
        const strongest = [...dimensions].sort((a, b) => b.value - a.value)[0];
        why = `Your strongest alignment is in ${strongest.label.toLowerCase()}, based on what you have both shared so far.`;
      }
    }

    return { anchor, dimensions, why, indicative: anyDerived };
    // safeProfile/safeMe are derived from props each render; key off props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score, profile, me, report]);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setMounted(true);
      return undefined;
    }
    setMounted(false);
    let inner = 0;
    const outer = window.requestAnimationFrame(() => {
      inner = window.requestAnimationFrame(() => setMounted(true));
    });
    return () => {
      window.cancelAnimationFrame(outer);
      window.cancelAnimationFrame(inner);
    };
  }, [model]);

  const theirName = firstName(safeProfile.fullName || safeProfile.name);

  return (
    <section
      className={`ss2-compat ${className}`.trim()}
      aria-label={
        theirName
          ? `Compatibility intelligence with ${theirName}: ${model.anchor} percent overall`
          : `Compatibility intelligence: ${model.anchor} percent overall`
      }
    >
      <div className="ss2-compat-head">
        <div className="ss2-compat-head-text">
          <InsightLabel />
          <h3 className="ss2-compat-title">Compatibility Intelligence</h3>
        </div>
        <div className="ss2-compat-score" aria-hidden="true">
          <span className="ss2-compat-score-value">{model.anchor}</span>
          <span className="ss2-compat-score-unit">%</span>
          <span className="ss2-compat-score-caption">overall alignment</span>
        </div>
      </div>

      <ul className="ss2-compat-list">
        {model.dimensions.map((dimension, index) => (
          <li key={dimension.key} className="ss2-compat-row">
            <div className="ss2-compat-row-head">
              <span className="ss2-compat-label">{dimension.label}</span>
              <span className="ss2-compat-level">{dimensionLevel(dimension.value)}</span>
              <span className="ss2-compat-value" aria-hidden="true">
                {dimension.value}%
              </span>
            </div>
            <div
              className="ss2-compat-track"
              role="progressbar"
              aria-label={`${dimension.label} compatibility`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={dimension.value}
              aria-valuetext={`${dimension.value} percent — ${dimensionLevel(dimension.value)}`}
            >
              <div
                className="ss2-compat-fill"
                style={{
                  width: mounted ? `${dimension.value}%` : "0%",
                  transitionDelay: `${index * 90}ms`,
                }}
              />
            </div>
          </li>
        ))}
      </ul>

      <div className="ss2-compat-why">
        <span className="ss2-compat-why-label">Why this works</span>
        <p className="ss2-compat-why-text">{model.why}</p>
      </div>

      {model.indicative ? (
        <p className="ss2-compat-note">
          Indicative — derived from the details both profiles have shared.
        </p>
      ) : null}
    </section>
  );
}

/* ---------------------------- SoulsAligned --------------------------- */

/**
 * Full-screen celebration overlay: two signals converge, then
 * "SOULS ALIGNED". Auto-dismisses after ~2.2s; click or Esc dismisses.
 * Reduced-motion safe (no travelling signals, same timing).
 * Props: { open, name?, onDone? }
 */
export function SoulsAligned({ open, name, onDone }) {
  const [reduced, setReduced] = useState(false);
  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);
  const cardRef = useRef(null);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const dismiss = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (typeof onDoneRef.current === "function") onDoneRef.current();
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    doneRef.current = false;
    setReduced(prefersReducedMotion());
    const timer = window.setTimeout(dismiss, 2200);
    const onKeyDown = (event) => {
      if (event.key === "Escape") dismiss();
    };
    document.addEventListener("keydown", onKeyDown);
    if (cardRef.current) cardRef.current.focus({ preventScroll: true });
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, dismiss]);

  if (!open) return null;

  const displayName = firstName(name);

  return (
    <div
      className={`ss2-aligned-overlay${reduced ? " ss2-aligned-overlay--reduced" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={displayName ? `Souls aligned with ${displayName}` : "Souls aligned"}
      onClick={dismiss}
    >
      <div
        ref={cardRef}
        className="ss2-aligned-card"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="ss2-aligned-close"
          aria-label="Dismiss"
          onClick={dismiss}
        >
          <X size={18} aria-hidden="true" />
        </button>

        <div className="ss2-aligned-stage" aria-hidden="true">
          <span className="ss2-aligned-signal ss2-aligned-signal--left" />
          <span className="ss2-aligned-line" />
          <span className="ss2-aligned-core">
            <Heart size={22} aria-hidden="true" />
          </span>
          <span className="ss2-aligned-signal ss2-aligned-signal--right" />
        </div>

        <p className="ss2-aligned-eyebrow">A new connection</p>
        <h2 className="ss2-aligned-title">SOULS ALIGNED</h2>
        <p className="ss2-aligned-name">
          {displayName
            ? `You and ${displayName} found each other. Say hello.`
            : "Two signals, one direction. Say hello."}
        </p>
      </div>
    </div>
  );
}

/* ------------------------- ConversationStarters ---------------------- */

const INTEREST_QUESTIONS = [
  [/travel|trip|wander|backpack/, "What is the one trip you still think about — and where is next on your list?"],
  [/music|sing|guitar|piano|concert/, "What song has been on repeat for you lately?"],
  [/book|read|novel|poetry/, "What was the last book that stayed with you after you finished it?"],
  [/food|cook|baking|chef|cuisine/, "If we ever cooked together, what dish would you insist on making?"],
  [/gym|fitness|yoga|run|workout|health/, "Are you a morning-workout person, or does your day start slower than that?"],
  [/movie|film|cinema|series/, "What film could you rewatch any time and never get bored of?"],
  [/photo|camera/, "What do you find yourself photographing most — people, places, or quiet moments?"],
  [/tech|code|coding|software|gadget/, "What are you building or learning right now that has you excited?"],
  [/dance|dancing/, "When did dancing become your thing — and what style feels most like you?"],
  [/art|paint|draw|sketch|design/, "What have you created recently that you are quietly proud of?"],
  [/trek|hiking|nature|mountain|camp/, "Mountains or the sea — where do you go when you need to reset?"],
  [/cricket|football|sport|badminton|tennis/, "Who do you support, and how serious does match day get at your place?"],
  [/coffee|tea|cafe/, "Coffee or chai — and do you have a favourite spot for it?"],
  [/dog|cat|pet|animal/, "Tell me about your pet — I have a feeling there is a good story there."],
];

function questionForInterest(interest) {
  const key = interest.toLowerCase();
  for (const [pattern, question] of INTEREST_QUESTIONS) {
    if (pattern.test(key)) return question;
  }
  return `I noticed you are into ${interest} too — what got you started with it?`;
}

/**
 * "SoulSync noticed" shared ground + 2–3 ready openers.
 * Compact, collapsible bar (sits above the chat composer, never in the
 * middle of the conversation). Dismissing with the X is remembered per
 * conversation via localStorage when `dismissKey` is supplied.
 * Props: { me, other, onUse(text), className?, dismissKey? }
 */
const OPENERS_DISMISSED_PREFIX = "soulsync-openers-dismissed:";

function openersDismissed(dismissKey) {
  if (!dismissKey) return false;
  try {
    return window.localStorage.getItem(OPENERS_DISMISSED_PREFIX + dismissKey) === "1";
  } catch {
    return false;
  }
}

export function ConversationStarters({ me, other, onUse, className = "", dismissKey = "" }) {
  const [dismissed, setDismissed] = useState(() => openersDismissed(dismissKey));
  const [expanded, setExpanded] = useState(false);

  // A different conversation gets its own dismissed/expanded state.
  useEffect(() => {
    setDismissed(openersDismissed(dismissKey));
    setExpanded(false);
  }, [dismissKey]);

  const dismiss = () => {
    setDismissed(true);
    if (dismissKey) {
      try {
        window.localStorage.setItem(OPENERS_DISMISSED_PREFIX + dismissKey, "1");
      } catch {
        /* storage unavailable — dismissal still applies for this session */
      }
    }
  };
  const model = useMemo(() => {
    const safeMe = me && typeof me === "object" ? me : {};
    const safeOther = other && typeof other === "object" ? other : {};
    const myInterests = listFrom(safeMe, ["interests", "hobbies", "interest"]);
    const theirInterests = listFrom(safeOther, ["interests", "hobbies", "interest"]);
    const shared = sharedItems(myInterests, theirInterests);
    const theirOnly = theirInterests.filter(
      (item) => !myInterests.some((mine) => mine.toLowerCase() === item.toLowerCase()),
    );

    const myCity = fieldFrom(safeMe, ["city"]);
    const theirCity = fieldFrom(safeOther, ["city"]);
    const sameCity =
      myCity && normalizeText(myCity) === normalizeText(theirCity) ? theirCity : "";
    const myProfession = fieldFrom(safeMe, ["profession", "occupation", "jobTitle"]);
    const theirProfession = fieldFrom(safeOther, ["profession", "occupation", "jobTitle"]);
    const sameProfession =
      myProfession && normalizeText(myProfession) === normalizeText(theirProfession)
        ? theirProfession
        : "";
    const myTongue = fieldFrom(safeMe, ["motherTongue", "language"]);
    const theirTongue = fieldFrom(safeOther, ["motherTongue", "language"]);
    const sameTongue =
      myTongue && normalizeText(myTongue) === normalizeText(theirTongue) ? theirTongue : "";

    let noticed;
    if (shared.length >= 2) {
      noticed = `SoulSync noticed you both love ${shared[0]} and ${shared[1]}.`;
    } else if (shared.length === 1) {
      noticed = `SoulSync noticed you both love ${shared[0]}.`;
    } else if (sameCity) {
      noticed = `SoulSync noticed you are both in ${sameCity}.`;
    } else if (sameProfession) {
      noticed = `SoulSync noticed you both work as ${sameProfession}.`;
    } else if (sameTongue) {
      noticed = `SoulSync noticed you share ${sameTongue} as a language.`;
    } else if (theirCity) {
      noticed = `SoulSync noticed ${firstName(safeOther.fullName || safeOther.name) || "they"} is based in ${theirCity} — a good place to begin.`;
    } else {
      noticed = "SoulSync noticed a few quiet things in common. Here is an easy way in.";
    }

    const starters = [];
    const push = (text) => {
      if (text && !starters.includes(text)) starters.push(text);
    };

    if (shared.length) push(questionForInterest(shared[0]));
    if (sameCity) {
      push(`Since we are both in ${sameCity}, what is your favourite corner of the city?`);
    }
    if (shared.length > 1) push(questionForInterest(shared[1]));
    if (sameProfession) {
      push(`We are both in ${sameProfession} — what part of your work do you enjoy most?`);
    }
    if (theirOnly.length) {
      push(`I saw ${theirOnly[0]} on your profile — how did that become your thing?`);
    }
    if (theirProfession && !sameProfession) {
      push(`What does a good day look like in your work as ${theirProfession}?`);
    }
    push("What does a perfect Sunday look like for you?");
    push("What is something small that always makes your day better?");

    return { noticed, starters: starters.slice(0, 3) };
  }, [me, other]);

  const canUse = typeof onUse === "function";

  if (dismissed) return null;

  return (
    <section
      className={`ss2-starters ss2-starters--compact ${expanded ? "is-expanded" : ""} ${className}`.trim()}
      aria-label="Conversation starters"
    >
      <div className="ss2-starters-bar">
        <button
          type="button"
          className="ss2-starters-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          <Sparkles size={15} aria-hidden="true" />
          <span className="ss2-starters-bar-title">Opener ideas</span>
          <span className="ss2-starters-bar-noticed">{model.noticed}</span>
          <ChevronDown
            className="ss2-starters-chevron"
            size={16}
            aria-hidden="true"
          />
        </button>
        <button
          type="button"
          className="ss2-starters-dismiss"
          aria-label="Dismiss opener ideas for this chat"
          title="Dismiss"
          onClick={dismiss}
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="ss2-starters-body" aria-hidden={!expanded}>
        <div className="ss2-starters-body-inner">
          <ul className="ss2-starters-list">
            {model.starters.map((starter) => (
              <li key={starter} className="ss2-starter">
                <MessageCircle className="ss2-starter-icon" size={16} aria-hidden="true" />
                <p className="ss2-starter-text">{starter}</p>
                <button
                  type="button"
                  className="ss2-starter-use"
                  disabled={!canUse}
                  tabIndex={expanded ? 0 : -1}
                  onClick={() => {
                    if (!canUse) return;
                    onUse(starter);
                    setExpanded(false);
                  }}
                >
                  Use this opener
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* --------------------------- OnboardingSteps ------------------------- */

/**
 * Conversational one-question-at-a-time wrapper. Pure presentation:
 * the parent supplies each step's field content, so the existing signup
 * API and fields are preserved exactly.
 *
 * Props: {
 *   steps: [{ id, question, hint?, content, canContinue?, continueLabel? }],
 *   onComplete,            // called from the final "Create my profile"
 *   onSkip?,               // called as onSkip(step, index); button hidden if absent
 *   className?,
 * }
 * `content` may be a React node or a function ({ step, index, isLast }) => node.
 * Set a step's `canContinue: false` to hold Continue until the parent's
 * field validation passes.
 */
export function OnboardingSteps({ steps, onComplete, onSkip, className = "" }) {
  const safeSteps = Array.isArray(steps)
    ? steps.filter((step) => step && typeof step === "object")
    : [];
  const [index, setIndex] = useState(0);
  const questionRef = useRef(null);
  const previousIndexRef = useRef(0);

  const clampedIndex = safeSteps.length
    ? clamp(index, 0, safeSteps.length - 1)
    : 0;

  useEffect(() => {
    if (index !== clampedIndex) setIndex(clampedIndex);
  }, [index, clampedIndex]);

  useEffect(() => {
    if (previousIndexRef.current !== clampedIndex) {
      previousIndexRef.current = clampedIndex;
      if (questionRef.current) questionRef.current.focus({ preventScroll: true });
    }
  }, [clampedIndex]);

  if (!safeSteps.length) return null;

  const step = safeSteps[clampedIndex];
  const isFirst = clampedIndex === 0;
  const isLast = clampedIndex === safeSteps.length - 1;
  const progress = Math.round(((clampedIndex + 1) / safeSteps.length) * 100);
  const canContinue = step.canContinue !== false;

  const goBack = () => setIndex((current) => Math.max(0, current - 1));
  const goNext = () => {
    if (!canContinue) return;
    if (isLast) {
      if (typeof onComplete === "function") onComplete();
    } else {
      setIndex((current) => Math.min(safeSteps.length - 1, current + 1));
    }
  };

  const content =
    typeof step.content === "function"
      ? step.content({ step, index: clampedIndex, isLast })
      : step.content;

  return (
    <section className={`ss2-onboard ${className}`.trim()} aria-label="Create your profile">
      <div className="ss2-onboard-progress-wrap">
        <div
          className="ss2-onboard-progress"
          role="progressbar"
          aria-label="Onboarding progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-valuetext={`Step ${clampedIndex + 1} of ${safeSteps.length}`}
        >
          <div className="ss2-onboard-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <span className="ss2-onboard-step-count" aria-hidden="true">
          Step {clampedIndex + 1} of {safeSteps.length}
        </span>
      </div>

      <div className="ss2-onboard-body" key={step.id ?? clampedIndex} aria-live="polite">
        <h2 ref={questionRef} className="ss2-onboard-question" tabIndex={-1}>
          {step.question}
        </h2>
        {step.hint ? <p className="ss2-onboard-hint">{step.hint}</p> : null}
        <div className="ss2-onboard-content">{content}</div>
      </div>

      <div className="ss2-onboard-actions">
        <button
          type="button"
          className="ss2-onboard-back"
          onClick={goBack}
          disabled={isFirst}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back
        </button>

        {typeof onSkip === "function" ? (
          <button
            type="button"
            className="ss2-onboard-skip"
            onClick={() => onSkip(step, clampedIndex)}
          >
            Skip for now
          </button>
        ) : null}

        <button
          type="button"
          className={`ss2-onboard-continue${isLast ? " ss2-onboard-continue--final" : ""}`}
          onClick={goNext}
          disabled={!canContinue}
        >
          {isLast ? "Create my profile" : step.continueLabel || "Continue"}
          {isLast ? (
            <Check size={16} aria-hidden="true" />
          ) : (
            <ArrowRight size={16} aria-hidden="true" />
          )}
        </button>
      </div>
    </section>
  );
}

/* ------------------------------ Theme -------------------------------- */

function storedTheme() {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

function systemTheme() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return null;
  }
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function applyTheme(theme) {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }
  return theme;
}

/**
 * Call once on app start (before first paint if possible).
 * Resolves stored preference -> prefers-color-scheme -> dark,
 * sets document.documentElement.dataset.theme, returns "dark" | "light".
 */
export function initTheme() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return "dark";
  }
  return applyTheme(storedTheme() || systemTheme() || "dark");
}

/**
 * Dark/light toggle. Persists to localStorage "soulsync-theme" and sets
 * document.documentElement.dataset.theme. Follows system changes until
 * the user makes an explicit choice; syncs across tabs.
 * Props: { className? }
 */
export function ThemeToggle({ className = "" }) {
  const [theme, setTheme] = useState(() =>
    typeof document === "undefined"
      ? "dark"
      : document.documentElement.dataset.theme === "light" ||
          document.documentElement.dataset.theme === "dark"
        ? document.documentElement.dataset.theme
        : initTheme(),
  );

  useEffect(() => {
    setTheme(initTheme());

    const onStorage = (event) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      const next =
        event.newValue === "dark" || event.newValue === "light"
          ? event.newValue
          : systemTheme() || "dark";
      setTheme(applyTheme(next));
    };
    window.addEventListener("storage", onStorage);

    let mediaQuery = null;
    const onSystemChange = () => {
      if (storedTheme()) return; // explicit choice wins
      setTheme(applyTheme(systemTheme() || "dark"));
    };
    if (typeof window.matchMedia === "function") {
      mediaQuery = window.matchMedia("(prefers-color-scheme: light)");
      if (typeof mediaQuery.addEventListener === "function") {
        mediaQuery.addEventListener("change", onSystemChange);
      } else if (typeof mediaQuery.addListener === "function") {
        mediaQuery.addListener(onSystemChange);
      }
    }

    return () => {
      window.removeEventListener("storage", onStorage);
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === "function") {
          mediaQuery.removeEventListener("change", onSystemChange);
        } else if (typeof mediaQuery.removeListener === "function") {
          mediaQuery.removeListener(onSystemChange);
        }
      }
    };
  }, []);

  const nextTheme = theme === "dark" ? "light" : "dark";

  const toggle = () => {
    setTheme(applyTheme(nextTheme));
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      /* storage unavailable (private mode) — theme still applies for the session */
    }
  };

  return (
    <button
      type="button"
      className={`ss2-theme-toggle ${className}`.trim()}
      data-theme={theme}
      aria-label={`Switch to ${nextTheme} mode`}
      aria-pressed={theme === "light"}
      title={`Switch to ${nextTheme} mode`}
      onClick={toggle}
    >
      <Sun className="ss2-theme-icon ss2-theme-icon--sun" size={17} aria-hidden="true" />
      <Moon className="ss2-theme-icon ss2-theme-icon--moon" size={17} aria-hidden="true" />
      <span className="ss2-theme-text">{nextTheme === "light" ? "Light" : "Dark"}</span>
    </button>
  );
}

/* --------------------------- greeting / thought ---------------------- */

/**
 * greetingFor(date, name) -> "Good morning, Aarav" / "Good evening".
 * `date` may be a Date, timestamp, date string, or omitted for now.
 * `name` may be a full name — only the first name is used.
 */
export function greetingFor(date, name) {
  let when;
  if (date instanceof Date) when = date;
  else if (date === null || date === undefined) when = new Date();
  else when = new Date(date);
  if (Number.isNaN(when.getTime())) when = new Date();

  const hour = when.getHours();
  let greeting;
  if (hour >= 5 && hour < 12) greeting = "Good morning";
  else if (hour >= 12 && hour < 17) greeting = "Good afternoon";
  else if (hour >= 17 && hour < 22) greeting = "Good evening";
  else greeting = "Good night";

  const first = firstName(name);
  return first ? `${greeting}, ${first}` : greeting;
}

/**
 * Small reflective card. Renders nothing without text.
 * Props: { text, label?, className? }
 */
export function ThoughtCard({ text, label, className = "" }) {
  if (typeof text !== "string" || !text.trim()) return null;
  return (
    <article className={`ss2-thought ${className}`.trim()}>
      <InsightLabel>{label || "A THOUGHT FOR TODAY"}</InsightLabel>
      <Quote className="ss2-thought-quote" size={18} aria-hidden="true" />
      <p className="ss2-thought-text">{text.trim()}</p>
    </article>
  );
}

/* ------------------------- alive dashboard bits ---------------------- */

/** Animated count-up number. Reduced-motion: shows final value instantly. */
export function CountUp({ value, suffix = "", duration = 1100, className = "" }) {
  const target = Number(value) || 0;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setShown(target); return undefined;
    }
    let raf = 0; const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return <span className={className}>{shown}{suffix}</span>;
}

/** Circular compatibility ring with animated stroke. */
export function ScoreRing({ score = 0, size = 76 }) {
  const pct = Math.max(0, Math.min(100, Number(score) || 0));
  const r = 32; const c = 2 * Math.PI * r;
  const [on, setOn] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(id); }, [pct]);
  return (
    <span className="ss2-score-ring" style={{ width: size, height: size }} role="img" aria-label={`${pct}% compatible`}>
      <svg viewBox="0 0 76 76" width={size} height={size} aria-hidden="true">
        <defs><linearGradient id="ss2-ring-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#efcda9" /><stop offset="55%" stopColor="#d3a0aa" /><stop offset="100%" stopColor="#8f7cc0" />
        </linearGradient></defs>
        <circle cx="38" cy="38" r={r} className="ss2-score-ring-track" />
        <circle cx="38" cy="38" r={r} className="ss2-score-ring-fill" stroke="url(#ss2-ring-grad)"
          strokeDasharray={c} strokeDashoffset={on ? c * (1 - pct / 100) : c} />
      </svg>
      <strong><CountUp value={pct} suffix="%" /></strong>
    </span>
  );
}
