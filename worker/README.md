# AutoFlow — 100% Free Native Cloudflare Worker Backend

Runs AutoFlow's complete API, queue retries, DLQ, cron schedules, and AI features **100% on Cloudflare's $0 Free Tier** (no credit card required).

## Architecture
- **Router:** Hono
- **Database:** Cloudflare D1 (SQLite) — replaces MongoDB/Mongoose
- **Queue + Retries + DLQ:** Cloudflare Queues (`10,000 ops/day` free) — replaces BullMQ/Redis
- **Idempotency Locks:** D1 `UNIQUE` keys + 24h expiry cleanup
- **Cron Schedules:** Cloudflare Cron Triggers (`* * * * *`)
- **Auth & HMAC:** Web Crypto (`PBKDF2-SHA256`, timing-safe `HMAC-SHA256`) + `jose` JWT
- **AI & Email:** Direct `fetch()` to Gemini REST API and Resend HTTP API

## One-time Setup & Deploy Commands
```powershell
cd worker
npm install

# 1. Login to Cloudflare (opens browser)
npx wrangler login

# 2. Create D1 database (copy the printed database_id into wrangler.jsonc)
npx wrangler d1 create autoflow-db

# 3. Create main queue and dead-letter queue
npx wrangler queues create autoflow-jobs
npx wrangler queues create autoflow-dlq

# 4. Initialize database tables on Cloudflare D1
npm run db:init:remote

# 5. Add secrets (never committed to git)
npx wrangler secret put JWT_SECRET
npx wrangler secret put GEMINI_API_KEY
# Optional for real email delivery (otherwise runs in honest sandbox mode):
npx wrangler secret put RESEND_API_KEY

# 6. Deploy backend
npm run deploy
```

You will receive a free URL like `https://autoflow-api.<your-subdomain>.workers.dev`.
Set `VITE_API_BASE_URL=https://autoflow-api.<your-subdomain>.workers.dev/api` on Cloudflare Pages, and set `CLIENT_URL` in `wrangler.jsonc` to your exact `https://<project>.pages.dev` URL before redeploying.
