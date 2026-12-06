# RoadWatch-FSD — Smart Road Safety & Infrastructure Intelligence Platform

RoadWatch-FSD is a full-featured smart-city road safety monitoring, civic defect auditing, financial transparency, AI-assisted reporting, and emergency dispatch web application built with React, Vite, Tailwind CSS, Recharts, and Framer Motion.

## Features

- **Dashboard Overview (`/`)**: Real-time safety KPIs, monthly incident vs. resolution area charts, zone distribution donut chart, safety performance vs. target line chart, high-risk zone rankings, live activity timeline, and live alert feed.
- **Live Road Map (`/live-map`)**: Interactive Bengaluru metro vector map with coordinate-projected incident markers, severity/type filters, traffic density monitor, repair crew dispatch controls, and an interactive **Report Road Incident** modal.
- **Budget Transparency (`/budget`)**: Fund utilization radial gauge, monthly sanctioned vs. spent trends, district-wise spending comparison, fund allocation breakdown, searchable/filterable contractor accountability table, and CSV export.
- **RoadWatch AI Assistant (`/roadwatch-ai`)**: Multi-mode AI assistant (`Defect Detector`, `Traffic Intelligence`, `Budget Audit`, `General Civic Help`) with mode-aware prompt suggestions, image upload analysis, voice input (Web Speech API with fallback), predictive high-risk roads, camera anomaly feed, and direct report logging into the central ledger.
- **My Reports & Complaints (`/my-reports`)**: Searchable/filterable citizen complaint ledger, interactive stage-by-stage audit timeline with stage progression controls, **Submit New Report** modal, CSV export, resolution velocity & defect categorization charts, and field operations logs.
- **Emergency Dispatch RoadSoS (`/roadsos`)**: Quick emergency dispatch protocols (Ambulance, Hospital, Police, Hazard Broadcast) with active SOS dispatch tracking, searchable responders list, interactive 5-facility HUD emergency vector map with dynamic routing, and ward response-time analytics.
- **Persistent State & Theme**: Dark/light theme toggle (`localStorage`) and cross-page state synchronization via `RoadWatchContext`.

## Tech Stack

- **Frontend**: React 19, React Router DOM 7, Vite 8
- **Styling**: Tailwind CSS 4 + CSS custom properties (Glassmorphism dark/light themes)
- **Charts & Animation**: Recharts 3, Framer Motion 12, Lucide React

## Local Setup

```bash
npm install
npm run dev
```

To create a production build:

```bash
npm run build
```
