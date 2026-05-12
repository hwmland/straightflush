# Stage 1: Build frontend
FROM node:20-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/yarn.lock* ./
RUN yarn install --frozen-lockfile
COPY frontend/ ./
RUN yarn build

# Stage 2: Run backend + serve frontend
FROM python:3.12-slim
WORKDIR /app

COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./
RUN cp -r data/ data-defaults/

# Copy built frontend into static/ so FastAPI serves it
COPY --from=frontend-build /app/frontend/dist ./static/

EXPOSE 8000

CMD ["sh", "-c", "cp -n data-defaults/* data/ 2>/dev/null; exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]
