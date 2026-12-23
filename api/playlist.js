import { getRequestListener } from '@hono/node-server';
import app from '../lib/api.js';

export default getRequestListener(app.fetch, { overrideGlobalObjects: false });
