// SoulSync polish components — self-contained, no dependencies.
// Import once:  import { ErrorBoundary, SkeletonCards, EmptyState, trackEvent, AnalyticsPanel } from "./polish.jsx";
// (polish.css is imported here, so no separate CSS import is needed.)
import React, { useEffect, useMemo, useState } from "react";
import "./polish.css";

/* ------------------------------------------------------------------ */
/* Local, privacy-friendly analytics                                   */
/* Events live only in this browser (localStorage), never sent out.    */
/* ------------------------------------------------------------------ */

const ANALYTICS_KEY = "soulsync-analytics";
const ANALYTICS_CAP = 200;
// Keys that must never be recorded, even if a caller passes them.
const SENSITIVE_KEY = /(email|phone|password|token|secret|name|address|dob|birth)/i;

function sanitizeProps(props) {
  if (!props || typeof props !== "object") return undefined;
  const clean = {};
  for (const [key, value] of Object.entries(props).slice(0, 12)) {
    if (SENSITIVE_KEY.test(key)) continue;
    if (typeof value === "string") clean[key] = value.slice(0, 80);
    else if (typeof value === "number" && Number.isFinite(value)) clean[key] = value;
    else if (typeof value === "boolean") clean[key] = value;
    // Objects, arrays, functions etc. are dropped on purpose.
  }
  return Object.keys(clean).length ? clean : undefined;
}

