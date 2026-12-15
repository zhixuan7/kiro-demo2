# Technology

- Front end: React 18, TypeScript (strict), Vite, Vitest, Testing Library. Hosted on AWS Amplify Hosting.
- Back end: AWS Lambda (Node.js 20, TypeScript, esbuild via SAM), Amazon API Gateway HTTP API, Amazon DynamoDB single table.
- Infrastructure is defined in `template.yaml` (AWS SAM).
- Use AWS SDK v3 only. Grant least privilege IAM.
- Secrets (presenter key) are SAM `NoEcho` parameters. Never commit them or log them.
- Validate all input in the handler. Use conditional writes and transactions for correctness, not read-then-write.
- Commands: `npm test`, `npm run typecheck`, `npm run build` from the repo root.
