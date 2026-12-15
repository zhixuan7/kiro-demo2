# Design: Startup Pulse

## Architecture

```
Phone / Presenter browser (React + TS, Amplify Hosting)
        |  HTTPS JSON
        v
Amazon API Gateway (HTTP API, CORS)
        |
        v
AWS Lambda (Node.js 20, TypeScript, one function)
        |
        v
Amazon DynamoDB (single table, on-demand)
```

Infrastructure for API, Lambda and DynamoDB is defined with AWS SAM in `template.yaml`. The front end is deployed with Amplify Hosting using `amplify.yml`, with `VITE_API_URL` pointing at the API.

## Routes (front end)

| Path | Purpose |
|------|---------|
| `/` | Participant voting page (QR code target). Poll id defaults to `startup-pulse`. |
| `/present` | Presenter screen: QR, live bars, totals, close button. |

## API

Base path: `/polls/{pollId}`. Only `startup-pulse` exists; other ids return 404.

| Method | Path | Body / header | Result |
|--------|------|---------------|--------|
| GET | `/polls/{pollId}` | none | `200` poll, status, per-option counts, totalVotes, participants |
| POST | `/polls/{pollId}/participants` | `{sessionId}` | `200`, idempotent join. Increments participant count once per session |
| POST | `/polls/{pollId}/votes` | `{sessionId, optionId}` | `200` vote recorded. `409 ALREADY_VOTED`. `409 POLL_CLOSED`. `400` invalid input |
| GET | `/polls/{pollId}/votes/{sessionId}` | none | `200 {optionId}` or `404`. Lets a reload show confirmation |
| POST | `/polls/{pollId}/close` | header `x-presenter-key` | `200` closed (idempotent). `403` bad key |

Error shape: `{ "error": { "code": "ALREADY_VOTED", "message": "..." } }`.

Response for GET poll:

```json
{
  "id": "startup-pulse",
  "question": "Which experiment would you run first?",
  "status": "open",
  "options": [{ "id": "A", "label": "...", "votes": 0 }],
  "totalVotes": 0,
  "participants": 0
}
```

## DynamoDB (single table `PK`, `SK`)

| Item | PK | SK | Attributes |
|------|----|----|-----------|
| Poll summary | `POLL#startup-pulse` | `META` | `status` (absent = open), `votes_A`, `votes_B`, `votes_C`, `participants` (numbers) |
| Vote | `POLL#startup-pulse` | `VOTE#<sessionId>` | `optionId`, `createdAt` |
| Participant | `POLL#startup-pulse` | `PARTICIPANT#<sessionId>` | `createdAt` |

- **Vote**: `TransactWriteItems` of (1) Put vote item with `attribute_not_exists(PK)`, and (2) Update META `ADD votes_X 1` with condition `attribute_not_exists(#status) OR #status = :open`. A cancelled transaction is mapped to `ALREADY_VOTED` or `POLL_CLOSED` using `CancellationReasons`.
- **Join**: `TransactWriteItems` of Put participant with `attribute_not_exists(PK)` and Update META `ADD participants 1`. A condition failure means the session already joined and is treated as success.
- **Close**: `UpdateItem SET #status = :closed`.
- **Read**: one `GetItem` on META (strongly consistent). The META item is created implicitly by the first update, so no seeding step is needed.

## Backend structure

- `poll.ts`: fixed poll definition.
- `repository.ts`: `PollRepository` interface, `DynamoPollRepository`.
- `memoryRepository.ts`: in-memory implementation for tests.
- `handler.ts`: routing, validation, auth, and response mapping, `createHandler(repo, config)`.
- `index.ts`: Lambda entry, wires Dynamo repo and env (`TABLE_NAME`, `PRESENTER_KEY`, `ALLOWED_ORIGIN`).

The presenter key is compared with a constant-time comparison. It is supplied as a SAM parameter (`NoEcho`).

## Front end structure

- `api.ts`: typed fetch client.
- `session.ts`: session id (`sessionStorage`), local record of the vote.
- `usePoll.ts`: polls `GET /polls/{id}` every 2s, pauses when the tab is hidden.
- `VotePage.tsx`, `PresenterPage.tsx`, `ResultBars.tsx`, `QrPanel.tsx` (uses `qrcode.react`).
- `styles.css`: design tokens and layout.

Bar animation uses a CSS `transition` on `width`, and disabled under `prefers-reduced-motion`. Counts animate with a small `useAnimatedNumber` hook that is also disabled under reduced motion.

## Design system

White background `#FFFFFF`, soft lavender surface `#F6F3FF`, primary purple `#790ECB`, hover `#6309A8`, text `#1B1230`, muted `#5E5575`, border `#E4DBF5`. System font stack, rounded 16px cards, generous spacing. Primary text on purple uses white, which passes AA.

## Security

- The key is checked server side only. CORS allows the Amplify origin.
- Inputs validated: `sessionId` is 8 to 64 chars of `[A-Za-z0-9-]`, `optionId` must be in the poll.
- API Gateway throttling (burst 200, rate 100 rps) protects the table.
- Lambda role has only `GetItem`, `UpdateItem`, `PutItem` on the table.

## Testing strategy

- Backend (Vitest): handler tests against the in-memory repository covering every route, status code and the presenter key. Dynamo repository tests with `aws-sdk-client-mock` check the transaction shapes and the cancellation mapping.
- Front end (Vitest + Testing Library): vote flow, already voted, closed poll, error retry, presenter bar widths, QR presence, close confirmation, key prompt.

## Decisions

- Polling every 2s instead of WebSockets: simpler, fits the requirement of 3s, and works with HTTP API.
- Counters on the META item instead of counting votes by query: constant-cost reads under polling load. A single item sustains about 1000 writes per second, well above this event.
- Single fixed poll: avoids unneeded admin UI.
