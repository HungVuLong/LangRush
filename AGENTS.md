# LangRush Repository — Agent Guidance

This repository contains a full-stack implementation of **LangRush**, a real-time multiplayer language-learning racing game.

## Project Structure

```
LangRush/
├── frontend/          # React 18 + TypeScript + Vite + Tailwind + Phaser.js
├── backend/           # Spring Boot 3 + PostgreSQL + Flyway
├── ai-pipeline/       # Python + OpenAI/Claude for content generation
├── docker/            # Docker Compose for local development
├── prototype/         # Original vanilla JS prototype (reference)
├── SKILL.md           # Architecture guardrails (source of truth)
├── LangRush_PRD.md    # Product Requirements Document
└── README.md          # Setup and development guide
```

## Key Documents

- **`SKILL.md`** — Authoritative architecture rules (Firebase RTDB for high-frequency state, PostgreSQL for persistence, server-side validation, shared game logic)
- **`LangRush_PRD.md`** — Product requirements with phased roadmap (Phase 1: Solo, Phase 2: Party 2P, Phase 3: Party 8P + sabotage, Phase 4: Mobile, Phase 5: AI content)
- **`README.md`** — Setup commands and development guide

## Tech Stack (from SKILL.md)

| Layer | Technology |
|-------|------------|
| Frontend | React (Vite) + Tailwind CSS |
| Game Engine | Phaser.js (HTML5 Canvas), embedded in React |
| Mobile | React Native + react-native-webview (shared Phaser logic) |
| Real-time & Auth | Firebase (Realtime DB for high-frequency, Firestore for metadata) |
| Backend API & DB | Spring Boot (Java 17) + PostgreSQL |
| AI Content Pipeline | Python + OpenAI/Claude API (batch pre-generation) |
| Deployment | Docker + Nginx on Ubuntu VPS; Vercel (frontend); Expo (mobile) |

## Critical Architecture Rules

1. **Firebase Realtime Database** for high-frequency game state (position, race progress, sabotage); Firestore only for low-frequency metadata
2. **PostgreSQL is the single source of truth** for persistent data (profiles, match history, flashcard datasets)
3. **Never expose correct answers to client** before submission; all answer validation in Spring Boot
4. **Spring Boot verifies Firebase Auth token** via Admin SDK on every request
5. **Game logic (Phaser scenes, checkpoint/path logic, scoring) shared** between web and mobile — never fork per platform
6. **AI content pipeline pre-generates** into PostgreSQL; runtime never calls OpenAI/Claude

## Development Commands

### Frontend
```bash
cd frontend
npm install          # Install dependencies
npm run dev          # Start dev server (port 3000)
npm run build        # Production build
npm run lint         # ESLint
npm run typecheck    # TypeScript check
```

### Backend
```bash
cd backend
./mvnw spring-boot:run    # Run dev server (port 8080)
./mvnw test               # Run tests
./mvnw clean package      # Build JAR
./mvnw flyway:migrate     # Run migrations
```

### AI Pipeline
```bash
cd ai-pipeline
pip install -r requirements.txt
cp .env.example .env
# Edit .env with API keys
python -m src.generate --all --count 50
```

### Docker (Full Stack)
```bash
cd docker
cp .env.example .env
# Edit .env
docker-compose up -d
```

## Game Mechanics (MVP Phase 1 — Solo Practice)

- **6 checkpoints** per race, max 24 steps
- **3 paths** at each checkpoint: Easy (+1, 1s stun), Medium (+2, 2s stun), Hard (+4, back 1, 3.5s stun)
- **Question types**: Easy=translation, Medium=image recognition, Hard=sentence translation
- **SRS (SM-2 algorithm)** persists in localStorage (frontend) and PostgreSQL (backend)
- **Phaser.js** renders track, checkpoints, animated player token

## Agent Workflow

1. Read `SKILL.md` first for any LangRush project work
2. Follow the phased roadmap in `LangRush_PRD.md` (currently at Phase 1)
3. Frontend: React components in `frontend/src/components/`, Phaser scene in `GameCanvas.tsx`
4. Backend: Controller → Service → Repository layering strictly
5. Database changes via Flyway migrations in `backend/src/main/resources/db/migration/`
4. AI content: Run pipeline to populate PostgreSQL, never at runtime

## Current Implementation Status

- ✅ Frontend: React + Vite + Tailwind + Phaser integration (Solo Practice playable)
- ✅ Backend: Spring Boot with User, Vocabulary, SRS, Match entities + repositories + controllers
- ✅ Database: Flyway migration for initial schema
- ✅ AI Pipeline: Python script for batch LLM generation
- ✅ Docker: Compose for Postgres + Backend + Frontend + AI
- 🔄 Firebase integration: Config ready, auth hook needed
- 🔄 Party Mode: Backend APIs exist, frontend lobby not built
- 🔄 Mobile: Not started

## Testing

- Frontend: No test framework configured yet (add Vitest + React Testing Library)
- Backend: JUnit + Testcontainers for integration tests
- AI Pipeline: Manual validation of generated content