<!--
Default template. For a more specific one, add one of these to the end of the "Open a pull
request" page's URL:
  ?template=feature.md   new behaviour
  ?template=bugfix.md    something was wrong and is now fixed
  ?template=test.md      tests only
  ?template=docs.md      documentation or report only
  ?template=chore.md     tooling, dependencies, config or refactoring
-->

## Summary

<!-- What this PR does and why, in two or three sentences. -->

## Type of change

- [ ] Feature
- [ ] Bug fix
- [ ] Tests
- [ ] Documentation
- [ ] Chore (tooling, dependencies, config, refactoring)

## Requirements

<!-- SRS IDs this PR covers, e.g. FR003, NFR004. Write "None" if not applicable. -->

## Changes

-

## Testing

- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] `npm run format:check`
- [ ] `npm test`
- [ ] Checked by hand against the running app (describe below)

## Checklist

- [ ] No secrets, `.env` files or personal data committed
- [ ] New packages added with `npm run deps:add` (versions at least 14 days old)
- [ ] README or docs updated if behaviour or setup changed
- [ ] API docs (`server/src/docs/openapi.ts`) updated if an endpoint changed
