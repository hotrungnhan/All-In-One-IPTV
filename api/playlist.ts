import app from '../lib/api.ts';

Bun.serve({ fetch: app.fetch });
