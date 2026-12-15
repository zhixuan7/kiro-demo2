# Structure

- `backend/src`: Lambda code. Business rules in `handler.ts` and repositories. Keep `index.ts` as thin wiring.
- `web/src`: React app. Pages in `pages/`, shared UI in `components/`, data access in `api.ts`.
- `template.yaml`: AWS infrastructure. `amplify.yml`: front end build.
- Tests sit beside the code as `*.test.ts(x)`.
- Every behavior change needs a test change in the same commit.