export function getAnalyticsEvents() {
  try {
    const raw = window.localStorage.getItem(ANALYTICS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearAnalyticsEvents() {
  try {
    window.localStorage.removeItem(ANALYTICS_KEY);
  } catch {
    /* storage unavailable — nothing to clear */
  }
}

/**
 * Record a local-only event, e.g. trackEvent("match_viewed", { source: "discover" }).
 * Capped at the most recent 200 events. No network calls, no identifiers.
 * Safe to call anywhere — it never throws.
 */
export function trackEvent(name, props) {
  try {
    if (!name || typeof name !== "string") return;
    const cleanProps = sanitizeProps(props);
    const event = {
      name: name.slice(0, 64),
      at: new Date().toISOString(),
      ...(cleanProps ? { props: cleanProps } : {}),
    };
    const events = [...getAnalyticsEvents(), event].slice(-ANALYTICS_CAP);
    window.localStorage.setItem(ANALYTICS_KEY, JSON.stringify(events));
  } catch {
    /* private mode / quota — analytics must never break the app */
  }
}

/* ------------------------------------------------------------------ */
/* ErrorBoundary — cinematic fallback instead of a white screen        */
/* ------------------------------------------------------------------ */

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
    this.handleRetry = this.handleRetry.bind(this);
    this.handleReload = this.handleReload.bind(this);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    // Local only, and only the error type — no message/stack with user data.
    trackEvent("error_boundary", { errorName: error?.name || "Error" });
    if (typeof this.props.onError === "function") this.props.onError(error);
  }

  handleRetry() {
    this.setState({ hasError: false });
  }

  handleReload() {
    window.location.reload();
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    if (this.props.fallback) return this.props.fallback;

    return (
      <div className="pol-error" role="alert">
        <div className="pol-error-bar pol-error-bar-top" aria-hidden="true" />
        <div className="pol-error-card">
          <p className="pol-kicker">SoulSync</p>
          <h2 className="pol-error-title">
            {this.props.title || "Something interrupted this moment."}
          </h2>
          <p className="pol-error-message">
            {this.props.message ||
              "Your profile, connections and conversations are safe. Reload to continue exactly where you left off."}
          </p>
          <div className="pol-actions">
            <button type="button" className="pol-btn pol-btn-primary" onClick={this.handleReload}>
              Reload SoulSync
            </button>
            <button type="button" className="pol-btn pol-btn-ghost" onClick={this.handleRetry}>
              Try again
            </button>
          </div>
        </div>
        <div className="pol-error-bar pol-error-bar-bottom" aria-hidden="true" />
      </div>
    );
  }
}

/* ------------------------------------------------------------------ */
/* SkeletonCards — loading placeholders shaped like match poster cards */
/* ------------------------------------------------------------------ */

export function SkeletonCards({ count = 6 }) {
  const total = Math.max(1, Math.min(24, Math.floor(count) || 6));
  return (
    <div className="pol-skeletons" role="status" aria-busy="true" aria-label="SoulSync is understanding who fits your world">
      <span className="pol-sr-only">SoulSync is understanding who fits your world…</span>
      {Array.from({ length: total }, (_, i) => (
        <div
          key={i}
          className="pol-skeleton-card"
          style={{ animationDelay: `${i * 90}ms` }}
          aria-hidden="true"
        >
          <div className="pol-skeleton-photo pol-shimmer" />
          <div className="pol-skeleton-body">
            <div className="pol-skeleton-line pol-shimmer pol-skeleton-line-title" />
            <div className="pol-skeleton-line pol-shimmer pol-skeleton-line-meta" />
            <div className="pol-skeleton-chips">
              <span className="pol-skeleton-chip pol-shimmer" />
              <span className="pol-skeleton-chip pol-shimmer" />
              <span className="pol-skeleton-chip pol-shimmer" />
            </div>
            <div className="pol-skeleton-button pol-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* EmptyState — for no matches / no messages / no results              */
/* ------------------------------------------------------------------ */

function DefaultEmptyIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" strokeLinejoin="round" />
    </svg>
  );
}

export function EmptyState({ title, message, actionLabel, onAction, icon }) {
  return (
    <div className="pol-empty" role="status">
      <div className="pol-empty-icon">{icon || <DefaultEmptyIcon />}</div>
      <h3 className="pol-empty-title">{title || "No one here yet"}</h3>
      {message ? <p className="pol-empty-message">{message}</p> : null}
      {actionLabel && typeof onAction === "function" ? (
        <button type="button" className="pol-btn pol-btn-primary" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* AnalyticsPanel — small local-only view, e.g. inside profile menu    */
/* ------------------------------------------------------------------ */

function formatWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function AnalyticsPanel() {
  const [events, setEvents] = useState(() => getAnalyticsEvents());

  useEffect(() => {
    setEvents(getAnalyticsEvents());
  }, []);

  const summary = useMemo(() => {
    const counts = new Map();
    for (const event of events) counts.set(event.name, (counts.get(event.name) || 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [events]);

  const maxCount = summary[0]?.[1] || 1;
  const recent = [...events].reverse().slice(0, 8);

  const handleClear = () => {
    clearAnalyticsEvents();
    setEvents([]);
  };

  return (
    <section className="pol-analytics" aria-label="Your activity on this device">
      <div className="pol-analytics-head">
        <div>
          <p className="pol-kicker">On this device only</p>
          <h3 className="pol-analytics-title">Your activity</h3>
        </div>
        {events.length > 0 ? (
          <button type="button" className="pol-btn pol-btn-ghost pol-btn-small" onClick={handleClear}>
            Clear
          </button>
        ) : null}
      </div>

      {events.length === 0 ? (
        <p className="pol-analytics-empty">
          No activity recorded yet. Events you trigger in SoulSync will appear here — they never
          leave this browser.
        </p>
      ) : (
        <>
          <ul className="pol-analytics-summary">
            {summary.map(([name, count]) => (
              <li key={name} className="pol-analytics-row">
                <span className="pol-analytics-name">{name.replaceAll("_", " ")}</span>
                <span className="pol-analytics-track" aria-hidden="true">
                  <span
                    className="pol-analytics-fill"
                    style={{ width: `${Math.round((count / maxCount) * 100)}%` }}
                  />
                </span>
                <span className="pol-analytics-count">{count}</span>
              </li>
            ))}
          </ul>
          <ul className="pol-analytics-recent">
            {recent.map((event, i) => (
              <li key={`${event.at}-${i}`}>
                <span>{event.name.replaceAll("_", " ")}</span>
                <time dateTime={event.at}>{formatWhen(event.at)}</time>
              </li>
            ))}
          </ul>
          <p className="pol-analytics-note">
            {events.length} event{events.length === 1 ? "" : "s"} stored locally (max 200). Nothing
            is sent anywhere.
          </p>
        </>
      )}
    </section>
  );
}
