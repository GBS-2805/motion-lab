import { Hono } from 'hono'

// The Worker in front of the static app. The lab is generated at build time,
// so the only API is a health check; add routes here (with D1/R2 bindings) if
// the lab should sync between devices.
type Env = {
  ASSETS: Fetcher
}

const app = new Hono<{ Bindings: Env }>()

app.get('/api/health', (c) => c.json({ ok: true }))

app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404))

app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw))

export default app
