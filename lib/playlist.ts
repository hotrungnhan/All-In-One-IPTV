import { readFile } from 'node:fs/promises';

export const playlistDirectory = 'data';
export const playlists = {
  fpt: 'fpt.udp.m3u',
  viettel: 'viettel.udp.m3u',
  vnpt: 'vnpt.udp.m3u',
  http: 'http.m3u',
};

export type Provider = keyof typeof playlists;

type Entry = {
  duration: string;
  name: string;
  attributes: Record<string, string>;
  directives: string[];
};

export type Channel = Entry & { stream: string };
export type Playlist = { header: string; channels: Channel[] };

export type Filters = {
  proxy?: string;
  group?: string[];
  includeAds?: boolean;
};

export type GroupOption = { name: string; count: number; default: boolean };

const published = 'https://raw.githubusercontent.com/hotrungnhan/iptv/refs/heads/main';
const extinf = /^#EXTINF:(-?\d+(?:\.\d+)?)(\s+(?:[\w-]+="[^"]*"\s*)+)?,(.*)$/;
const attribute = /([\w-]+)="([^"]*)"/g;
const adGroup = 'Quảng cáo';
export const adSourceGroups = new Set(['FPT Advertisement', 'FPT Service', 'Viettel Service', 'MyTV Service']);
const sort = new Intl.Collator('vi', { sensitivity: 'base' });

export function searchKey(text: string) {
  return text.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Mark}/gu, '').replace(/đ/g, 'd');
}

function groupFor(channel: Channel) {
  return channel.attributes['tvg-tag'] === 'ads' ? adGroup : channel.attributes['group-title'] || 'Chưa phân nhóm';
}

export function parsePlaylist(contents: string, provider: string): Playlist {
  const [header, ...lines] = contents.trim().split(/\r?\n/);
  if (!/^#EXTM3U(?:\s|$)/.test(header)) throw new Error(`${provider}: missing #EXTM3U header`);

  const channels: Channel[] = [];
  let pending: Entry | undefined;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('#EXTINF:')) {
      const entry = extinf.exec(line);
      if (pending || !entry) throw new Error(`${provider}: invalid #EXTINF entry`);
      const [, duration, metadata, name] = entry;
      const attributes = Object.fromEntries([...(metadata ?? '').matchAll(attribute)].map(([, key, value]) => [key, value]));
      if (adSourceGroups.has(attributes['tvg-source-group'])) attributes['tvg-tag'] = 'ads';
      pending = { duration, attributes, name, directives: [] };
    } else if (line.startsWith('#')) {
      if (pending && /^#EXT\w+[:=]/.test(line)) pending.directives.push(line);
    } else if (line) {
      const validStream = provider === 'http' ? /^https?:\/\//i.test(line) && URL.canParse(line) : /^(udp|rtp):\/\/\S+$/.test(line);
      if (!pending || !validStream) throw new Error(`${provider}: invalid stream entry`);
      channels.push({ ...pending, stream: line });
      pending = undefined;
    }
  }
  if (pending || !channels.length) throw new Error(`${provider}: empty or incomplete playlist`);
  return { header, channels };
}

export async function fetchM3U(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000), cache: 'no-cache' });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.text();
}

export async function loadPlaylists(local = false) {
  const entries = await Promise.all(Object.entries(playlists).map(async ([provider, filename]) => {
    const path = `${playlistDirectory}/${filename}`;
    if (!local) {
      try {
        return [provider, parsePlaylist(await fetchM3U(`${published}/${path}`), provider)] as const;
      } catch {
        // Use the bundled M3U if GitHub is unavailable.
      }
    }
    return [provider, parsePlaylist(await readFile(path, 'utf8'), provider)] as const;
  }));
  return Object.fromEntries(entries);
}

export function channelOptions(lists: Record<string, Playlist>) {
  return Object.fromEntries(Object.entries(lists).map(([provider, { channels }]) => {
    const counts = new Map<string, GroupOption>();
    for (const channel of channels) {
      const name = groupFor(channel);
      const key = searchKey(name);
      const option = counts.get(key) ?? { name, count: 0, default: channel.attributes['tvg-tag'] !== 'ads' };
      option.count += 1;
      counts.set(key, option);
    }
    const groups = [...counts.values()].sort((a, b) => Number(b.default) - Number(a.default) || sort.compare(a.name, b.name));
    return [provider, groups];
  }));
}

export function renderPlaylist(playlist: Playlist, { proxy, group = [], includeAds = false }: Filters = {}) {
  const lines = [playlist.header];
  const groups = new Set(group.map(searchKey));
  for (const channel of playlist.channels) {
    const { attributes, name } = channel;
    const groupName = groupFor(channel);
    const channelTag = attributes['tvg-tag'] ?? 'tv';
    if (channelTag === 'ads' && !includeAds && !groups.has(searchKey(adGroup))) continue;
    const numberedGroup = attributes['group-title'] ?? '';
    const aliases = [groupName, numberedGroup.replace(/^\d{2} /, ''), attributes['tvg-source-group'] || 'Chưa phân nhóm'];
    if (groups.size && !aliases.some((alias) => groups.has(searchKey(alias)))) continue;

    const metadata = Object.entries(attributes).map(([key, value]) => ` ${key}="${value}"`).join('');
    const stream = proxy
      ? channel.stream.replace(/^(udp|rtp):\/\/@?/, (_, protocol) => `${proxy}/${protocol}/`)
      : channel.stream;
    lines.push(`#EXTINF:${channel.duration}${metadata},${name}`, ...channel.directives, stream);
  }
  return lines.join('\n') + '\n';
}
