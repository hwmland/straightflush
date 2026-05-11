# StraightFlush — Frontend

React + TypeScript frontend built with [Vite](https://vitejs.dev/).

## Prerequisites

- Node.js 20+
- Yarn

## Setup

### Install dependencies

```bash
cd frontend
yarn install
```

## Running locally

```bash
yarn dev
```

The dev server starts at `http://localhost:5173`. API requests to `/api` are automatically proxied to the backend at `http://localhost:8000` (configured in `vite.config.ts`).

> **Note:** Make sure the backend is running before using any API features.

## Building for production

```bash
yarn build
```

The output is written to `dist/`. In production, these files are served by the Python backend (FastAPI `StaticFiles`). See the root `README.md` for Docker instructions.

## Project structure

```
frontend/
├── public/             # Static assets (favicon, etc.)
├── src/
│   ├── main.tsx        # React entry point
│   ├── App.tsx         # Root component
│   └── vite-env.d.ts   # Vite type declarations
├── index.html          # HTML entry point
├── package.json        # Dependencies & scripts
├── tsconfig.json       # TypeScript configuration
├── vite.config.ts      # Vite configuration (inc. API proxy)
└── README.md           # This file
```
