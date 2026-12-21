<div align="center">

<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&height=300&color=0:0B0614,30:2B1055,55:7597DE,80:C86DD7,100:F6C177&text=SOULSYNC%20AI&fontColor=ffffff&fontSize=64&fontAlignY=34&desc=Find%20someone%20who%20gets%20you.&descAlignY=58&animation=fadeIn" alt="SoulSync AI"/>

<img src="https://readme-typing-svg.demolab.com?font=Poppins&weight=700&size=27&duration=3200&pause=900&color=F6C177&center=true&vCenter=true&width=980&lines=SoulSync+2.0+%E2%80%94+the+cinematic+matrimonial+experience;Swipe.+Connect.+Chat.+Get+notified+instantly.;Spring+Boot+%7C+React+%7C+Google+Gemini;Live+on+Vercel+%2B+Render+%2B+TiDB+Cloud" alt="SoulSync AI typing headline"/>

<br/>

<a href="https://soul-sync-ai-ten.vercel.app"><img src="https://img.shields.io/badge/LIVE%20APP-soul--sync--ai--ten.vercel.app-F6C177?style=for-the-badge&logo=vercel&logoColor=black" alt="Live app"/></a>
<a href="https://soulsync-ai-8hyt.onrender.com/api/health"><img src="https://img.shields.io/badge/BACKEND%20HEALTH-Check%20API-2B1055?style=for-the-badge&logo=render&logoColor=white" alt="Backend health"/></a>
<a href="https://github.com/TheKanishkDev/SoulSync-AI"><img src="https://img.shields.io/badge/SOURCE-GitHub-181717?style=for-the-badge&logo=github" alt="GitHub source"/></a>

<br/><br/>

<img src="https://img.shields.io/badge/Java-Spring%20Boot-6DB33F?style=flat-square&logo=springboot&logoColor=white" alt="Spring Boot"/>
<img src="https://img.shields.io/badge/React-Vite-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React"/>
<img src="https://img.shields.io/badge/Google-Gemini%20AI-4285F4?style=flat-square&logo=google&logoColor=white" alt="Gemini"/>
<img src="https://img.shields.io/badge/Database-TiDB%20Cloud-E30C34?style=flat-square" alt="TiDB"/>
<img src="https://img.shields.io/badge/PWA-Installable-5A0FC8?style=flat-square&logo=pwa&logoColor=white" alt="PWA"/>
<img src="https://img.shields.io/badge/Monitoring-UptimeRobot-3BD671?style=flat-square" alt="UptimeRobot"/>

</div>

---

<div align="center">

### ✦ DISCOVER &nbsp;·&nbsp; ✦ CONNECT &nbsp;·&nbsp; ✦ CONVERSE &nbsp;·&nbsp; ✦ ALIGN ✦

**SoulSync AI is not another profile directory.**
It is a cinematic, AI-assisted matrimonial platform where discovery feels alive — swipe through people, understand compatibility, talk in real time, and get notified the moment someone reaches back.

</div>

---

## 🌌 SoulSync 2.0 — The Cinematic Reimagination

The 2.0 experience rebuilt the product surface around emotion and motion, while preserving every working feature underneath:

| Experience | What changed |
|---|---|
| 🎬 **Alive dashboard** | One personal greeting, today's focus, and a living intelligence-network backdrop |
| 🃏 **Discover swipe deck** | Drag right to like / connect, left to pass — with bold PASS / LIKE popups and a Deck / Grid toggle |
| 🔐 **Blended login** | Editorial split-screen sign-in with show/hide password |
| ❤️ **Liked, not Saved** | Liking a profile auto-adds it to Liked; passing removes it — persisted across sessions |
| 🧭 **Journey constellation** | Your progress visualised as a constellation instead of a static card |
| 🌗 **Dark & light** | Deep warm near-black with ivory, lavender, rose, peach and violet — Manrope + Fraunces typography |
| ✨ **Genie popups** | Profile and detail modals unfold / fold with a smooth Mac-style genie motion |
| ♿ **Reduced motion** | Respects `prefers-reduced-motion` |

> Navigation is deliberately clean: **Home · Discover · Connections · Messages · Liked · Profile**

---

## 🚀 Feature Universe

<table>
<tr>
<td width="50%" valign="top">

### 🤖 AI Layer — Google Gemini
- **AI Advisor** — concise, context-aware relationship guidance (manual-send only, never auto-sends)
- **Compatibility reports** — five-bar indicative profile insight with real headline data
- **Chat starters** — suggested openers fill your draft; *you* press send
- **Souls Aligned** — a celebratory moment when a connection lands

### 🃏 Discovery & Matching
- Swipe deck with PASS / LIKE tracking (mutually exclusive)
- Advanced filters with draft + **Apply** — no surprise re-renders
- Shortlist / **Liked** collection
- **Who Viewed Me** — real backend profile-view tracking (self-views ignored)

</td>
<td width="50%" valign="top">

### 💬 Real-Time Connection
- Instant messaging with Enter-to-send
- Connection requests — Connect / Not now
- **WhatsApp-style phone push notifications** (Web Push + VAPID) for interests and messages
- In-app notification bell, badge, dropdown, toast and sound

