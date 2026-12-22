# Test report

Results from 22 December 2026, on macOS with Node.js 24 and Google Chrome.

| Level | Tools | Tests | Result |
|---|---|---|---|
| Server unit and API tests | Vitest, Supertest, in-memory MongoDB | 417 | All passed |
| Web app component tests | Vitest, Testing Library, jsdom | 85 | All passed |
| End-to-end tests of the built app | Playwright, Chrome | 15 | All passed |
| Full journey with the real Gemini service | Playwright, Chrome | 1 | Passed |

Run them with `npm run check` and `npm run test:e2e`. The commands are explained in the
[main README](../../README.md#test-the-app).

## Requirements covered

Server and web app tests are in `server/tests` and `client/tests`; end-to-end tests in
`e2e/tests`.

| Requirement | End-to-end test | Main server and web app tests |
|---|---|---|
| FR001 Registration | `accounts`, `journey` | `auth`, `common-passwords` |
| FR002 Login | `accounts` | `auth`, `auth-middleware` |
| FR003 Resume profile | `journey`, `resumes` | `resumes`, `resume-validator`, `resume-completeness`, `builder` |
| FR004 AI resume content | `journey` | `ai`, `gemini.client`, `resume-generation.prompt`, `generated-content.check` |
| FR005 Edit and preview | `journey` | `resume-ai-content`, `ai-review`, `preview` |
| FR006 Job analysis | `journey`, `resumes` | `job-analysis`, `jobs`, `keywords` |
| FR007 Match score | `journey` | `ats-score`, `jobs` |
| FR008 Tailoring | `journey` | `resume-tailoring`, `jobs`, `ai-review` |
| FR009 PDF export | `journey`, `export`, `phone` | `pdf`, `resume-pdf`, `export` |
| NFR001 Usability | `phone` | `fields`, `snackbar`, `landing` |
| NFR002 Performance | `journey` (score shown in under 3 seconds) | |
| NFR003 Security | `smoke`, `accounts` | `auth`, `auth-middleware`, `security-log` |
| NFR004 Privacy | `accounts` | `resumes`, `jobs`, `pdf` |
| NFR005 Reliability | `resumes` (AI failure, then retry) | `gemini.client`, `ai` |
| NFR007 Compatibility | `phone` (390 px wide), others at 1360 px | `theme` |
| NFR009 Data validation | `accounts`, `resumes` | `resume-validator`, `auth`, `jobs` |
| NFR010 AI output control | `journey` (claims no skill the user lacks) | `generated-content.check`, `resume-tailoring` |

NFR006 (maintainability) and NFR008 (scalability) describe how the code is organised, so they
are met by design and review, not by a test.

## Problems found and fixed

| Problem | How it was found | Fix |
|---|---|---|
| After logging in, a user who had asked for another page was always sent to the dashboard. | `accounts` end-to-end test. The earlier web app test asked for the dashboard itself, so it could not notice. | One place now decides where to go after login, and the web app test asks for another page. |
| AI writing gave up after one quick retry when Gemini was briefly overloaded (HTTP 503). | Running the journey against the real Gemini service: two runs in a row failed. | Up to three retries with growing pauses, within the same 30-second limit. |

## Not tested

- Browsers other than Chrome, and real phones: the phone tests use Chrome at a phone's size.
- Many users at the same time.
- The quality of the AI's writing. Tests check its structure and that it adds no skills or
  facts; a person must judge how well it reads.
- How real companies' applicant tracking systems read the PDF. Tests check that its text can be
  extracted in full and in order.

## Screenshots

Every person and company shown is made up. Pictures 05 to 08 and 10 to 17 are from the run with
the real Gemini service.

| Picture | Shows |
|---|---|
| [01](screenshots/01-landing.png) | Landing page |
| [02](screenshots/02-sign-up.png), [03](screenshots/03-sign-up-errors.png) | Sign-up, and its validation messages |
| [04](screenshots/04-dashboard-empty.png) | Dashboard of a new account |
| [05](screenshots/05-resume-builder.png), [06](screenshots/06-resume-builder-full.png) | Resume builder with live preview, and the whole form |
| [07](screenshots/07-ai-writing.png), [08](screenshots/08-ai-writing-full.png) | AI-written content, and the whole editing page |
| [09](screenshots/09-export-pdf.png) | PDF export with template and colour |
| [10](screenshots/10-new-job-match.png), [11](screenshots/11-job-requirements.png) | Pasting a job description, and what was found in it |
| [12](screenshots/12-match-score.png), [13](screenshots/13-match-score-full.png) | Match score, and the whole result |
| [14](screenshots/14-tailored-content.png), [15](screenshots/15-tailored-score.png) | Tailored content, and the tailored resume's score |
| [16](screenshots/16-dashboard.png), [17](screenshots/17-dashboard-dark.png) | Dashboard in light and dark themes |
| [18](screenshots/18-log-in.png) | Log in |
| [19](screenshots/19-draft-resume.png) | A draft and what it still needs |
| [20](screenshots/20-ai-error.png) | Message when the AI service is busy |
| [21](screenshots/21-phone-landing.png), [22](screenshots/22-phone-builder.png), [23](screenshots/23-phone-preview.png), [24](screenshots/24-phone-match.png), [25](screenshots/25-phone-dashboard.png) | The app on a phone |
| 26: [Classic](screenshots/26-pdf-classic.png), [Modern](screenshots/26-pdf-modern.png), [Compact](screenshots/26-pdf-compact.png) | The exported PDF in each template |
