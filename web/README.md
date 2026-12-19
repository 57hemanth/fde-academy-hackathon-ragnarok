# ClauseGuard web

Next.js (App Router, TypeScript, Tailwind CSS 4) front end for ClauseGuard. It is built as a static export and served by the FastAPI app from `app/static`.

Pages:

- `/`: Console, with persona switcher, answers, worksheet, flags, next steps, evidence, the "Why this answer" trace, and voice in and out.
- `/documents/`: Document health, showing how every data-room file was read and whether it is used.
- `/about/`: How the request flows (input guard → agent → skills → output guard).

## Develop

```bash
cd web
npm install
npm run dev            # http://localhost:3000
```

In dev, API calls go to `/__api/*`, which `next.config.ts` proxies to `API_PROXY` (default: the deployed Cloud Run service), so CORS is not needed:

```bash
API_PROXY=http://localhost:8000 npm run dev                     # local FastAPI
NEXT_PUBLIC_API_BASE=https://your-backend npm run dev           # call a backend directly (needs CORS)
```

In production builds the API base is same-origin (`/ask`, `/trace/{id}`, `/documents`, `/health`) unless `NEXT_PUBLIC_API_BASE` is set at build time.

Deep links: `/?as=vikram&q=What%20is%20the%20status%20of%20my%20claim%3F` selects a persona (`priya`, `rajesh`, `vikram`, `karan`) and asks the question.

## Build and ship into the FastAPI app

```bash
npm run build          # static export to web/out
npm run export:app     # build, then replace app/static with web/out
                       # (the old single-file console is kept as app/static/legacy.html)
npm run copy:app       # copy only, if you already built
```

## Backend requirements

- Serve `app/static` at the site root with HTML lookup, for example `app.mount("/", StaticFiles(directory="app/static", html=True), name="static")`. Mount it **after** the API routes so `/ask`, `/trace/{id}`, `/documents` and `/health` still win.
- `/_next/static/...` holds the JS and CSS chunks. They are served by the same mount and can be cached as immutable.
- Pages use trailing slashes: `/documents/` (page) and `/documents` (JSON API) are different paths. Links in the app always use `/documents/`.
- `404.html` is included if you want a custom not-found page.
