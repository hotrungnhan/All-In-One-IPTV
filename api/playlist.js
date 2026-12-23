import { channelOptions, loadPlaylists, renderPlaylist, sources } from '../lib/playlist.js';
import { proxyBase } from '../public/proxy.js';

const routes = Object.fromEntries(Object.entries(sources).map(([provider, { filename }]) => ['/' + filename, provider]));
routes['/playlist-options.json'] = 'options';

let cached;

function playlists() {
  if (!cached || Date.now() >= cached.expires) {
    const value = loadPlaylists({ fallback: true }).catch((error) => {
      if (cached?.value === value) cached = undefined;
      throw error;
    });
    cached = { value, expires: Date.now() + 60_000 };
  }
  return cached.value;
}

export default async function handler(request, response) {
  response.setHeader('Access-Control-Allow-Origin', '*');
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    return response.status(405).end();
  }
  const { pathname, searchParams } = new URL(request.url, 'http://localhost');
  const provider = Object.hasOwn(routes, pathname) ? routes[pathname] : searchParams.get('playlist');
  if (provider !== 'options' && !Object.hasOwn(sources, provider)) {
    return response.status(404).send('Playlist not found.');
  }

  let proxy;
  if (Object.hasOwn(sources, provider) && provider !== 'http' && searchParams.has('proxy')) {
    try {
      proxy = proxyBase(searchParams.get('proxy'));
    } catch {
      return response.status(400).send('Enter a valid HTTP or HTTPS udpxy base URL.');
    }
  }

  let lists;
  try {
    lists = await playlists();
  } catch (error) {
    console.error(error);
    return response.status(503).send('Playlist source unavailable.');
  }
  response.setHeader('Vercel-CDN-Cache-Control', 's-maxage=180, stale-while-revalidate=300');
  if (provider === 'options') return response.json(channelOptions(lists));
  response.setHeader('Content-Type', 'audio/x-mpegurl; charset=utf-8');
  const disposition = searchParams.get('download') === '1' ? 'attachment' : 'inline';
  response.setHeader('Content-Disposition', `${disposition}; filename="${sources[provider].filename}"`);
  return response.send(renderPlaylist(lists[provider], { proxy, group: searchParams.getAll('group') }));
}
