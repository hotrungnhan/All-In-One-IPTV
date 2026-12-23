import snapshot from '../channels.json' with { type: 'json' };
import { proxyBase } from '../public/proxy.js';

const catalogURL = 'https://raw.githubusercontent.com/hotrungnhan/All-In-One-IPTV/main/channels.json';
const adGroup = 'Quảng cáo';
const areas = new Intl.Collator('vi', { sensitivity: 'base' });
const queryRoute = {
  '/http.m3u': 'http',
  '/fpt.udp.m3u': 'fpt',
  '/viettel.udp.m3u': 'viettel',
  '/vnpt.udp.m3u': 'vnpt',
  '/playlist-options.json': 'options',
};

function groupName(channel) {
  const group = channel.attributes['group-title'];
  if (channel.tags.includes('ads')) return adGroup;
  return group || 'Chưa phân nhóm';
}

function groupKey(name) {
  return name.normalize('NFC').toLocaleLowerCase('vi');
}

async function loadCatalog() {
  try {
    const response = await fetch(catalogURL, { signal: AbortSignal.timeout(2500) });
    if (response.ok) {
      const catalog = await response.json();
      if (catalog.headers?.http && Array.isArray(catalog.channels)) return catalog;
    }
  } catch {
    // A bundled copy keeps the playlist available during a source outage.
  }
  return snapshot;
}

function channelOptions(catalog) {
  return Object.fromEntries(Object.keys(catalog.headers).map((provider) => {
    const counts = new Map();
    for (const channel of catalog.channels) {
      if (channel.provider !== provider || !channel.enabled) continue;
      const name = groupName(channel);
      const key = groupKey(name);
      const item = counts.get(key) ?? { name, count: 0, default: name !== adGroup };
      item.count += 1;
      counts.set(key, item);
    }
    const groups = [...counts.values()]
      .sort((a, b) => Number(b.default) - Number(a.default) || areas.compare(a.name, b.name));
    return [provider, groups];
  }));
}

function render(catalog, provider, proxy, groups) {
  const lines = [catalog.headers[provider]];
  for (const channel of catalog.channels) {
    if (channel.provider !== provider || !channel.enabled) continue;
    const group = groupName(channel);
    if (groups.size ? !groups.has(groupKey(group)) : group === adGroup) continue;
    const metadata = Object.entries(channel.attributes).map(([key, value]) => ` ${key}="${value}"`).join('');
    let stream = channel.stream;
    if (proxy) {
      const [protocol, endpoint] = stream.split('://');
      stream = `${proxy}/${protocol}/${endpoint.replace(/^@/, '')}`;
    }
    lines.push(`#EXTINF:${channel.duration}${metadata},${channel.name}`, stream);
  }
  return lines.join('\n') + '\n';
}

export default async function handler(request, response) {
  response.setHeader('Access-Control-Allow-Origin', '*');
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    return response.status(405).end();
  }
  const url = new URL(request.url, 'http://localhost');
  const { searchParams } = url;
  const provider = Object.hasOwn(queryRoute, url.pathname) ? queryRoute[url.pathname] : searchParams.get('playlist');
  const catalog = await loadCatalog();
  response.setHeader('Vercel-CDN-Cache-Control', 's-maxage=180, stale-while-revalidate=300');
  if (provider === 'options') return response.json(channelOptions(catalog));
  if (!Object.hasOwn(catalog.headers, provider)) return response.status(404).send('Playlist not found.');
  let proxy;
  if (provider !== 'http' && searchParams.has('proxy')) {
    try {
      proxy = proxyBase(searchParams.get('proxy'));
    } catch {
      return response.status(400).send('Enter a valid HTTP or HTTPS udpxy base URL.');
    }
  }
  const groups = new Set(searchParams.getAll('group').map(groupKey));
  const filename = provider === 'http' ? 'http.m3u' : `${provider}.udp.m3u`;
  response.setHeader('Content-Type', 'audio/x-mpegurl; charset=utf-8');
  const disposition = searchParams.get('download') === '1' ? 'attachment' : 'inline';
  response.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
  response.send(render(catalog, provider, proxy, groups));
}
