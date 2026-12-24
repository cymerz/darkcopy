# DarkCopy — Community Edition

**DarkCopy — Community Edition** is a self-hosted, privacy-conscious text paste and file hosting platform built with a Go (Chi) backend and a Next.js (React + Tailwind CSS) frontend featuring the classic terminal-inspired Legacy UI.

---

## Supported Features

- **Syntax-Highlighted Pastes**: Share code snippets and text notes with language highlighting powered by Chroma, custom slugs, configurable expiration (`1h` to `Never`), burn-after-read support, and optional client-side end-to-end encryption (`is_encrypted`).
- **File Uploads & Downloads**: Upload files up to configurable limits (default 100 MB, adjustable in admin settings up to 500 MB) with MD5/SHA-256 verification, browser previews for media, attachment enforcement for dangerous MIME types, and optional direct pre-signed S3 uploads.
- **Password Protection**: Protect pastes and files with per-item passwords hashed with `bcrypt` and rate-limited unlock attempts (`5` failed attempts per 15-minute window).
- **Flexible Storage Backends**: Store files on the local filesystem (`UPLOAD_DIR`), a single S3-compatible bucket (AWS S3, Cloudflare R2, Backblaze B2, MinIO, etc.), or multiple sharded S3 providers (`S3_PROVIDERS`) with optional custom CDN download domains.
- **Public Utilities**: Search public pastes and files (`/search`), generate QR codes (`/qr`), browse interactive API documentation (`/docs`), and create pastes directly from CLI clients.
- **Automated Expiry Cleanup**: Background worker automatically deletes expired pastes and files from PostgreSQL and local/S3 storage.
- **Quota & Abuse Controls**: Daily per-IP paste and upload limits, daily global and per-IP upload byte quotas, dangerous-file checks, and abuse reporting (`/report`) with optional Cloudflare Turnstile CAPTCHA verification.
- **Admin Dashboard (`/admin`)**: Hidden token-protected admin panel for viewing aggregate stats, searching/deleting pastes and files, reviewing reports, updating runtime limits/settings, triggering expired-item purges, and creating/downloading/restoring JSON backups.

---

## Architecture Overview

```text
Client / Browser / CLI
        │
        ▼ (HTTPS via Reverse Proxy)
┌────────────────────────────────────┐
│ frontend (Next.js 16 / Node 22)    │  Port 3000 — Legacy UI & SSR
│ /api/* streaming proxy             │
└─────────────────┬──────────────────┘
                  │ HTTP (internal network)
                  ▼
┌────────────────────────────────────┐
│ backend (Go 1.26 / Chi router)     │  Port 8080 — REST API & Workers
└──┬──────────────┬───────────────┬──┘
   │              │               │
   ▼              ▼               ▼
PostgreSQL 15   Redis 7      Local / S3 / Multi-S3
(primary +      (cache,      (file objects)
 read replica)   quotas,
                 rate limits)
```

Repository layout:

```text
├── backend/
│   ├── cmd/server/          # Main Go HTTP server & security tests
│   ├── cmd/set_cors/        # S3 bucket CORS helper CLI
│   ├── internal/
│   │   ├── access/          # bcrypt password checks & failed-attempt rate limits
│   │   ├── admin/           # Admin stats & item management services
│   │   ├── backup/          # JSON backup snapshot & restore engine
│   │   ├── db/              # PostgreSQL repositories, migrations (001-013), Redis cache/flusher
│   │   ├── expiry/          # Background expiry cleanup & distributed lock
│   │   ├── file/            # File metadata service, local storage, S3 & Multi-S3 storage
│   │   ├── handler/         # HTTP handlers & route registration
│   │   ├── highlight/       # Chroma syntax highlighter
│   │   ├── paste/           # Paste service & domain models
│   │   ├── quota/           # Daily upload & paste quota counters (memory / Redis)
│   │   ├── report/          # Content report service
│   │   ├── settings/        # Dynamic runtime settings manager
│   │   └── urlgen/          # Unique slug generator
│   └── Dockerfile
├── frontend/
│   ├── app/                 # Next.js App Router pages (/, /new, /upload, /search, /qr, /docs, /tos, /admin)
│   ├── components/          # Legacy terminal UI components
│   ├── lib/                 # API client, TypeScript types, client crypto helpers
│   ├── pages/api/[...path].ts # Streaming /api/* proxy to Go backend
│   └── Dockerfile
├── .env.example
└── docker-compose.yml
```

---

## Docker Installation

### Prerequisites

- Docker Engine and Docker Compose v2

### Quick Start

1. Copy the root environment template and configure required secrets:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and replace placeholder values for `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `REDIS_PASSWORD`, and `ADMIN_TOKEN` with strong unique secrets.

2. Build and start the stack:
   ```bash
   docker compose up -d --build
   ```

3. Verify services:
   - Frontend: `http://localhost:3000`
   - Backend health check: `http://localhost:8080/healthz`

