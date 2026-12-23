import { readFile } from 'node:fs/promises';
import { isIPv4 } from 'node:net';
import { join } from 'node:path';
import { groupTitles, normalizeGroups, searchKey } from './groups.js';
import logoOverrides from './logo-overrides.json' with { type: 'json' };

const ntdiptv = 'https://raw.githubusercontent.com/ntd249/ntdiptv/main';
const published = 'https://raw.githubusercontent.com/hotrungnhan/All-In-One-IPTV/main';
const knownGroups = new Set(groupTitles);
export const playlistDirectory = 'data';
export const sources = {
  fpt: { filename: 'fpt.udp.m3u', url: ntdiptv + '/fptudp' },
  viettel: { filename: 'viettel.udp.m3u', url: ntdiptv + '/viettelrtp' },
  vnpt: { filename: 'vnpt.udp.m3u', url: ntdiptv + '/mytvrtp' },
  http: {
    filename: 'http.m3u',
    url: 'https://raw.githubusercontent.com/khanh71/All-In-One-IPTV/main/http-iptv.m3u',
  },
};

const extinf = /^#EXTINF:(-?\d+(?:\.\d+)?)(\s+(?:[\w-]+="[^"]*"\s*)+)?,(.*)$/;
const attrs = /([\w-]+)="([^"]*)"/g;
const multicast = /^(udp|rtp):\/\/(?:(?<source>[\d.]+)?@)?(?<group>[\d.]+):(?<port>\d+)$/;
const adGroup = 'Quảng cáo';
const sort = new Intl.Collator('vi', { sensitivity: 'base' });

function groupFor(channel) {
  return channel.tag === 'ads' ? adGroup : channel.attributes['group-title'] || 'Chưa phân nhóm';
}

function tagFor(group, name) {
  if (group === 'FPT Advertisement' || name.toLowerCase() === 'mytv promo') return 'ads';
  if (group === 'Phát Thanh') return 'radio';
  if (group?.endsWith(' Service') || name.startsWith('(')) return 'service';
  return 'tv';
}

function streamIsValid(url, provider) {
  if (provider === 'http') return /^https?:\/\//i.test(url) && URL.canParse(url);
  const address = multicast.exec(url)?.groups;
  if (!address || !isIPv4(address.group) || (address.source && !isIPv4(address.source))) return false;
  const firstOctet = Number(address.group.split('.')[0]);
  return firstOctet >= 224 && firstOctet <= 239 && Number(address.port) >= 1 && Number(address.port) <= 65535;
}

function redirectLogo(attributes) {
  const logo = attributes['tvg-logo'];
  if (!logo) return;
  if (Object.hasOwn(logoOverrides, logo)) {
    attributes['tvg-logo'] = logoOverrides[logo];
  } else if (/^https?:\/\/(?:[\w-]+\.)*imgur\.com\//i.test(logo)) {
    attributes['tvg-logo'] = '';
  }
}

export function parsePlaylist(contents, provider) {
  const lines = contents.trim().split(/\r?\n/);
  const header = lines.shift();
  if (!/^#EXTM3U(?:\s|$)/.test(header)) throw new Error(`${provider}: missing #EXTM3U header`);
  const channels = [];
  let pending;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('#EXTINF:')) {
      const entry = extinf.exec(line.replace('tvg-logo="tvg-logo="', 'tvg-logo="'));
      if (pending || !entry) throw new Error(`${provider}: invalid #EXTINF entry`);
      const [, duration, metadata, name] = entry;
      const attributes = Object.fromEntries([...(metadata ?? '').matchAll(attrs)].map(([, key, value]) => [key, value]));
      redirectLogo(attributes);
      pending = { duration, attributes, name, tag: attributes['tvg-tag'] ?? tagFor(attributes['group-title'], name), directives: [] };
    } else if (line.startsWith('#')) {
      if (pending && /^#EXT\w+[:=]/.test(line)) pending.directives.push(line);
    } else if (line) {
      if (!pending || !streamIsValid(line, provider)) throw new Error(`${provider}: invalid stream entry`);
      channels.push({ ...pending, stream: line });
      pending = undefined;
    }
  }
  if (pending || !channels.length) throw new Error(`${provider}: empty or incomplete playlist`);
  return { header, channels };
}

