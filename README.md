# Resuway

**AI-Powered Resume Builder & Job Matching System**

Resuway is a web application that helps students and job seekers build a resume, compare it
with a job description, and export it as a PDF. Final Year Project, BS Information
Technology, The Islamia University of Bahawalpur.

| Folder | Contents |
|---|---|
| `Proposal/`, `SRS/`, `SDD/` | Submitted project documents |
| `server/` | REST API (Node.js, Express, TypeScript, MongoDB) |
| `client/` | Web app (React, Vite, TypeScript, Tailwind CSS) |
| `e2e/` | End-to-end tests of the built app in a real browser (Playwright) |
| `docs/testing/` | Test report and screenshots |
| `docs/report/` | Final report (Word and PDF), its figures, and the scripts and results behind its measurements |

## Run the app

You need Node.js 22 or later and Docker (or any MongoDB connection string). Run every
command from the repository root: it is an npm workspace, so one install covers every
package and the root commands run each package's own scripts.

```bash
docker compose up -d                    # start MongoDB
npm install
cp server/.env.example server/.env      # then set JWT_SECRET, as explained in the file
npm run dev                             # the API and the web app together
```

`npm run dev` starts both servers in one terminal and labels each line `[api]` or `[web]`.
Ctrl+C stops both, and if one stops on its own the other is stopped too. To run just one,
use `npm run dev:server` or `npm run dev:client`.

With the example settings, the API runs at <http://localhost:4000/api> (check it at
`/api/health`) and the web app at <http://localhost:5173>. The web app's development server
passes every `/api` request on to the API, so both share one address in the browser.

To try the built web app instead, run `npm run build -w client`, then
`npm run preview -w client`: it serves the build on the same port, with the same `/api`
forwarding.

## Web app

The web app covers accounts, the resume builder, AI writing, job matching and PDF export:

- **Landing page.** A resume travels along a road through the app's four steps as the page
  scrolls: sideways on wide screens, downwards on phones. With reduced motion turned on in the
  device's settings, each step shows its result without moving.
- **Light and dark themes.** The app follows the device until the user chooses with the switch
  in the header; the choice is kept in that browser. Every colour is a named variable in
  `client/src/index.css`, with its dark value beside it. Resumes stay white, as in the PDF.
- **Accounts.** Sign up, log in, log out, and log out on all devices. Pages that need an
  account send guests to the login page and back afterwards.
- **Resume builder.** One page for personal details and links, education, experience,
  projects, skills, certifications and languages. Entries can be added, reordered and
  removed. A checklist shows what is still needed before AI writing and PDF export, and a
  preview shows the resume as the PDF lays it out, in one of three templates
  (Classic, Modern or Compact) and six colours. Drafts can be saved at any time, and the page
  asks before leaving with unsaved changes. On phones, the form and preview are tabs.
- **AI writing.** Generate a summary, a skill order and bullet points, optionally for a
  target role. Everything can be edited, reordered or regenerated one section at a time
  before it is saved to the resume, and the preview shows the edits. Content made in demo
  mode is labelled as such.
- **Job matching.** Paste a job description to see the skills, keywords, responsibilities and
  qualifications it asks for. Match it with any of your resumes for a score out of 100, with
  the points for each SDD 7.2 factor, the matched and missing keywords, and what to improve.
  Matched jobs are kept in a list, with their scores, until you delete them.
- **Tailoring.** After a match, the AI rewrites the resume's summary, skill order and bullet
  points for the job, with suggestions for the missing keywords. The content opens on the AI
  writing page, where it is edited and then saved as a new resume for that job, or to the
  same resume; nothing is saved until you save it. A new resume leaves the original as it was,
  so one resume can be tailored for many jobs, and the dashboard shows which job each is for.
- **PDF export.** Shows the PDF the server makes and offers the same file for download,
  either with the saved AI content or with the profile only. The template and colour can be
  changed here too, and are saved with the resume.

