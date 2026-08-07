# Phase 7 — React Scaffold + Auth Pages

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver. Read `CLAUDE.md` at the repo root first
and follow it strictly.

**Backend is done and running on `http://localhost:8080`:**
- `POST /api/auth/signup` — `{name, email, password}` → 201 `{token, userId, name, email}`
- `POST /api/auth/login` — `{email, password}` → 200 `{token, userId, name, email}`
- Everything else needs `Authorization: Bearer <token>`; errors come back as `{"error": "message"}`
- CORS already allows `http://localhost:5173`

This is Phase 7 of 10. Goal: **a Vite + React + Tailwind v4 app where I can sign up, log in, stay
logged in across refreshes, and log out.** No subjects or chat yet — those are Phases 8 and 9.

## Task

Build in `studybuddy-frontend/`.

### 1. Scaffold

`npm create vite@latest . -- --template react` (JavaScript, not TypeScript — keeping this readable).
Then `react-router-dom` and `axios`.

### 2. Tailwind CSS v4 — do this the v4 way

Install `tailwindcss` and `@tailwindcss/vite`. Add the plugin to `vite.config.js`. In
`src/index.css`, the entire Tailwind setup is:

```css
@import "tailwindcss";
```

**Do not** create a `tailwind.config.js` with a `content` array, and **do not** use
`@tailwind base; @tailwind components; @tailwind utilities;`. That's the v3 setup and it will not
work here. If you want custom colors, use a `@theme { }` block in the CSS.

Verify Tailwind is live before writing any real UI — throw a red `bg-red-500` div on screen, confirm
it's red, then remove it. Debugging "why are my classes not applying" halfway through a form is a waste.

### 3. API layer — `src/api/client.js`

A single axios instance, base URL `http://localhost:8080/api` from `VITE_API_URL` in `.env`
(commit `.env.example`).

Two interceptors:
- **request** — attach `Authorization: Bearer <token>` from localStorage if present
- **response** — on 401, clear stored auth and redirect to `/login`; on any error, normalize it to a
  readable string from `error.response.data.error`, falling back to a network message. Every
  component should be able to just show `err.message` — that keeps error handling out of the UI.

Then `src/api/auth.js` with `signup(name, email, password)` and `login(email, password)`.

### 4. Auth state — `src/context/AuthContext.jsx`

A React Context (`useState` + `useContext`, no Redux) exposing `{ user, token, login, signup, logout,
loading }`. Persist `token` and `user` to localStorage; rehydrate on mount so a refresh doesn't log me
out. `logout` clears storage and navigates to `/login`.

### 5. Routing — `src/App.jsx`

| Route | Component | Access |
|---|---|---|
| `/login` | `LoginPage` | public |
| `/signup` | `SignupPage` | public |
| `/subjects` | placeholder "Subjects — coming in Phase 8" | protected |
| `/` | redirect → `/subjects` if logged in, else `/login` | — |
| `*` | simple 404 | — |

`ProtectedRoute` component: if no token, `<Navigate to="/login" replace />`.

### 6. Shared UI — `src/components/`

Small, reusable, no component library:
- `Button.jsx` — variants primary/secondary/danger, `loading` prop that disables and shows a spinner
- `Input.jsx` — label, error text, proper `htmlFor`/`id` pairing
- `Card.jsx` — white panel, rounded, subtle shadow
- `ErrorAlert.jsx` — red banner, dismissible
- `Spinner.jsx`
- `Navbar.jsx` — app name on the left, user's name + logout on the right; hidden when logged out

### 7. Pages — `src/pages/`

`LoginPage.jsx` — centered card, email + password, "Log in" button, link to signup.
`SignupPage.jsx` — name, email, password, confirm password, link to login.

Both must handle, visibly:
- client-side validation before submitting (required fields, valid email format, password ≥ 6 chars,
  passwords match on signup)
- a loading state on the button while the request is in flight, with the form disabled
- the server error rendered in `ErrorAlert` — e.g. duplicate email, wrong credentials
- redirect to `/subjects` on success

### 8. Visual direction

Clean and calm — this is a study tool, not a dashboard. Pick one accent color and use it
consistently. Generous whitespace, readable type, obvious focus states on inputs and buttons for
keyboard users. Mobile-friendly via Tailwind's responsive classes. Don't over-decorate; restraint
reads better than gradients everywhere.

## Constraints

- No TypeScript, no Redux/Zustand, no component library (MUI, shadcn, Chakra), no form library
  (Formik, react-hook-form). Plain `useState` is enough at this size and I need to be able to
  explain every line.
- Do not call the Python service (`:8000`) from the frontend. Ever. React talks only to Spring Boot.
- Do not decode or inspect the JWT client-side — just store it and send it.
- No Tailwind v3 config patterns (see section 2).

## Verify before moving on

With the backend running:

- [ ] `npm run dev` serves on 5173 with Tailwind styles clearly applied
- [ ] Sign up a new user → lands on `/subjects` placeholder
- [ ] Refresh the page → still logged in
- [ ] Log out → redirected to `/login`; visiting `/subjects` directly bounces to `/login`
- [ ] Log in with a wrong password → red error banner, no crash, button re-enables
- [ ] Sign up with an existing email → the backend's error message is displayed
- [ ] Stop the backend → attempt login → a readable "can't reach server" message, not a silent hang
- [ ] `npm run build` succeeds with no errors

## Commit

`feat(frontend): Vite + React + Tailwind v4 scaffold with auth pages and protected routing`
