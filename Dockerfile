# Builds the frontend and the backend, then ships one small image where the
# Go server serves the API at /evaluate and the built frontend at /.

# 1. Frontend: static files in /frontend/dist
FROM node:22-alpine AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2. Backend: a static binary
FROM golang:1.24-alpine AS backend
WORKDIR /backend
COPY backend/go.mod ./
RUN go mod download
COPY backend/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /server ./cmd/server

# 3. Runtime: no shell or package manager, runs as a non-root user
FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=backend /server /server
COPY --from=frontend /frontend/dist /static
ENV PORT=8080 STATIC_DIR=/static
EXPOSE 8080
ENTRYPOINT ["/server"]