The login token is kept in `sessionStorage`, so it lasts until the browser tab is closed and
is not shared with other tabs. When the server rejects it, the app clears it and asks the
user to log in again.

## Configuration

Every setting is read from `server/.env`, and the code has no fallback values. The server
refuses to start if a setting is missing or invalid, and lists each problem. See
`server/.env.example` for every setting and what it does.

## AI resume writing

`AI_PROVIDER` in `server/.env` chooses how content is written:

- **`demo`** builds suggestions from the profile with fixed rules. It needs no key and sends
  nothing outside the server, so it suits demonstrations and offline work.
- **`gemini`** calls Google Gemini's REST API. Set `GEMINI_API_KEY` (create one at
  <https://aistudio.google.com/apikey>) and `GEMINI_MODEL`.

When Gemini is temporarily overloaded (HTTP 500 or 503), the server tries again up to
three times: first after `AI_RETRY_DELAY_MS`, then after twice as long each time, all within the
same `AI_TIMEOUT_MS`. It does not retry when the quota is used up (429), since that would use
more of it.

Generated content is returned for review and only saved when the user saves it. Before it is
returned, the server removes skills that are not in the profile and bullet points with numbers
that the entry does not contain, and says what it removed.

**Privacy.** Only what writing needs is sent: headline, summary, education, experience,
projects, skills and certification names. Name, email, phone, location and links are never
sent. On Gemini's free tier, Google may use what is sent to improve its products and people may
review it; keys linked to a Cloud billing account are excluded. Use a paid key or `demo` for
real users' data.

## Job matching

1. **Analyse** a pasted job description (`POST /api/jobs/analyze`). The AI lists its skills,
   keywords, responsibilities and qualifications. Email addresses, links and phone numbers are
   removed before it is sent, and anything the AI lists that the description does not contain
   is dropped. Demo mode looks for common terms and reads list items instead.
2. **Match** one of the user's resumes (`POST /api/jobs/match`). The score out of 100 follows
   SDD 7.2: keyword match 40 (skills count twice as much as other keywords), section
   completeness 25, role relevance 20 and formatting readiness 15. It is rule-based, so the
   same resume and job always give the same score, and each lost point comes with feedback. It
   is an estimate, not the result of any company's real ATS. Matching does not call the AI.
3. **Tailor** the matched resume (`POST /api/jobs/tailor`). The AI writes for the job and is
   told which requirements the resume does not show; any sentence or bullet point that
   mentions one is removed. Missing requirements become suggestions to add them only if they
   are true. The user saves what they accept either to the same resume, with
   `PUT /api/resumes/:id/ai-content`, or as a new one, with `POST /api/jobs/tailored-resume`.
   That copies the resume, leaves the original unchanged and scores the job against the copy.

Resume writing, analysis and tailoring share one AI allowance per user (`AI_RATE_LIMIT_MAX`).
Each user can keep `JOB_ANALYSES_PER_USER_MAX` analyses.

## PDF export

`GET /api/pdf/resume/:id` downloads a complete resume as a PDF (FR009), built on the server
with pdfmake. The resume's `template` (`classic`, `modern` or `compact`) sets the layout and
its `color` (`charcoal`, `green`, `navy`, `burgundy`, `purple` or `teal`) the accent, but
neither changes the words or the order of the sections. In every template the sections are one
column with standard headings (Summary, Skills, Experience, Projects, Education,
Certifications, Languages) and real, selectable text, which applicant tracking systems read
reliably. Saved AI content replaces the profile's summary, skills and
bullet points where there is some; `?content=profile` leaves it out. A section heading or an
entry's title never ends a page. Each user can download `PDF_RATE_LIMIT_MAX` PDFs per
`PDF_RATE_LIMIT_WINDOW_MINUTES`.

The bundled Roboto font covers Latin, Greek and Cyrillic letters, so text in other scripts,
such as Urdu, does not show in the PDF.

