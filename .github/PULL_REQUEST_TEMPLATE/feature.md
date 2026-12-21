## Summary

<!-- What users or the system can now do, and why it is needed. -->

## Requirements

<!-- SRS IDs and how a reviewer can tell each is met. -->

| SRS ID | Acceptance criterion | Covered by |
|---|---|---|
| FR0XX | | `tests/...` |

## Changes

-

## API changes

<!-- Delete if none. -->

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| | | | Public / Private / Admin |

## Data changes

<!-- New or changed collections, fields and indexes. Delete if none. -->

## Security

- [ ] Every private route uses `authenticateUser`; admin routes also use `authorizeAdmin`
- [ ] Records are read and changed only by their owner (queries include the user's ID)
- [ ] All input is validated; unknown fields are dropped
- [ ] Responses and logs contain no passwords, tokens or unnecessary personal data
- [ ] New settings are in `.env.example`, with no fallback values in code
- [ ] New packages added with `npm run deps:add` (versions at least 14 days old)

## Testing

- [ ] Unit tests for the business rules
- [ ] API tests for success, invalid input, missing login and another user's data
- [ ] Checked that the new tests fail when the behaviour they cover is broken
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm test` pass
- [ ] Checked by hand against the running app (describe below)
- [ ] New or changed endpoints documented in `server/src/docs/openapi.ts`

## Screenshots

<!-- For UI changes. Delete if none. -->

## Differences from the SRS or SDD

<!-- Anything built differently from the submitted documents, and why. These go into the
report's "Scope Changes" and "Design Decisions" sections. Write "None" if none. -->

## Known limitations

<!-- What this PR does not handle yet. Write "None" if none. -->
