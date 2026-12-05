# Voice-Emotion Complaint System: Frontend (live demo)

**The student and Student Affairs interfaces of my final-year project, as a static site you can click through without installing anything.**

🔗 **Live demo:** https://rania-k.github.io/voice-emotion-complaints-frontend/

![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-38BDF8) ![Alpine.js](https://img.shields.io/badge/Alpine.js-3-8BC0D0) ![ApexCharts](https://img.shields.io/badge/ApexCharts-charts-FF4560) ![Chart.js](https://img.shields.io/badge/Chart.js-4-FF6384) ![Tests](https://github.com/Rania-k/voice-emotion-complaints-frontend/actions/workflows/pages.yml/badge.svg)

![Voice chatbot](docs/screenshots/chatbot_voice_demo.png)

Students talk to a support chatbot and record a voice complaint. In the full system a 1D-CNN reads the emotion in their voice (angry, fear, happy, neutral, sad), and urgent cases go to the top of Student Affairs' queue. This repo is the UI layer. It runs on GitHub Pages with a **mock API in the browser**, so every button works without a server.

| Repo | |
|---|---|
| [voice-emotion-complaints-fullstack](https://github.com/Rania-k/voice-emotion-complaints-fullstack) | The complete app (Flask + PostgreSQL + CNN) that these pages come from |
| [voice-emotion-complaints-database](https://github.com/Rania-k/voice-emotion-complaints-database) | PostgreSQL schema, ERD, analytics SQL |
| **voice-emotion-complaints-frontend** (this one) | UI demo |

---

## Try it

| Page | What to do |
|---|---|
| [Landing](https://rania-k.github.io/voice-emotion-complaints-frontend/) | Project overview, how it works, team |
| [Student login](https://rania-k.github.io/voice-emotion-complaints-frontend/login.html) | Any email and password lets you in (demo) |
| [Chatbot](https://rania-k.github.io/voice-emotion-complaints-frontend/chatbot.html) | Type *hello*, *how* or *status*, or press 🎤 and record a few seconds |
| [Student dashboard](https://rania-k.github.io/voice-emotion-complaints-frontend/dashboard.html) | Emotion history chart (ApexCharts) |
| [Complaint status](https://rania-k.github.io/voice-emotion-complaints-frontend/complaintstatus.html) | Track and withdraw complaints, read admin replies |
| [Admin dashboard](https://rania-k.github.io/voice-emotion-complaints-frontend/admin-dashboard.html) | Campus-wide KPIs and emotion distribution (Chart.js) |
| [Complaints management](https://rania-k.github.io/voice-emotion-complaints-frontend/admin-complaints.html) | Filter by priority, change status, reply, open the PDF case report |
| [Alerts](https://rania-k.github.io/voice-emotion-complaints-frontend/admin-alerts.html) | High-priority alerts; mark them as read |

All names, IDs and emails are **synthetic**. The voice "analysis" in the demo is simulated: the recording never leaves your browser, and the emotion comes back at random. The real model runs on the server in the full-stack repo.

## Screenshots

| Student | Student Affairs (admin) |
|---|---|
| ![Student dashboard](docs/screenshots/03_student_dashboard.png) | ![Admin dashboard](docs/screenshots/06_admin_dashboard.png) |
| ![Complaint status](docs/screenshots/05_complaint_status.png) | ![Reply modal](docs/screenshots/admin_reply_modal.png) |
| ![Landing](docs/screenshots/01_landing.jpg) | ![Alerts](docs/screenshots/08_admin_alerts.png) |

## How the demo works

```mermaid
flowchart LR
    T[Flask + Jinja templates<br/>full-stack repo] -->|scripts/freeze_from_fullstack.py<br/>render with synthetic data| H[Static HTML pages]
    H --> P[GitHub Pages]
    subgraph Browser
      P --> UI[Alpine.js components]
      UI -->|fetch /api/predict, /chatbot/message, ...| M[demo-mode.js<br/>mock API]
      M -->|same JSON contract as Flask| UI
    end
```

- **The pages are the real templates, not a rewrite.** `scripts/freeze_from_fullstack.py` renders the full-stack app's Jinja templates with demo data and rewrites the server URLs as relative links. So the demo shows exactly what users of the real app saw.
- **`assets/js/demo-mode.js` replaces the backend.** It wraps `window.fetch` and answers the same endpoints, with the same JSON shapes, as the Flask routes: `POST /api/predict`, `POST /chatbot/message`, `DELETE /withdraw_complaint/:id`, `POST /admin/update_status/:id`, `POST /send_reply/:id` and `POST /update_alert_status/:id`. The chatbot's rule-based replies are ported from the Python version.
- **Tailwind is compiled at build time** (`npm run build:css`, 25 KB) instead of the Tailwind Play CDN the original templates used, which compiles CSS in the browser on every page load and isn't meant for production.

## UI features

- **Voice recording in the browser** with `MediaRecorder` (webm/opus), a 3-minute cap and auto-submit when you stop. You can play back your clip in the chat.
- **Emotion-adaptive chat**: the chat background tints to match the detected emotion.
- **Charts**: the student's emotion distribution (ApexCharts bar) and the campus emotion mix (Chart.js doughnut).
- **Admin workflow**: inline status dropdowns, a priority filter, a reply modal, an in-page PDF report viewer and an alert feed.
- **Responsive layout**: a sidebar for desktop and a collapsible menu for mobile.

## Run locally

```bash
git clone https://github.com/Rania-k/voice-emotion-complaints-frontend.git
cd voice-emotion-complaints-frontend
python3 -m http.server 8080        # then open http://localhost:8080
```

Microphone access needs `localhost` or HTTPS, so opening the files directly with `file://` won't record.

### Tests

```bash
pip install pytest playwright && playwright install chromium
pytest -q tests
```

The 16 Playwright tests check that every page loads with **no JavaScript errors**, that no internal link is broken, that student and admin login go to the right dashboards, that the chatbot answers, and that the mock API follows the backend contract (for example, an invalid status returns 400 and probabilities sum to 1). CI runs them before each GitHub Pages deploy.

### Regenerating the pages

```bash
python scripts/freeze_from_fullstack.py ../voice-emotion-complaints-fullstack .
npm install && npm run build:css
```

## Clean-up done for the public version

- Removed teammates' photos (replaced with initials avatars) and an unused fake admin login script that broke the admin login page with a JavaScript error.
- Removed broken JavaScript on the landing page (a validator for a login form that doesn't exist there), a stylesheet link that returned 404, and an unused `recorder-js@latest` script loaded from a CDN.
- Fixed placeholder `mailto:` and `tel:` links, and added a poster image and darkening to the hero video so the headline stays readable while the video loads.

## Team

Final-year project, Group 6, Albukhary International University (2025): **Rania Kherba**, S M Asiful Islam Saky, Ahmed Dugje Kadiri. MIT licence. The AIU name and logo belong to the university.
