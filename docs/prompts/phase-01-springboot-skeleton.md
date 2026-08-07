# Phase 1 — Spring Boot Skeleton: Entities, Repositories, DB Connection

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver (Spring Boot + Python FastAPI + MySQL +
React). Read `CLAUDE.md` at the repo root first — it defines architecture, code style, and what is
out of scope. Follow it strictly.

**Already done (Phase 0):** repo skeleton, `db/schema.sql` run against local MySQL creating the
`users`, `subjects`, `note_chunks`, `chat_history` tables, `.gitignore`, and
`application-local.properties.example`.

This is Phase 1 of 10. Goal: a Spring Boot app that **boots, connects to MySQL, and correctly maps
all four existing tables**. No business logic, no auth, no endpoints beyond a health check.

Getting the JPA mapping right against a hand-written schema is the whole point of this phase —
if `embedding` or the foreign keys are mapped wrong, everything downstream breaks in confusing ways.

## Task

Generate the Maven project in `studybuddy-backend/` with base package `com.studybuddy`.

### 1. `pom.xml`

Java 21, latest stable Spring Boot 3.x parent. Dependencies, and nothing more:
`spring-boot-starter-web`, `spring-boot-starter-data-jpa`, `spring-boot-starter-validation`,
`mysql-connector-j` (runtime), `lombok` (optional), `spring-boot-starter-test` (test).

Include the Maven wrapper (`mvnw`, `mvnw.cmd`, `.mvn/`).

**Do not add Spring Security yet** — that's Phase 2.

### 2. Configuration

`application.properties` (committed, no secrets):
- `spring.application.name=studybuddy`
- `server.port=8080`
- `spring.datasource.url=jdbc:mysql://localhost:3306/studybuddy?useSSL=false&serverTimezone=UTC`
- `spring.jpa.hibernate.ddl-auto=validate` — **critical**: the schema is owned by `schema.sql`,
  Hibernate must never alter it
- `spring.jpa.show-sql=true` and readable SQL formatting (helpful while learning)
- `spring.profiles.active=local`

`application-local.properties` (gitignored): DB username + password. Create it with my real local
values — ask me for them if you don't know them.

### 3. Entities — `com.studybuddy.entity`

Four classes matching the schema **exactly**. Use Lombok `@Data`, `@NoArgsConstructor`,
`@AllArgsConstructor`.

- **`User`** → `users`. Fields: `id`, `name`, `email`, `password`, `createdAt`.
- **`Subject`** → `subjects`. Fields: `id`, `name`, `createdAt`, plus
  `@ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "user_id") private User user;`
- **`NoteChunk`** → `note_chunks`. Fields: `id`, `content` (`@Column(columnDefinition = "TEXT")`),
  `embedding` (map the JSON column as a **`String`** with `@Column(columnDefinition = "JSON")`),
  `createdAt`, plus `@ManyToOne(fetch = FetchType.LAZY)` `Subject subject` on `subject_id`.
- **`ChatHistory`** → `chat_history`. Fields: `id`, `question`, `answer`, `createdAt`, plus
  `@ManyToOne(fetch = FetchType.LAZY)` `Subject subject`.

Important mapping rules:
- Map `embedding` as a plain `String`, **not** `List<Double>` and **not** with a custom
  `AttributeConverter`. Spring Boot never parses this column — only the Python service reads and
  writes it. Add a comment on the field saying exactly that.
- Use `@Id @GeneratedValue(strategy = GenerationType.IDENTITY)` on every id.
- Set `createdAt` with `@PrePersist` if null, so we don't depend on the DB default.
- Never expose entities directly from controllers later — DTOs come in Phase 2+.

### 4. Repositories — `com.studybuddy.repository`

Four interfaces extending `JpaRepository<T, Long>`:
- `UserRepository` — add `Optional<User> findByEmail(String email);` and `boolean existsByEmail(String email);`
- `SubjectRepository` — add `List<Subject> findByUserId(Long userId);` and `Optional<Subject> findByIdAndUserId(Long id, Long userId);`
- `NoteChunkRepository` — add `List<NoteChunk> findBySubjectId(Long subjectId);`
- `ChatHistoryRepository` — add `List<ChatHistory> findBySubjectIdOrderByCreatedAtAsc(Long subjectId);`

No custom `@Query` yet. Method names only.

### 5. Health check

`com.studybuddy.controller.HealthController` with `GET /api/health` returning
`{ "status": "ok", "service": "studybuddy-backend" }`. This is how I'll confirm the app is alive
throughout the whole project.

### 6. One smoke test

A single `@SpringBootTest` that asserts the application context loads. If the JPA mapping doesn't
match the DB, `ddl-auto=validate` will fail this test — which is exactly the safety net I want.

## Constraints

- No controllers other than `HealthController`. No services. No auth. No CORS config yet.
- Do not change `db/schema.sql`. If an entity doesn't validate, fix the entity, not the schema —
  unless the schema is genuinely wrong, in which case tell me before changing it.
- No `@Autowired` on fields — constructor injection via `@RequiredArgsConstructor`.

## Verify before moving on

- [ ] `./mvnw clean test` passes (proves JPA validated against the real schema)
- [ ] `./mvnw spring-boot:run` starts with no errors
- [ ] `curl http://localhost:8080/api/health` returns the ok JSON
- [ ] Startup logs show a MySQL connection, no `ddl-auto` DDL statements
- [ ] `git status` shows `application-local.properties` untracked

## Commit

`feat(backend): Spring Boot skeleton with JPA entities, repositories, and health check`