> Note: `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `NEXT_PUBLIC_APP_URL` are embedded at frontend Docker build time. Rebuild the `frontend` image whenever you change either variable (`docker compose up -d --build frontend`).

---

## Environment Configuration

Root `.env` feeds both Docker Compose service definitions and the `backend` container:

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `POSTGRES_USER` | PostgreSQL username (required) | `example_user` |
| `POSTGRES_PASSWORD` | PostgreSQL password (required) | Change before running |
| `POSTGRES_DB` | PostgreSQL database name (required) | `example_db` |
| `REDIS_PASSWORD` | Redis auth password (required) | Change before running |
| `DATABASE_URL` | Override PostgreSQL connection string | Compose internal `db` |
| `DATABASE_READ_URL` | Optional read-only PostgreSQL replica URL | Empty (reuses primary) |
| `REDIS_URL` | Override Redis connection string | Compose internal `redis` |
| `ADMIN_TOKEN` | Secret token for `/admin` endpoints (empty disables admin API) | Change before running |
| `CLEANUP_INTERVAL` | Expired item cleanup frequency (`30s`, `5m`, `1h`) | `5m` |
| `UPLOAD_DIR` | Directory for local file storage | `./uploads` |
| `BACKUP_DIR` | Directory for JSON admin backup snapshots | `./backups` |
| `UPLOAD_MAX_MEM_MB` | Per-request multipart upload memory cap (MB) | `32` |
| `UPLOAD_MAX_MEM_TOTAL_MB` | Total server multipart upload memory cap (MB) | `64` |
| `TRUSTED_PROXIES` | Comma-separated proxy CIDRs/IPs trusted for forwarded client IPs | Empty (RFC1918 + loopback) |
| `TRUST_CF_CONNECTING_IP` | Trust `CF-Connecting-IP` from trusted proxies (set `true` only behind Cloudflare) | `false` |
| `TURNSTILE_SECRET_KEY` | Optional Cloudflare Turnstile secret for abuse reports | Empty (disabled) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Build-time Cloudflare Turnstile site key for report modal | Empty (disabled) |
| `NEXT_PUBLIC_APP_URL` | Build-time public URL for SEO metadata and API docs examples | Empty |

---

## Storage Configuration

### Local Filesystem (Default)

When `S3_BUCKET` and `S3_PROVIDERS` are unset, files are written to `UPLOAD_DIR` (backed by the `uploads_data` volume in Docker Compose).

### Single S3-Compatible Provider

Configure AWS S3, Cloudflare R2, Backblaze B2, or MinIO:

```env
S3_BUCKET=your-bucket-name
S3_REGION=us-east-1
S3_ENDPOINT=https://s3.us-east-1.amazonaws.com
S3_ACCESS_KEY=your-access-key
S3_SECRET_KEY=your-secret-key
# Optional CDN domain rewrite (e.g. cdn.example.com or cdn.example.com/file/)
S3_CUSTOM_DOMAIN=
S3_IS_PUBLIC=false
```

### Multi-S3 Sharded Storage

To distribute uploads across multiple S3-compatible providers, define `S3_PROVIDERS` and per-provider variables:

```env
S3_PROVIDERS=PROVIDER_A,PROVIDER_B

S3_PROVIDER_A_BUCKET=bucket-a
S3_PROVIDER_A_REGION=us-east-1
S3_PROVIDER_A_ENDPOINT=https://s3.provider-a.example
S3_PROVIDER_A_ACCESS_KEY=key-a
S3_PROVIDER_A_SECRET_KEY=secret-a

S3_PROVIDER_B_BUCKET=bucket-b
S3_PROVIDER_B_REGION=auto
S3_PROVIDER_B_ENDPOINT=https://s3.provider-b.example
S3_PROVIDER_B_ACCESS_KEY=key-b
S3_PROVIDER_B_SECRET_KEY=secret-b
```

If using direct client-to-S3 uploads (`use_direct_upload` in Admin Settings), configure CORS on your bucket using `backend/cmd/set_cors` or your provider console.

---

## PostgreSQL & Redis Setup

### PostgreSQL

- Database migrations (`backend/internal/db/migrations/001`–`013`) run automatically against `DATABASE_URL` when the backend starts.
- To offload read queries, point `DATABASE_READ_URL` at a read replica; write operations and migrations continue using `DATABASE_URL`.
- In `docker-compose.yml`, PostgreSQL binds to `127.0.0.1:5432` by default via `DB_BIND=127.0.0.1`.

### Redis

When `REDIS_URL` is configured and reachable, DarkCopy automatically uses Redis for:

- Distributed daily quotas and failed password attempt rate limits
- Paste/file lookup caching and buffered view/download counter flushing
- Distributed expiry sweep locking across multiple backend replicas
- Pub/sub runtime settings reload notifications (`settings:update`)

If Redis is omitted or unreachable at startup in standalone runs, the backend degrades to single-instance in-memory rate limits and counters.

---

## Reverse Proxy Recommendations

When deploying behind Nginx, Caddy, Traefik, or Cloudflare:

1. **Bind internal ports to localhost**: In `.env`, set `FRONTEND_BIND=127.0.0.1` and `BACKEND_BIND=127.0.0.1` so direct internet traffic cannot bypass your proxy.
2. **Enforce HTTPS**: Terminate TLS at the reverse proxy and set `NEXT_PUBLIC_APP_URL=https://your-domain.example`.
3. **Configure trusted proxy IP resolution**:
   - Leave `TRUSTED_PROXIES` unset if your proxy connects over loopback/private Docker bridges, or explicitly set it to your reverse proxy IPs/CIDRs (and Cloudflare IP ranges if applicable).
   - Set `TRUST_CF_CONNECTING_IP=true` **only** if all proxied traffic passes through Cloudflare edge proxy (otherwise leave `false` to prevent header spoofing).
   - Untrusted direct peers automatically have `CF-Connecting-IP`, `X-Forwarded-For`, and `X-Real-IP` stripped by the backend middleware.