### 🛡️ Trust & Profile
- Privacy controls, **report** (6 reasons) and **block** with filtering
- Biodata view and profile completion
- **Kundli / Manglik** — 8-guna / 36 indicative matching
- 4-step guided onboarding wired to the real signup API

> ⚠️ Kundli and compatibility scores are **indicative guidance**, not deterministic predictions.

</td>
</tr>
</table>

### 📱 Progressive Web App
Installable on phone and desktop — web app manifest, service worker, offline shell, gold **SS** icons, SEO / Open Graph / Twitter cards, skeleton loading, empty states and an error boundary. It behaves like an app, ships like a website.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U["👤 User<br/>Phone / Desktop PWA"] -->|HTTPS| FE["⚛️ React + Vite<br/>Vercel"]
    FE -->|REST API| BE["☕ Spring Boot<br/>Render · Docker"]
    BE --> DB[("🗄️ TiDB Cloud Starter<br/>Singapore · MySQL-compatible")]
    BE --> AI["🤖 Google Gemini AI"]
    BE --> PUSH["🔔 Web Push · VAPID<br/>interest + chat alerts"]
    PUSH --> U
    UR["⏱️ UptimeRobot<br/>GET /api/health · 5 min"] --> BE
```

**Design principle:** every feature above is real, wired to the live backend — no mocked functionality.

---

## ☁️ Live Deployment — 100% Free Tier

| Layer | Service | Notes |
|---|---|---|
| Frontend | **Vercel** | Auto-deploys from `main` → [soul-sync-ai-ten.vercel.app](https://soul-sync-ai-ten.vercel.app) |
| Backend | **Render** (Docker, free) | Spring Boot API → [health check](https://soulsync-ai-8hyt.onrender.com/api/health) |
| Database | **TiDB Cloud Starter** (Singapore) | Free, MySQL-compatible, no card required |
| Keep-alive | **UptimeRobot** (free) | Pings `/api/health` every 5 minutes so the free backend stays warm |
| Push | **Web Push + VAPID** | Keys live only in Render environment variables |

> The whole production stack runs at **₹0** — if a service ever asks for payment, the project shifts to a free alternative instead.

---

## 🧰 Tech Stack

<div align="center">

<img src="https://skillicons.dev/icons?i=java,spring,react,vite,mysql,docker,git,github,vercel&perline=9" alt="Tech stack icons"/>

</div>

| Area | Stack |
|---|---|
| Backend | Java · Spring Boot · Spring Data JPA · REST |
| Frontend | React · Vite · custom cinematic CSS · PWA service worker |
| AI | Google Gemini |
| Database | TiDB Cloud (MySQL-compatible) |
| Push | Web Push (`web-push`) · VAPID · Bouncy Castle · jose4j |
| Infra | Vercel · Render (Docker) · UptimeRobot · GitHub |

---

## ⚙️ Run It Locally

### Backend
```bash
cd Backend
# Configure datasource + Gemini key via environment / application.properties
./mvnw spring-boot:run
# API → http://localhost:8080   ·   Health → http://localhost:8080/api/health
```

### Frontend
```bash
cd Frontend
npm install
npm run dev
# App → http://localhost:5173
```

> Secrets (database password, Gemini key, VAPID keys) are **never committed** — they live in environment variables on Render.

---

## 🔌 API Highlights

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Liveness probe used by UptimeRobot |
| Profiles / Discover | Browse, filter and view profiles |
| Connections | Interest, accept, requests |
| Chat | Real-time conversations |
| Profile views | Powers **Who Viewed Me** |
| Push subscriptions | Register device, send test, count subscribers |
| AI Advisor | Gemini-backed guidance |

---

## 🗺️ Engineering Notes

- **Session persistence** — reload keeps you signed in (profile snapshot in `localStorage`, never the password)
- **Hash routing** — login, matches, profile, advisor, requests, my-profile and chat survive refresh and Back
- **Push resilience** — a failed push never fails the interest/chat operation that triggered it
- **Performance** — deferred modal mounting, paused background animation behind popups, static ambient glow
- **Seeder-safe** — demo profiles recreate cleanly on a fresh database

---

<div align="center">

<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&height=140&color=0:F6C177,45:C86DD7,75:7597DE,100:0B0614&section=footer&animation=fadeIn" alt="Footer"/>

### Built by **Kanishka Gupta**

[![Portfolio](https://img.shields.io/badge/Portfolio-thekanishkdev.github.io-F6C177?style=for-the-badge&logo=githubpages&logoColor=black)](https://thekanishkdev.github.io/)
[![GitHub](https://img.shields.io/badge/GitHub-TheKanishkDev-181717?style=for-the-badge&logo=github)](https://github.com/TheKanishkDev)
[![Live App](https://img.shields.io/badge/SoulSync-Live-2B1055?style=for-the-badge&logo=vercel&logoColor=white)](https://soul-sync-ai-ten.vercel.app)

*Find someone who gets you.* ✦

</div>
