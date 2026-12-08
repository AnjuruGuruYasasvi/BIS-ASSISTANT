# BIS MITRA — Predictive BIS Compliance Assistant

BIS MITRA is a full-stack web application for Bureau of Indian Standards (BIS) compliance discovery, predictive test report auditing, Manakonline CRS/ISI filing guidance, QCO monitoring, and RAG-assisted regulatory Q&A.

## Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Motion (`motion/react`), Lucide icons
- **Backend**: Express (`server.ts` + `server/app.ts`) serving Vite in development and static `dist/` in production
- **Database**: SQLite via Node.js built-in `node:sqlite` (`data/bismitra.db`) with tables `users`, `password_resets`, `standards`, `qco_updates`, `compliance_audits`, `audit_findings`, and `copilot_messages`
- **AI & RAG**: `@google/genai` (`gemini-4-hydrogen`) grounded against indexed Indian Standards and QCO records in SQLite

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and set your Gemini API key:
   ```bash
   cp .env.example .env
   ```
   Set `GEMINI_API_KEY` in `.env` (required for live **BIS Copilot** chat responses and AI-assisted report extraction).

3. **Run in development** (Port 3000):
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. **Build and run in production**:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

5. **Run automated tests**:
   ```bash
   npm test
   ```