async function loadSource(provider, { filename, url }, { upstream, local }) {
  const file = join(process.cwd(), playlistDirectory, filename);
  if (local) return parsePlaylist(await readFile(file, 'utf8'), provider);
  try {
    const source = upstream ? url : `${published}/${playlistDirectory}/${filename}`;
    const response = await fetch(source, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`${provider}: upstream returned HTTP ${response.status}`);
    const playlist = parsePlaylist(await response.text(), provider);
    if (!upstream && playlist.channels.some(({ attributes }) => !knownGroups.has(attributes['group-title']))) {
      throw new Error(`${provider}: published file has an unrecognized group`);
    }
    return playlist;
  } catch (error) {
    if (upstream) throw error;
    return parsePlaylist(await readFile(file, 'utf8'), provider);
  }
}

export async function loadPlaylists({ upstream = false, local = false } = {}) {
  const entries = await Promise.all(Object.entries(sources).map(async ([provider, source]) => [
    provider,
    await loadSource(provider, source, { upstream, local }),
  ]));
  const playlists = Object.fromEntries(entries);
  if (!upstream) return playlists;

  const logos = new Map();
  for (const [provider, { channels }] of entries) {
    if (provider === 'http') continue;
    for (const { attributes } of channels) {
      if (attributes['tvg-id'] && attributes['tvg-logo']) logos.set(attributes['tvg-id'], attributes['tvg-logo']);
    }
  }
  for (const { attributes } of playlists.http.channels) {
    const id = attributes['tvg-id'] ?? '';
    const logo = logos.get(id) ?? logos.get(id.replace(/hd$/, ''));
    if (logo) attributes['tvg-logo'] = logo;
  }
  for (const [, playlist] of entries) normalizeGroups(playlist);
  return playlists;
}

export function channelOptions(playlists) {
  return Object.fromEntries(Object.entries(playlists).map(([provider, { channels }]) => {
    const counts = new Map();
    for (const channel of channels) {
      const name = groupFor(channel);
      const key = searchKey(name);
      const option = counts.get(key) ?? { name, count: 0, default: channel.tag !== 'ads' };
      option.count += 1;
      counts.set(key, option);
    }
    const groups = [...counts.values()].sort((a, b) => Number(b.default) - Number(a.default) || sort.compare(a.name, b.name));
    return [provider, groups];
  }));
}

export function renderPlaylist(playlist, { proxy, group = [], tag = [], q = '', includeAds = false } = {}) {
  const lines = [playlist.header];
  const groups = new Set(group.map(searchKey));
  const tags = new Set(tag);
  const query = searchKey(q).trim();
  for (const channel of playlist.channels) {
    const { attributes, name } = channel;
    const groupName = groupFor(channel);
    if (channel.tag === 'ads' && !includeAds && !groups.has(searchKey(adGroup))) continue;
    const numberedGroup = attributes['group-title'] ?? '';
    const aliases = [
      groupName,
      numberedGroup.replace(/^\d{2} /, ''),
      attributes['tvg-source-group'] || 'Chưa phân nhóm',
    ];
    if (groups.size && !aliases.some((alias) => groups.has(searchKey(alias)))) continue;
    if (tags.size && !tags.has(channel.tag)) continue;
    if (query && !searchKey(`${name} ${attributes['tvg-id'] ?? ''} ${groupName}`).includes(query)) continue;
    const metadata = Object.entries(attributes).map(([key, value]) => ` ${key}="${value}"`).join('');
    let stream = channel.stream;
    if (proxy && multicast.test(stream)) {
      const [protocol, endpoint] = stream.split('://');
      stream = `${proxy}/${protocol}/${endpoint.replace(/^@/, '')}`;
    }
    lines.push(`#EXTINF:${channel.duration}${metadata},${name}`, ...channel.directives, stream);
  }
  return lines.join('\n') + '\n';
}
