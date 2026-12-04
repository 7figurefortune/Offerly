# Install Page Implementation Plan

## Goal
Add a web-based installer that runs on first launch, allowing users to configure MongoDB, Redis, and create the initial admin user. The app starts in "install mode" without DB connections, serves an install page at `/install`, writes config to `.env`, then restarts. Also provide a `Documentation.html` page with step-by-step installation guide.

---

## Architecture Decisions

| Decision | Choice |
|----------|--------|
| Install mode | Same Express server, conditional DB connection |
| Config persistence | Write `.env` file in server root |
| Form fields | MongoDB URI, Redis URI, Admin name/email/password |
| Hosting target | VPS/Container (process restart allowed) |
| Restart strategy | `process.exit(0)` after writing `.env`; PM2/systemd restarts |
| **Install page** | **Standalone HTML served by Express** (no React build needed) |
| **CORS during install** | **`origin: true` + `credentials: true` for `/api/install/*` only** |
| **Install detection** | **Client (install page) calls `/api/install/status` on load** |
| **Post-install API** | **Disabled completely** (routes only mounted in install mode) |
| **DB initialization** | **Mongoose auto-index** (models define indexes) |
| **Documentation page** | **Standalone `server/public/Documentation.html`** - accessible at `/Documentation.html` anytime |

---

## Implementation Tasks

### 1. Server-Side Changes

#### 1.1 Modify `server/index.js` - Install Mode Entry Point
- Check for `.env` file existence and required vars (`MONGO_URI`, `REDIS_URI`)
- **Determine `isInstallMode`**: `!fs.existsSync('.env') || !requiredEnvVarsPresent()`
- If `isInstallMode`:
  - Skip `connectDB()`, `connectRedis()`
  - Mount install routes at `/api/install/*` with permissive CORS (`origin: true`, `credentials: true`)
  - Serve standalone HTML install page at `/install` (and `/` for convenience)
  - Serve `Documentation.html` at `/Documentation.html` (always available)
  - Serve static assets from `server/public/`
- If not `isInstallMode`:
  - Normal startup: `connectDB()`, `connectRedis()`, mount all app routes
  - **Do not mount install routes at all**
  - Still serve `Documentation.html` at `/Documentation.html`

#### 1.2 Create Install API Routes (`server/modules/install/`)
- `GET /api/install/status` → `{ installed: false }` (always in install mode)
- `POST /api/install/validate` - Test MongoDB/Redis connections
  - Body: `{ mongoUri, redisUri }`
  - Returns: `{ valid: true }` or `{ valid: false, errors: { mongo?, redis? } }`
- `POST /api/install/complete` - Write `.env`, create admin, restart
  - Body: `{ mongoUri, redisUri, admin: { name, email, password } }`
  - Returns: `{ success: true }` then server exits

#### 1.3 Create Install Service (`server/modules/install/install.service.js`)
- `validateConnections(mongoUri, redisUri)` - Test both connections with 5s timeout
- `writeEnvFile(config)` - Write `.env` with:
  - `MONGO_URI`, `REDIS_URI` from input
  - `JWT_SECRET` = `crypto.randomBytes(32).toString('hex')` (64 chars)
  - `PORT=5000`, `NODE_ENV=production`
  - `CLIENT_URL` = detected origin or `http://localhost:5173`
- `createAdminUser(adminData)` - Hash password, create User with `role: 'admin'`, `isActive: true`
- `runMigrations()` - No-op (Mongoose auto-index handles indexes)

#### 1.4 Update `server/config/db.js`
- Export `connectDB(uri?)` - accepts optional URI for validation
- Default `connectDB()` uses `process.env.MONGO_URI`
- Return connection instance for validation checks

#### 1.5 Update `server/config/redis.js`
- Export `connectRedis(uri?)` - similar pattern
- Return Redis client for validation (ping)

#### 1.6 Create Standalone Install Page (`server/public/install.html`)
- Single HTML file with:
  - Form: MongoDB URI, Redis URI, Admin Name, Email, Password, Confirm Password
  - Vanilla JS (no React) to call `/api/install/validate` → `/api/install/complete`
  - Loading states, error display, success redirect to `/login`
  - Inline CSS (Tailwind via CDN or minimal custom CSS)
  - Link to `/Documentation.html` for help
  - No build step required

#### 1.7 Create Documentation Page (`server/public/Documentation.html`)
- Single HTML file with step-by-step installation guide:
  - Prerequisites (Node.js, MongoDB, Redis, PM2)
  - Server setup (clone, install deps)
  - MongoDB setup (local/Atlas, connection string format)
  - Redis setup (local/managed, connection string format)
  - Running the installer (start server, visit web UI)
  - Post-install (PM2 config, Nginx reverse proxy, SSL)
  - Troubleshooting common issues
  - Clean, printable styling (Tailwind CDN)
  - Always accessible at `/Documentation.html` (before and after install)

### 2. Client-Side Changes (Post-Install)

#### 2.1 Update `client/src/App.jsx`
- No `/install` route needed (handled by server in install mode)
- Normal routes only

#### 2.2 Update `client/src/api/axios.js`
- No special handling needed (install API not mounted post-install)

### 3. Process Restart Handling
- After successful install, `process.exit(0)` in `install.controller.js`
- **Requirement**: PM2, systemd, or Docker restart policy must be configured to auto-restart
- Document in README and Documentation.html: "After installation, the server restarts. Ensure your process manager (PM2/systemd/Docker) restarts automatically."

---

## File Changes Summary

### New Files
```
server/modules/install/
  ├── install.routes.js
  ├── install.controller.js
  └── install.service.js

server/public/install.html          # Standalone install page
server/public/Documentation.html    # Step-by-step installation guide
```

### Modified Files
```
server/index.js                     # Install mode logic, conditional routing, static file serving
server/config/db.js                 # Parameterized connectDB(uri?)
server/config/redis.js              # Parameterized connectRedis(uri?)
```

---

## Validation Steps

1. **Fresh clone test**: Delete `.env`, start server → visit `http://localhost:5000` → shows install page
2. **Documentation access**: Visit `http://localhost:5000/Documentation.html` → shows guide (works in install and normal mode)
3. **Invalid DB test**: Enter wrong MongoDB URI → validation fails with clear error (MongoDB/Redis specific)
4. **Valid install test**: Enter correct URIs + admin details → writes `.env`, creates admin, server restarts
5. **Post-restart test**: App loads normally, admin can login at `/login`
6. **Idempotency**: Visit `/install` on installed app → 404 (routes not mounted) or redirect to `/login`
7. **CORS test**: Access install page from different origin (e.g., IP vs localhost) → API calls work with cookies
8. **Documentation persistence**: After install, `/Documentation.html` still accessible

---

## Edge Cases & Risks

| Risk | Mitigation |
|------|------------|
| `.env` write fails (permissions) | Catch error, return 500 with clear message |
| MongoDB connects but Redis fails | Validate both before writing `.env`; return specific errors |
| Admin user already exists | Check before create; return friendly error (shouldn't happen in install mode) |
| Process doesn't restart | Document PM2/systemd requirement clearly in README and console output |
| JWT_SECRET not generated | Auto-generate secure 64-char secret in `writeEnvFile` using `crypto.randomBytes` |
| Connection timeout | 5s timeout on validation; clear "connection timeout" error message |
| Invalid URI format | Basic regex validation before connection attempt |

---

## Out of Scope
- Email/SMTP configuration
- Multi-tenancy / multiple admin users at install
- Database migrations beyond Mongoose auto-index
- Shared hosting support (no process restart)
- Backup/restore of existing installations
- React-based install page (requires build step)