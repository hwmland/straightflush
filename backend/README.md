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

```powershell
python run.py --organizer-pwd <your-password> --reload
```

The `--organizer-pwd` flag can be replaced by the `ORGANIZER_PWD` environment variable:

```powershell
$env:ORGANIZER_PWD="your-password"; python run.py --reload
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
│   ├── sessions.py     # Session manager and data model
│   └── config.py       # YAML configuration loader
├── data/
│   ├── config.yaml     # Application configuration (cards, app metadata)
│   └── sessions.yaml   # Session data (git-ignored)
├── run.py              # CLI entry point (--organizer-pwd, --host, --port, --reload)
├── requirements.txt    # Python dependencies
└── README.md           # This file
```

## Configuration

Application configuration is stored in `data/config.yaml` (app metadata, default card values).
Session data is stored in `data/sessions.yaml` and is git-ignored.

## Production

In production (Docker), the backend also serves the built frontend static files from a `static/` directory. See the root `README.md` for Docker instructions.