4. **Allow large upload bodies**: Set proxy upload body limits above your configured max file size (e.g. Nginx `client_max_body_size 110m;`).
5. **Disable caching & credential logging on admin routes**: Ensure `/admin*` and `/api/admin/*` bypass proxy/CDN caches and never log `X-Admin-Token` or `Authorization` headers.

---

## Administrative Configuration & Credential Safety

- Set a strong random `ADMIN_TOKEN` in `.env` (for example `openssl rand -hex 32`). Leave `ADMIN_TOKEN` empty to disable `/admin` routes (`404 Not Found`).
- Navigate to `/admin` in the browser and sign in with `ADMIN_TOKEN` (stored only in browser `sessionStorage`).
- **Header-only authentication**: All admin API endpoints (including backup downloads) require `X-Admin-Token` or `Authorization: Bearer <token>`. Query-string tokens (`?token=...`) are rejected.
- Admin responses return `Cache-Control: private, no-store`, `Pragma: no-cache`, `Referrer-Policy: no-referrer`, and `X-Content-Type-Options: nosniff`.
- Backend HTTP request logging logs route templates only (`/{slug}`, `/f/{slug}`, `/admin/...`), keeping private slugs, credentials, and query strings out of logs.

---

## Security Recommendations

- Always change all example passwords and `ADMIN_TOKEN` in `.env` before exposing the service.
- Keep `DB_BIND=127.0.0.1` and `REDIS_BIND=127.0.0.1` so databases are never exposed publicly.
- Configure Turnstile (`TURNSTILE_SECRET_KEY` and `NEXT_PUBLIC_TURNSTILE_SITE_KEY`) if you experience spam on `/report`.
- Review runtime quotas (`max_pastes_per_day_per_ip`, `max_file_uploads_per_day_per_ip`, `max_daily_upload_bytes`) in `/admin` -> Settings to match your capacity.

---

## Backup & Restore

### PostgreSQL Daily Backups (`db-backup` service)

Docker Compose runs `prodrigestivill/postgres-backup-local` daily, storing gzipped SQL dumps in the `db_backups` volume with 7-day retention.

To restore a compressed SQL dump manually:

```bash
docker exec -i darkcopy-db psql -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE ${POSTGRES_DB} WITH (FORCE);"
docker exec -i darkcopy-db psql -U "$POSTGRES_USER" -d postgres -c "CREATE DATABASE ${POSTGRES_DB} OWNER ${POSTGRES_USER};"
docker exec -i darkcopy-db gunzip -c < path/to/backup.sql.gz | docker exec -i darkcopy-db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
```

### Admin JSON Snapshots

From `/admin` -> **Backups**:

- Create a server-side JSON snapshot (`BACKUP_DIR`).
- Download snapshots directly via authenticated header-based fetch.
- Restore a snapshot using either **Safe Merge** (default, keeps newer items) or **Clean Restore** (truncates database tables before restoring). Note that JSON backups capture database metadata and paste contents; uploaded binary objects must still exist in local `uploads_data` or S3 storage.

---

## Upgrade Instructions

1. Create a database backup before upgrading:
   ```bash
   docker compose exec db-backup /backup.sh
   ```
2. Pull the latest Community Edition changes on `master`:
   ```bash
   git pull origin master
   ```
3. Review `.env.example` for any new variables and update `.env` accordingly.
4. Rebuild and restart containers without removing volumes:
   ```bash
   docker compose up -d --build
   ```

---

## Local Development (Without Docker)

Prerequisites: **Go 1.26+**, **Node.js 22+**, **PostgreSQL 15+**, and optionally **Redis 7+**.

```bash
# Backend
cd backend
cp .env.example .env
go test ./...
go run ./cmd/server

# Frontend (in another terminal)
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```

---

## Contributing

Contributions to **DarkCopy — Community Edition** are welcome!

1. Fork the repository on GitHub and create a focused branch from `master`.
2. Ensure backend tests (`cd backend && go test -race ./...`) and frontend checks (`cd frontend && npm test && npx tsc --noEmit`) pass.
3. Never commit `.env` files, credentials, or deployment secrets.
4. Open a pull request against `master` describing the bug fix or improvement clearly.

---

## License

This project is open-source software licensed under the [MIT License](LICENSE).
