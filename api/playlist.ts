import { getRequestListener } from '@hono/node-server';
import app from '../lib/api.ts';

export default getRequestListener(app.fetch, { overrideGlobalObjects: false });
