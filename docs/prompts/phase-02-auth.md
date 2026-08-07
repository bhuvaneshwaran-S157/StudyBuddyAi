# Phase 2 — Auth: JWT + Spring Security

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver (Spring Boot + Python FastAPI + MySQL +
React). Read `CLAUDE.md` at the repo root first and follow it strictly.

**Already done:**
- Phase 0: MySQL schema (`users`, `subjects`, `note_chunks`, `chat_history`), repo skeleton
- Phase 1: Spring Boot app in `studybuddy-backend/` — entities, repositories, `GET /api/health`,
  `ddl-auto=validate`

This is Phase 2 of 10. Goal: **signup, login, and JWT-protected routes.** Every later feature
(subjects, notes, chat) is scoped to the logged-in user, so this has to be right before anything else.

Keep it minimal and explainable. I need to be able to describe the whole auth flow in an interview
without hand-waving.

## Task

### 1. Dependencies

Add `spring-boot-starter-security` and JJWT (`io.jsonwebtoken:jjwt-api`, `jjwt-impl` runtime,
`jjwt-jackson` runtime — latest 0.12.x).

### 2. Config

In `application-local.properties` (gitignored), add:
- `app.jwt.secret` — generate a random 256-bit base64 secret and put it there
- `app.jwt.expiration-ms=86400000` (24 hours)

Add the same keys as placeholders to `application-local.properties.example`.

### 3. DTOs — `com.studybuddy.dto`

- `SignupRequest` — `name`, `email`, `password`. Bean Validation: `@NotBlank` on all,
  `@Email` on email, `@Size(min = 6)` on password.
- `LoginRequest` — `email`, `password`, both `@NotBlank`.
- `AuthResponse` — `token`, `userId`, `name`, `email`. **Never include the password hash.**

### 4. JWT utility — `com.studybuddy.security.JwtUtil`

Three small methods, each commented with one plain-English line about what a JWT is doing here:
- `String generateToken(Long userId, String email)` — subject = userId as string, email as a claim,
  issued-at and expiry set from config
- `Long extractUserId(String token)`
- `boolean isTokenValid(String token)` — returns false on expiry or bad signature, never throws
  out to the caller

### 5. Auth filter — `com.studybuddy.security.JwtAuthFilter`

Extends `OncePerRequestFilter`. For each request:
- Read the `Authorization` header; if it doesn't start with `Bearer `, continue the chain untouched
- Otherwise validate the token; if valid, load the user and set an authenticated
  `UsernamePasswordAuthenticationToken` (principal = the `User` entity, empty authorities) into the
  `SecurityContext`
- If invalid, do **not** throw — just leave the context empty and let Spring Security return 401

### 6. Security config — `com.studybuddy.config.SecurityConfig`

Modern lambda-style `SecurityFilterChain` bean:
- CSRF disabled (we're a stateless JSON API — add a comment saying why that's safe here)
- Session policy `STATELESS`
- Permit: `POST /api/auth/**`, `GET /api/health`
- Everything else `.authenticated()`
- Register `JwtAuthFilter` before `UsernamePasswordAuthenticationFilter`
- `BCryptPasswordEncoder` bean
- CORS enabled for `http://localhost:5173` (methods GET/POST/DELETE/OPTIONS, all headers) so the
  React frontend in Phase 7 can talk to this without another round of config

### 7. Service + controller

`com.studybuddy.service.AuthService`:
- `signup()` — reject a duplicate email with a clear error, BCrypt-hash the password, save, return
  an `AuthResponse` with a fresh token
- `login()` — look up by email, `passwordEncoder.matches(...)`, return `AuthResponse`. On failure
  return **the same generic message** for "no such user" and "wrong password" (don't leak which
  emails are registered)

`com.studybuddy.controller.AuthController`:
- `POST /api/auth/signup` → 201 with `AuthResponse`
- `POST /api/auth/login` → 200 with `AuthResponse`
- `@Valid` on both request bodies

### 8. Current-user helper — `com.studybuddy.security.CurrentUserService`

One method: `User getCurrentUser()` that pulls the authenticated `User` out of the
`SecurityContext`, throwing a clear 401-mapped exception if absent. **Every phase after this one
uses this to scope data to the logged-in user** — make it obvious and easy to call.

### 9. Global exception handler — `com.studybuddy.exception.GlobalExceptionHandler`

`@RestControllerAdvice` mapping:
- `MethodArgumentNotValidException` → 400 with the first field error message
- a custom `NotFoundException` → 404
- a custom `UnauthorizedException` → 401
- a custom `ForbiddenException` → 403
- `Exception` → 500 with a generic message (log the real one server-side)

Response shape everywhere: `{ "error": "message" }`. No stack traces to the client.

## Constraints

- No refresh tokens, no roles/authorities, no email verification, no password reset. Out of scope.
- No `UserDetailsService`/`DaoAuthenticationProvider` ceremony — the filter sets the context directly.
  Simpler to read and simpler to explain.
- Do not store the JWT in the database. It's stateless; that's the point.
- Do not log tokens or passwords.

## Verify before moving on

Show me these working:

```bash
# signup -> expect 201 + token
curl -s -X POST localhost:8080/api/auth/signup -H 'Content-Type: application/json' \
  -d '{"name":"Aishwarya","email":"a@test.com","password":"secret123"}'

# duplicate signup -> expect 400 with a clear error
# login with wrong password -> expect 401, generic message
# login correct -> expect 200 + token
TOKEN=<paste>

# protected route without token -> expect 401
curl -i localhost:8080/api/subjects

# health without token -> still 200
curl -i localhost:8080/api/health
```

- [ ] `SELECT password FROM users;` shows a BCrypt hash (`$2a$...`), never plain text
- [ ] `./mvnw clean test` passes

## Commit

`feat(backend): JWT auth with signup, login, and Spring Security filter chain`