## Security

| Area | Measure |
|---|---|
| Passwords | bcrypt hash at a configurable cost; at least 8 characters; common passwords and ones containing the user's name or email are rejected |
| Login | Same reply for a wrong password and an unknown email; failed attempts are rate limited |
| Sign-up | Every sign-up counts towards a rate limit, to stop mass account creation |
| Tokens | Signed JWT with a fixed algorithm, issuer, audience and expiry |
| Sessions | Every authenticated request checks in the database that the account exists and the token version is current; "log out everywhere" raises the version |
| Data ownership | Every resume and job analysis query includes the owner's ID; another user's record gets the same 404 as a missing one, so IDs reveal nothing (NFR004) |
| Permissions | Admin-only routes use `authorizeAdmin`, which reads the role from the database and returns 403 to other users |
| Input | Every field is validated, with length and count limits; unknown fields are dropped; links must be `http`/`https`, so they cannot run script |
| Errors | Internal details are never sent to the client |
| AI requests | One limit per user across all AI features (`AI_RATE_LIMIT_MAX`); key sent in a header, never in a URL or log; no contact details in prompts, including those in job descriptions; answers checked before use; logs record status and tokens, never content |
| PDF export | pdfmake may not fetch web addresses and may read only its own font files; downloads are rate limited per user; file names are made only of letters, digits and dashes |
| Logging | Failed logins and rate-limited requests are logged as JSON, with emails masked |
| Headers | Helmet security headers; `Cache-Control: no-store`; CORS allows only the configured frontend address |
| Proxies | `TRUST_PROXY` sets how many proxies to trust, so clients cannot fake their address to dodge rate limits |
| Web app | The built page carries a Content Security Policy that allows scripts, styles, images and API calls only from its own site; React escapes all text and no data is inserted as HTML; only `http`/`https` links become clickable, and they open with `noopener noreferrer`; after login, the app returns only to its own pages; frames may show only PDFs the page itself made (`blob:`), and download names keep only letters, digits, dots, dashes and underscores |

Known limitations: logging out of a single device only discards the token in that browser,
and ending the server side of a session means logging out everywhere (refresh tokens would
fix this); rate limits are kept in memory and reset when the server restarts; the app must
be served over HTTPS in any real deployment.

## Adding packages

Supply-chain attacks often publish a hijacked version of a real package, which is usually
caught within days. So this project follows two rules:

- **Only versions at least 14 days old.** Add packages with
  `npm run deps:add -- -w <server|client|e2e> <package>` (add `-D` for development tools), not
  `npm install <package>`. `-w` names the package that gets it, and is required. It installs
  the newest versions published at least 14 days ago, for the package and everything it
  pulls in.
- **No install scripts.** The root `.npmrc` sets `ignore-scripts=true` for every package in
  the repository, so packages cannot run code while being installed. The tests download
  MongoDB on their first run instead.

## Test the app

```bash
npm run check           # all four below, in order
npm run typecheck
npm run lint            # ESLint with type-aware rules
npm run format:check    # Prettier; "npm run format" fixes formatting
npm test
```

Each runs in every package that has the script. To run one package only, add `-w server` or
`-w client`, for example `npm test -w client`.

Server tests use a temporary in-memory MongoDB, so Docker and `.env` are not needed. The
first run downloads a MongoDB binary. Web app tests render the real pages in a simulated
browser (jsdom) with the API replaced by fixed answers, so they need no server.

### End-to-end tests

```bash
npm run test:e2e        # builds the app, then tests it in Chrome
```

These use the app as a visitor does: the compiled server and the built web page, in the Chrome
installed on your computer (required). They start everything themselves on ports 4180 to 4183
and 5180 with a temporary database, so `npm run dev` can keep running and your own data is never
touched. They are not part of `npm run check`, because they need Chrome.

