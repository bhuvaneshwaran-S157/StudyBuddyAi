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

## Theming

Colours are never hardcoded in components. `src/index.css` defines one set of
semantic tokens (`--surface`, `--fg`, `--brand`, …) twice — once on `:root` for
light, once on `.dark` for dark — and exposes them to Tailwind through
`@theme inline`. A component writes `bg-surface text-fg` once and works in both
themes, so there are almost no `dark:` variants in the codebase.

`src/context/ThemeContext.jsx` owns the choice (`light` / `dark` / `system`,
stored in `localStorage`) and toggles the `dark` class on `<html>`. A tiny
inline script in `index.html` applies the same class before React mounts so a
dark-mode user never sees a white flash on load.
