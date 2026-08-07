# Phase 3 — Subjects API

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver (Spring Boot + Python FastAPI + MySQL +
React). Read `CLAUDE.md` at the repo root first and follow it strictly.

**Already done:**
- Phase 0: MySQL schema, repo skeleton
- Phase 1: Spring Boot entities + repositories + health check
- Phase 2: JWT auth — `POST /api/auth/signup`, `POST /api/auth/login`, `JwtAuthFilter`,
  `CurrentUserService.getCurrentUser()`, `GlobalExceptionHandler`, all non-auth routes protected

This is Phase 3 of 10. Goal: **create, list, and delete subjects, strictly scoped to the logged-in
user.** Small phase, but it establishes the ownership-check pattern that notes and chat both reuse.

## Task

### 1. DTOs — `com.studybuddy.dto`

- `CreateSubjectRequest` — `name`, with `@NotBlank` and `@Size(max = 100)`
- `SubjectResponse` — `id`, `name`, `createdAt`, `chunkCount` (how many note chunks this subject has)

`chunkCount` matters: on the subjects list screen I want to see at a glance which subjects actually
have notes loaded, so the user isn't asking questions against an empty subject.

### 2. Service — `com.studybuddy.service.SubjectService`

- `SubjectResponse create(CreateSubjectRequest req)` — attach to `currentUserService.getCurrentUser()`.
  If this user already has a subject with the same name (case-insensitive), reject with a clear 400.
- `List<SubjectResponse> listForCurrentUser()` — newest first
- `void delete(Long subjectId)` — must call the shared ownership check first; DB cascade removes
  the subject's chunks and history
- `Subject getOwnedSubjectOrThrow(Long subjectId)` — **make this public.** It loads the subject,
  throws `NotFoundException` if it doesn't exist and `ForbiddenException` if it belongs to another
  user. Phases 5 and 6 will call this on every notes/chat request. This one method is the whole
  multi-tenancy story for the app.

### 3. Controller — `com.studybuddy.controller.SubjectController`

| Method | Path | Returns |
|---|---|---|
| POST | `/api/subjects` | 201 + `SubjectResponse` |
| GET | `/api/subjects` | 200 + `List<SubjectResponse>` |
| DELETE | `/api/subjects/{id}` | 204 no content |

`@Valid` on the create body. No user id in any path or body — it always comes from the JWT.

### 4. Tests

An integration test class (`@SpringBootTest` + `MockMvc`) covering the cases I actually care about:
- create → then list → the new subject is there with `chunkCount = 0`
- **user B cannot see user A's subjects** in the list
- **user B gets 403, not 404**, when deleting user A's subject (and 404 for an id that truly
  doesn't exist — the distinction should be deliberate)
- no token → 401
- blank name → 400

Use a fresh in-test signup for each user rather than seeded fixtures.

## Constraints

- No update/rename endpoint. Not needed for v1.
- No pagination. A student has a handful of subjects.
- Do not return the `Subject` entity from the controller — always `SubjectResponse`.
- Do not add a `user_id` request parameter anywhere. Deriving identity from the token is the point.

## Verify before moving on

```bash
TOKEN=<from login>
curl -X POST localhost:8080/api/subjects -H "Authorization: Bearer $TOKEN" \
     -H 'Content-Type: application/json' -d '{"name":"Java Basics"}'
curl localhost:8080/api/subjects -H "Authorization: Bearer $TOKEN"
curl -X DELETE localhost:8080/api/subjects/1 -H "Authorization: Bearer $TOKEN"
```

- [ ] Two different users' subject lists are fully isolated
- [ ] Deleting someone else's subject returns 403
- [ ] `./mvnw clean test` passes

## Commit

`feat(backend): subjects CRUD scoped to the authenticated user`
