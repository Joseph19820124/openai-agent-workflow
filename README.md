# Agent Workflow Server

Agent workflow server built around skill loading and OpenAI tool-calling, aligned with the docs in `docs/`.

## Features

- External triggers: GitHub, Slack, Cron, or manual simulation.
- Skill loader: `skills/*/skill.json` with instructions and examples.
- Tool interface: outbound HTTP, GitHub comments, logging.
- Job idempotency: `X-Idempotency-Key` per request.

## Endpoints

- `GET /healthz`
- `GET /skills`
- `POST /webhooks/github`
- `POST /webhooks/slack`
- `POST /triggers/cron`
- `POST /simulate`

## Local setup

```bash
npm install
cp .env.example .env
npm run dev
```

## Environment variables

- `OPENAI_API_KEY` (required for agent execution)
- `OPENAI_MODEL` (default: `gpt-4.1-mini`)
- `GITHUB_WEBHOOK_SECRET` (optional, GitHub signature verification)
- `SLACK_SIGNING_SECRET` (optional, Slack signature verification)
- `ALLOWED_OUTBOUND_HOSTS` (comma-separated, e.g. `api.github.com`)
- `JOB_TTL_SECONDS` (default: 3600)
- `MAX_TOOL_CALLS` (default: 6)
- `SKILL_DIR` (default: `skills`)

## Deploy to Railway

1. Push this repo to GitHub.
2. Create a new Railway project from the GitHub repo.
3. Set Railway environment variables to match `.env.example`.
4. Railway will detect Node and run `npm install` + `npm start`.
5. Copy the public Railway URL; you will need it for webhooks.

## Configure GitHub webhook

1. Go to your GitHub repo → Settings → Webhooks → Add webhook.
2. Payload URL: `https://<your-railway-app>.up.railway.app/webhooks/github`
3. Content type: `application/json`
4. Secret: same value as `GITHUB_WEBHOOK_SECRET`
5. Choose the events you want (e.g. Issues, Pull requests).

## Simulate a trigger

```bash
curl -X POST http://localhost:3000/simulate \
  -H "Content-Type: application/json" \
  -d '{"trigger":"manual","payload":{"goal":"summarize this"}}'
```
