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
