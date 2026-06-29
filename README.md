# CivicShield AI: Intelligent Complaint & Feedback Analyzer

CivicShield AI is an intelligent, real-time civic complaint and feedback analysis platform. It leverages state-of-the-art Large Language Models (LLMs) to automatically categorize, triage, and acknowledge citizen complaints while providing city administrators with geospatial hotspots and root-cause analytics.

---

## 🌟 Key Features

1. **AI-Powered Triaging:** Uses Ollama (Qwen2.5) to automatically read citizen complaints, detect sentiment, assess urgency (low to critical), assign the issue to the correct municipal department, and generate a personalized acknowledgment message.
2. **Mobile-First Light Mode UI:** Clean, high-contrast interfaces optimized for outdoor mobile use by citizens on the ground.
3. **Real-Time Admin Command Center:** Server-Sent Events (SSE) instantly push new complaints to the admin dashboard, avoiding page reloads.
4. **Geospatial Hotspot Mapping:** Leaflet maps visualize active problems and recently resolved issues for both admins and public transparency.
5. **Macro-Analytics & Insights:** One-click AI generation of structural trends, geographic hotspots, and policy recommendations based on the 50 most recent municipal complaints.

---

## 🏗 Architecture & Tech Stack

The system is built on a decoupled, microservices-inspired architecture:

| Component | Technology |
| :--- | :--- |
| **Frontend (Citizen & Admin)** | React 19, TypeScript, Vite, React Router v7 |
| **Geospatial Mapping** | Leaflet.js (`react-leaflet`), OpenStreetMap base tiles |
| **Styling** | Vanilla CSS (Mobile-First, Light Mode), Lucide React (Icons) |
| **Backend API** | Node.js, Express.js |
| **Database** | PostgreSQL 16 (Containerized via Docker) |
| **Real-Time Pub/Sub** | Server-Sent Events (SSE) |
| **AI Inference Engine** | Ollama (Locally Hosted LLM) |

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** (v18+)
- **Docker & Docker Compose** (for PostgreSQL)
- **Ollama** (Running locally with the `qwen2.5` model pulled)

### 2. Database Setup
Start the PostgreSQL container:
```bash
docker-compose up -d
```
Then, execute the schema to seed the database tables:
```bash
docker exec -i complaint_db psql -U postgres -d complaint_analyzer < backend/schema.sql
```

### 3. Start the Backend API
```bash
cd backend
npm install
npm run dev
```
The backend runs on `http://localhost:5001`. Ensure Ollama is running locally on port `11434`.

### 4. Start the Frontends
The system contains two distinct React applications:

**Citizen Portal:**
```bash
cd frontend
npm install
npm run dev
```
Runs on `http://localhost:5173`.

**Admin Command Center:**
```bash
cd frontend-admin
npm install
npm run dev --host
```
Runs on `http://localhost:5174`.

---

## 📖 User Workflows

### 👩‍💼 The Citizen Workflow (Filing an Issue)
1. Log in via mobile device and open the **Citizen Portal**.
2. Input a title, description, attach a photo, and use the interactive map to pinpoint the exact GPS coordinates.
3. Upon submission, the **Ollama AI Engine** autonomously determines the `Category`, assesses `Urgency`, performs `Sentiment Analysis`, routes the ticket to the optimal department, and drafts a personalized acknowledgment message.

### 👮‍♂️ The Admin Workflow (Management & Insights)
1. Log in to the **Admin Dashboard** (`/frontend-admin`).
2. A persistent SSE connection immediately updates the live map and queues whenever a new issue is reported.
3. Manage queues, bulk-reassign tickets, or update statuses (e.g., `resolved`).
4. Click **AI Intelligence** to trigger the LLM to scan recent complaints and generate a structured JSON intelligence report detailing geographic hotspots and policy recommendations.

### 🌍 The Public Transparency Workflow
1. Anyone can view the `/public` route without logging in.
2. The **Live Issue Ledger** plots all recent issues—both active and resolved—to enforce civic accountability. 
3. Displays real-time municipal performance metrics, resolution efficiency, and average resolution times.
