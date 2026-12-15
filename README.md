# Startup Pulse

Live audience voting for a startup event. Specs: `.kiro/specs/startup-pulse/`. Steering: `.kiro/steering/`.

## Develop
```
npm install
npm test            # backend + web tests
npm run typecheck
npm run build
```

## Deploy
1. Backend: `sam build && sam deploy --guided --parameter-overrides PresenterKey=<secret> AllowedOrigin=<amplify origin>`. Copy the `ApiUrl` output.
2. Front end: connect the repo in AWS Amplify Hosting (it picks up `amplify.yml`). Set env var `VITE_API_URL` to `ApiUrl`.
3. In Amplify > Rewrites and redirects, add a rewrite: source `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>`, target `/index.html`, type `200 (Rewrite)`. This makes `/present` load.
4. Open `https://<app>/present`, enter the presenter key, and show the QR code.

The first deploy of `AllowedOrigin` can be `*`, then tighten it after Amplify gives you the domain.
