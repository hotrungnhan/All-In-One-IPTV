import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import { channelOptions, loadPlaylists, renderPlaylist, playlists, type Provider } from './playlist.js';
import { proxyBase } from './proxy.js';

export const apiPaths = ['/api/playlist', '/playlist-options.json', ...Object.values(playlists).map((filename) => '/' + filename)];
const app = new Hono();
app.use('*', cors());

let cached: { value: ReturnType<typeof loadPlaylists>; expires: number } | undefined;

function readPlaylists() {
  if (!cached || Date.now() >= cached.expires) {
    const value = loadPlaylists(process.env.IPTV_LOCAL_M3U === '1').catch((error) => {
      if (cached?.value === value) cached = undefined;
      throw error;
    });
    cached = { value, expires: Date.now() + 60_000 };
  }
  return cached.value;
}

async function playlistResponse(c: Context, provider?: string) {
  if (provider !== 'options' && (!provider || !Object.hasOwn(playlists, provider))) return c.text('Playlist not found.', 404);
  let proxy;
  const address = c.req.query('proxy');
  if (provider !== 'options' && provider !== 'http' && address !== undefined) {
    try {
      proxy = proxyBase(address);
    } catch {
      return c.text('Enter a valid HTTP or HTTPS udpxy base URL.', 400);
    }
  }
  let lists;
  try {
    lists = await readPlaylists();
  } catch (error) {
    console.error(error);
    return c.text('Playlist source unavailable.', 503);
  }

  c.header('Vercel-CDN-Cache-Control', 's-maxage=180, stale-while-revalidate=300');
  if (provider === 'options') return c.json(channelOptions(lists));
  const disposition = c.req.query('download') === '1' ? 'attachment' : 'inline';
  return c.body(renderPlaylist(lists[provider], { proxy, group: c.req.queries('group') ?? [] }), 200, {
    'Content-Type': 'audio/x-mpegurl; charset=utf-8',
    'Content-Disposition': `${disposition}; filename="${playlists[provider as Provider]}"`,
  });
}

app.get('/api/playlist', (c) => playlistResponse(c, c.req.query('playlist')));
app.get('/playlist-options.json', (c) => playlistResponse(c, 'options'));
for (const [provider, filename] of Object.entries(playlists)) {
  app.get('/' + filename, (c) => playlistResponse(c, provider));
}
app.notFound((c) => apiPaths.includes(c.req.path)
  ? c.text('Method not allowed.', 405, { Allow: 'GET, HEAD' })
  : c.text('Playlist not found.', 404));

export default app;
