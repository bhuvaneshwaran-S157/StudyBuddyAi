# StudyBuddy Frontend

React + Vite + Tailwind CSS v4. Talks only to the Spring Boot backend
(`studybuddy-backend`, port 8080) - never directly to the Python embedding
service.

## Setup

```bash
npm install
cp .env.example .env   # fill in VITE_API_URL if it differs from the default
```

## Run

```bash
npm run dev
```

Serves on http://localhost:5173. The Spring Boot backend must be running on
port 8080 (see `studybuddy-backend/README` equivalent - `./mvnw spring-boot:run`).

## Build

```bash
npm run build
```
