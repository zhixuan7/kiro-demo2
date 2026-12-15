# Product

Startup Pulse is a live audience voting app for a startup event. Audience members scan a QR code, vote once from their phone, and the presenter shows live results on a big screen.

- One fixed poll: "Which experiment would you run first?" with options A, B, C.
- One vote per browser session per poll.
- The presenter can close voting. Results persist in DynamoDB.
- Do not build a winner reveal feature until it is requested.
- Specs live in `.kiro/specs/startup-pulse/`. Update them when behavior changes.
