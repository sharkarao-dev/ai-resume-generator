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

The API runs at <http://localhost:4000/api>. Check it at `/api/health`.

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
