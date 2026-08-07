# Phase 0 — Repository & Database Setup

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver. A student uploads their own notes for a subject and asks questions; the app retrieves the most semantically similar note chunks and sends them to an LLM so answers are grounded in their own notes.

Three services will eventually run locally:

- Spring Boot backend — port 8080
- Python FastAPI embedding service — port 8000
- React frontend — port 5173

All services share one MySQL database.

No Docker and no dedicated vector database.

## IMPORTANT — Read Documentation First

Before doing anything, read:

1. `CLAUDE.md`
2. `docs/PRD.md`
3. `docs/SYSTEM_DESIGN.md`
4. `docs/ARCHITECTURE.md`
5. `docs/BUILD_PLAN.md` if it exists

These documents are the source of truth for the project.

Follow them strictly.

Do not introduce technologies, libraries, frameworks, design patterns, infrastructure, or features that are not specified in the documentation.

If you believe something additional is necessary, **stop and ask me before adding it**.

---

# Phase 0 Goal

This is **Phase 0 of 10**.

The goal is ONLY:

- clean repository skeleton
- MySQL schema
- local configuration templates
- Git initialization and first commit

## DO NOT:

- write Java application code
- write Python application code
- write JavaScript/React code
- implement authentication
- implement APIs
- implement RAG
- implement embeddings
- implement LLM integration
- start Phase 1

After completing and verifying Phase 0, stop and wait for my instruction.

---

# 1. Repository Structure

Create this at the repository root:

```text
studybuddy/
├── CLAUDE.md
├── docs/
│   ├── PRD.md
│   ├── SYSTEM_DESIGN.md
│   ├── ARCHITECTURE.md
│   └── BUILD_PLAN.md
|   └── prompts/
├── README.md
├── .gitignore
├── db/
│   └── schema.sql
├── studybuddy-backend/
├── studybuddy-embedding-service/
└── studybuddy-frontend/
```

The three application directories must remain empty except for `.gitkeep` files.

`README.md` should contain only:

- one short paragraph describing StudyBuddy AI
- a reference to `BUILD_PLAN.md`

Do not write a large README yet.

---

# 2. MySQL Schema

Create:

```text
db/schema.sql
```

Write the MySQL 8 schema manually.

The schema must contain **exactly these four tables, in this order**:

### `users`

```text
id           BIGINT PRIMARY KEY AUTO_INCREMENT
name         VARCHAR(100) NOT NULL
email        VARCHAR(150) NOT NULL UNIQUE
password     VARCHAR(255) NOT NULL
created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
```

The password column will contain a BCrypt hash. Never store plaintext passwords.

### `subjects`

```text
id           BIGINT PRIMARY KEY AUTO_INCREMENT
user_id      BIGINT NOT NULL
name         VARCHAR(100) NOT NULL
created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
```

`user_id` must reference `users(id)` with:

```text
ON DELETE CASCADE
```

Add an index on `user_id`.

### `note_chunks`

```text
id           BIGINT PRIMARY KEY AUTO_INCREMENT
subject_id   BIGINT NOT NULL
content      TEXT NOT NULL
embedding    JSON NULL
created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
```

`subject_id` must reference `subjects(id)` with:

```text
ON DELETE CASCADE
```

Add an index on `subject_id`.

Add this comment above the `embedding` column:

```text
MySQL has no native vector type, so the 384-float embedding is stored
as a JSON array. This column is written only by the Python embedding
service. NULL means the chunk has not been embedded yet.
```

### `chat_history`

```text
id           BIGINT PRIMARY KEY AUTO_INCREMENT
subject_id   BIGINT NOT NULL
question     TEXT NOT NULL
answer       TEXT NOT NULL
created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
```

`subject_id` must reference `subjects(id)` with:

```text
ON DELETE CASCADE
```

Add an index on `subject_id`.

---

## Schema Requirements

Start the SQL file with:

