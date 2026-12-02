# LangRush

A real-time multiplayer language-learning racing game. Players race along a 2D track, choosing between question paths of increasing difficulty and reward at every checkpoint.

## Tech Stack

- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS
- **Game Engine**: Phaser.js 3 (HTML5 Canvas) embedded in React
- **Real-time & Auth**: Firebase (Realtime Database for high-frequency state, Firestore for metadata)
- **Backend**: Spring Boot 3 + PostgreSQL
- **AI Content Pipeline**: Python + OpenAI/Claude API (batch pre-generation)
- **Deployment**: Docker + Nginx on Ubuntu VPS; Frontend on Vercel; Mobile via Expo

## Project Structure

```
LangRush/
├── frontend/           # React + Vite + TypeScript + Phaser
├── backend/            # Spring Boot + PostgreSQL
├── ai-pipeline/        # Python AI content generation
├── docker/             # Docker Compose for local dev
└── prototype/          # Original vanilla JS prototype
```

## Quick Start (Local Development)

### Prerequisites

- Node.js 20+
- Java 17+
- PostgreSQL 16 (or use Docker)
- Python 3.11+ (for AI pipeline)

### Using Docker Compose (Recommended)

```bash
cd docker
cp .env.example .env
# Edit .env with your Firebase credentials
docker-compose up -d
```

This starts:
- PostgreSQL on port 5432
- Backend API on port 8080
- Frontend on port 3000

### Manual Setup

#### Frontend

```bash
cd frontend
npm install
npm run dev
```

#### Backend

```bash
cd backend
./mvnw spring-boot:run
```

#### AI Pipeline

```bash
cd ai-pipeline
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your API keys
python -m src.generate --all --count 50
```

## Game Mechanics

### Checkpoint System

At each checkpoint, players choose one of three paths:

| Path | Format | Reward | Penalty |
|------|--------|--------|---------|
| Easy | Vocabulary translation (MC) | +1 step | Stun 1s |
| Medium | Image-based vocabulary (MC) | +2 steps | Stun 2s |
| Hard | Sentence translation (MC) | +4 steps | Back 1 step + Stun 3.5s |

### Game Modes

1. **Solo Practice** - Endless run / time attack with SRS integration
2. **Party Mode** - 2-8 players, real-time race with sabotage items

### Spaced Repetition (SRS)

- Uses SM-2 algorithm
- Tracks ease factor, interval, review count per word per user
- Prioritizes forgotten words in subsequent runs

## Architecture Rules (from SKILL.md)

1. **Firebase Realtime Database** for high-frequency state (position, race progress, sabotage)
2. **Firestore** only for low-frequency metadata (room settings, player list)
3. **PostgreSQL** is the single source of truth for persistent data
4. **Never expose correct answers** to client before submission
5. **All validation server-side** in Spring Boot
6. **Firebase Auth token verified** via Admin SDK on every request
7. **Game logic shared** between web and mobile (Phaser scene module)

## Development Commands

```bash
# Frontend
cd frontend
npm run dev        # Start dev server
npm run build      # Production build
npm run lint       # ESLint
npm run typecheck  # TypeScript check

# Backend
cd backend
./mvnw spring-boot:run    # Run dev server
./mvnw test               # Run tests
./mvnw clean package      # Build JAR

# AI Pipeline
cd ai-pipeline
python -m src.generate --help
python -m src.generate --all --count 100
```

## Environment Variables

See `.env.example` in each service directory.

## Deployment

- **Backend/DB**: Docker on Ubuntu VPS behind Nginx
- **Frontend**: Vercel (static build)
- **Mobile**: Expo build (wraps web Phaser canvas in WebView)

## License

MIT