- Demo mode is used, so nothing is sent to Google. To run the full journey against the real AI
  with the key in `server/.env`:
  `E2E_AI_PROVIDER=gemini npm run test:e2e -w e2e -- --grep @live`. It uses made-up details.
- Pictures for the report are saved in `e2e/screenshots`, and a browsable report in
  `e2e/playwright-report`.

The results, and which test covers which requirement, are in the
[test report](docs/testing/README.md).

## API

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/api/health` | Check the API and database connection | Public |
| POST | `/api/auth/register` | Create an account (FR001) | Public |
| POST | `/api/auth/login` | Log in and receive a token (FR002) | Public |
| GET | `/api/auth/me` | Get the logged-in user | Private |
| POST | `/api/auth/logout-all` | End every session of the logged-in user | Private |
| GET | `/api/resumes` | List the user's resumes, newest first (FR003) | Private |
| POST | `/api/resumes` | Create a resume profile; only a title is needed for a draft | Private |
| GET | `/api/resumes/:id` | Get one of the user's resumes | Private |
| PUT | `/api/resumes/:id` | Replace one of the user's resume profiles | Private |
| DELETE | `/api/resumes/:id` | Delete one of the user's resumes | Private |
| PUT | `/api/resumes/:id/template` | Choose the resume's template and colour | Private |
| PUT | `/api/resumes/:id/ai-content` | Save AI content after the user has reviewed and edited it (FR005) | Private |
| POST | `/api/ai/generate-resume` | Generate a summary, skill order and bullet points for review (FR004) | Private |
| POST | `/api/jobs/analyze` | Analyse a job description and save its requirements (FR006) | Private |
| POST | `/api/jobs/match` | Score a resume against an analysed job, with feedback (FR007) | Private |
| POST | `/api/jobs/tailor` | Tailoring suggestions for the matched resume (FR008) | Private |
| POST | `/api/jobs/tailored-resume` | Save tailored content as a new resume and score it (FR008) | Private |
| GET | `/api/jobs` | List the user's job analyses, newest first | Private |
| GET | `/api/jobs/:id` | Get one of the user's job analyses | Private |
| DELETE | `/api/jobs/:id` | Delete one of the user's job analyses | Private |
| GET | `/api/pdf/resume/:id` | Download a resume as an ATS-friendly PDF (FR009) | Private |

Private endpoints need the header `Authorization: Bearer <token>`.

### Interactive docs

With `API_DOCS_ENABLED=true`, the running server shows the full API at
<http://localhost:4000/api/docs>, where each endpoint can be tried from the browser. To call a
private endpoint there, log in, copy `data.token` from the response, press **Authorize** and
paste it. The raw OpenAPI 3.1 document is at `/api/docs/openapi.json`.

The document is built in `server/src/docs/openapi.ts`. Request bodies come from the same Zod
schemas that validate requests, so validation changes reach the docs automatically. When you
add or change an endpoint, update that file too: `tests/api-docs.test.ts` fails if a route is
missing from the docs, documented but not served, or returns fields the docs do not list.

## Pull requests

Each piece of work goes on its own branch with small commits, and is merged into `main`
with **Create a merge commit**, so every commit stays in the history.

New pull requests start with the default template in `.github/pull_request_template.md`.
GitHub has no menu for the other templates: add `template=<file>` to the "Open a pull
request" page's address, after `?` (or after `&` if the address already contains `?`).

| Template | Use for | Address ending |
|---|---|---|
| Feature | New behaviour | `?template=feature.md` |
| Bug fix | Something was wrong and is now fixed | `?template=bugfix.md` |
| Test | Tests only | `?template=test.md` |
| Documentation | Docs or the report only | `?template=docs.md` |
| Chore | Tooling, dependencies, config or refactoring | `?template=chore.md` |

For example: `https://github.com/sharkarao-dev/ai-resume-generator/pull/new/<branch>?template=feature.md`