```sql
CREATE DATABASE IF NOT EXISTS studybuddy;
USE studybuddy;
```

Use:

```sql
CREATE TABLE IF NOT EXISTS
```

for every table.

Use:

```text
ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
```

for every table.

The schema must be idempotent.

Running it multiple times must not produce errors.

Do not create any tables other than:

```text
users
subjects
note_chunks
chat_history
```

Do not use:

- Flyway
- Liquibase
- vector databases
- stored procedures
- triggers
- unnecessary indexes

---

# 3. Verify MySQL

Before running MySQL commands:

1. Check that the `mysql` CLI is available.
2. Check that the local MySQL server is reachable.

Do not guess, create, or modify MySQL credentials.

If authentication fails, stop and tell me exactly what configuration or command is required.

If MySQL is available, execute `db/schema.sql`.

Then verify:

```bash
mysql -u root -p studybuddy -e "SHOW TABLES;"
```

It must list exactly four tables.

Run:

```sql
DESCRIBE users;
DESCRIBE subjects;
DESCRIBE note_chunks;
DESCRIBE chat_history;
```

Verify that:

- all required columns exist
- `note_chunks.embedding` is `JSON`
- `embedding` is nullable
- primary keys are correct
- foreign keys are correct
- timestamps have the required defaults

Do not paste unnecessary terminal output into the final report. Summarize the verification results.

Then execute `schema.sql` a second time and verify that it produces no errors.

---

# 4. `.gitignore`

Create one root `.gitignore` covering all three stacks.

Include:

### Java / Maven

```text
target/
*.class
.mvn/wrapper/maven-wrapper.jar
```

### Python

```text
__pycache__/
venv/
.venv/
*.pyc
```

### Node / React

```text
node_modules/
dist/
.vite/
```

### IDE

```text
.idea/
.vscode/
*.iml
```

### OS

```text
.DS_Store
```

### Secrets

```text
application-local.properties
.env
.env.local
*.pem
```

---

# 5. Secret Templates

Create:

```text
studybuddy-backend/src/main/resources/application-local.properties.example
```

It must contain placeholders for:

```text
spring.datasource.username
spring.datasource.password
app.jwt.secret
gemini.api.key
```

Create:

```text
studybuddy-embedding-service/.env.example
```

It must contain placeholders for:

```text
DB_HOST
DB_PORT
DB_NAME
DB_USER
DB_PASSWORD
```

At the top of both files add:

```text
Copy to the real filename and fill in. Never commit the real file.
```

Do NOT create:

```text
application-local.properties
.env
.env.local
```

---

# 6. Git

Initialize the repository:

```bash
git init
```

Before committing:

```bash
git status
git diff
```

Verify that:

- no secrets are present
- no `.env` file is present
- no `application-local.properties` is present
- no generated files are present
- no Java/Python/JS source files were created

Then commit everything with exactly:

```text
chore: project skeleton, MySQL schema, and local config templates
```

After committing, verify:

```bash
git status
```

The working tree must be clean.

---

# Phase 0 Completion Checklist

Before stopping, verify:

- [ ] Repository skeleton exists
- [ ] `README.md` created
- [ ] `.gitignore` created
- [ ] `db/schema.sql` created
- [ ] Exactly four MySQL tables exist
- [ ] `note_chunks.embedding` is JSON and nullable
- [ ] Foreign keys use `ON DELETE CASCADE`
- [ ] Schema can be executed repeatedly without errors
- [ ] Backend secret template exists
- [ ] Python `.env.example` exists
- [ ] No real secrets exist
- [ ] No Java/Python/JS source code exists
- [ ] Git repository initialized
- [ ] Required commit created
- [ ] `git status` is clean

## Final Rule

**STOP after Phase 0.**

Do not begin Phase 1 or implement any application functionality.

At the end, provide only a concise summary of:

1. What was created
2. MySQL verification result
3. Git commit result
4. Any issue that requires my attention
