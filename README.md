# AI-Powered Resume Builder & Job Matching System

A web application that helps students and job seekers build a resume, compare it with a job
description, and export it as a PDF. Final Year Project, BS Information Technology,
The Islamia University of Bahawalpur.

| Folder | Contents |
|---|---|
| `Proposal/`, `SRS/`, `SDD/` | Submitted project documents |
| `server/` | REST API (Node.js, Express, TypeScript, MongoDB) |

## Run the server

You need Node.js 22 or later and Docker (or any MongoDB connection string).

```bash
docker compose up -d          # start MongoDB
cd server
npm install
cp .env.example .env          # then set JWT_SECRET, as explained in the file
npm run dev
```

With the example settings, the API runs at <http://localhost:4000/api>. Check it at
`/api/health`.

## Configuration

Every setting is read from `server/.env`, and the code has no fallback values. The server
refuses to start if a setting is missing or invalid, and lists each problem. See
`server/.env.example` for every setting and what it does.

## Security

| Area | Measure |
|---|---|
| Passwords | bcrypt hash at a configurable cost; at least 8 characters; common passwords and ones containing the user's name or email are rejected |
| Login | Same reply for a wrong password and an unknown email; failed attempts are rate limited |
| Sign-up | Every sign-up counts towards a rate limit, to stop mass account creation |
| Tokens | Signed JWT with a fixed algorithm, issuer, audience and expiry |
| Input | Every field is validated; unknown fields are dropped |
| Errors | Internal details are never sent to the client |
| Logging | Failed logins and rate-limited requests are logged as JSON, with emails masked |
| Headers | Helmet security headers; CORS allows only the configured frontend address |

Known limitations: a token stays valid until it expires, even after logout; rate limits are
kept in memory and reset when the server restarts; the app must be served over HTTPS in any
real deployment.

## Test the server

```bash
cd server
npm run typecheck
npm test
```

Tests use a temporary in-memory MongoDB, so Docker and `.env` are not needed. The first run
downloads a MongoDB binary.

## API

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/api/health` | Check the API and database connection | Public |
| POST | `/api/auth/register` | Create an account (FR001) | Public |
| POST | `/api/auth/login` | Log in and receive a token (FR002) | Public |
| GET | `/api/auth/me` | Get the logged-in user | Private |

Private endpoints need the header `Authorization: Bearer <token>`.
