# StraightFlush

Planning Poker application for agile teams.

## Project structure

| Directory                       | Description                        |
| ------------------------------- | ---------------------------------- |
| [backend/](backend/README.md)   | Python (FastAPI) backend           |
| [frontend/](frontend/README.md) | React + TypeScript (Vite) frontend |

## Local development

Run backend and frontend separately during development:

### Backend

```bash
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1   # Windows PowerShell
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
yarn install
yarn dev
```

The Vite dev server (`http://localhost:5173`) proxies `/api` requests to the backend (`http://localhost:8000`).

## Docker (production)

Build and run as a single container:

```bash
docker build -t straightflush .
docker run -p 8000:8000 straightflush
```

The application will be available at `http://localhost:8000`. The backend serves both the API and the frontend static files.

## Docker Compose (Portainer / self-hosting)

Create a `docker-compose.yaml` (or paste the stack definition into Portainer):

```yaml
version: "3.9"

services:
  straightflush:
    image: ghcr.io/hwmland/straightflush:latest
    container_name: straightflush
    restart: unless-stopped
    ports:
      - "3301:8000"
    environment:
      - ORGANIZER_PWD=change-me-organizer-secret # required – password to create/manage sessions
      - SPY_PWD=change-me-spy-secret # optional – password to view live stats
    volumes:
      - ./data:/app/data # persists config.yaml and sessions.yaml on the host
```

> **Important:** Replace the example passwords with strong, unique values before deploying.

Start the stack:

```bash
docker compose up -d
```

The `./data` directory on the host will contain:

| File            | Purpose                            |
| --------------- | ---------------------------------- |
| `config.yaml`   | Application and card-deck settings |
| `sessions.yaml` | Persisted planning-poker sessions  |

You can edit `config.yaml` on the host and restart the container to apply changes.
