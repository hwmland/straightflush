# StraightFlush — Backend

Python backend powered by [FastAPI](https://fastapi.tiangolo.com/).

## Prerequisites

- Python 3.12+

## Setup

### 1. Create virtual environment

```bash
cd backend
python -m venv venv
```

### 2. Activate virtual environment

**Windows (PowerShell):**

```powershell
.\venv\Scripts\Activate.ps1
```

**Windows (cmd):**

```cmd
venv\Scripts\activate.bat
```

**Linux / macOS:**

```bash
source venv/bin/activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

## Running locally

```bash
uvicorn app.main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`.

### Verify it works

```bash
curl http://localhost:8000/api/health
```

Expected response: `{"status": "ok"}`

## Project structure

```
backend/
├── app/
│   ├── __init__.py     # Package init
│   ├── main.py         # FastAPI application entry point
│   └── config.py       # YAML configuration loader
├── data/
│   └── config.yaml     # Application configuration / data
├── requirements.txt    # Python dependencies
└── README.md           # This file
```

## Configuration

Application data is stored in `data/config.yaml`. The config is loaded at startup via `app/config.py`.

## Production

In production (Docker), the backend also serves the built frontend static files from a `static/` directory. See the root `README.md` for Docker instructions.
