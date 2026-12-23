import { fetchM3U, loadPlaylists, parsePlaylist, playlistDirectory, playlists, renderPlaylist, type Channel } from '../lib/playlist.ts';
import { normalizeGroups } from './groups.ts';

const ntdiptv = 'https://raw.githubusercontent.com/ntd249/ntdiptv/main';
const upstream = {
  fpt: ntdiptv + '/fptudp',
  viettel: ntdiptv + '/viettelrtp',
  vnpt: ntdiptv + '/mytvrtp',
  http: 'https://raw.githubusercontent.com/khanh71/All-In-One-IPTV/main/http-iptv.m3u',
};

const current = await loadPlaylists(true);
const updates = await Promise.all(Object.entries(upstream).map(async ([provider, url]) => {
  const source = (await fetchM3U(url)).replaceAll('tvg-logo="tvg-logo="', 'tvg-logo="');
  const playlist = parsePlaylist(source, provider);
  const existing = current[provider].channels;
  const byStream = new Map(existing.map((channel) => [channel.stream, channel]));
  const byChannel = new Map(existing.map((channel) => [channelKey(channel), channel]));

  for (const channel of playlist.channels) {
    const key = channelKey(channel);
    const stream = byStream.get(channel.stream);
    const previous = stream && channelKey(stream) === key ? stream : byChannel.get(key);
    const logo = previous?.attributes['tvg-logo'];
    if (logo !== undefined) channel.attributes['tvg-logo'] = logo;
    else if (/^https?:\/\/(?:[\w-]+\.)*imgur\.com\//i.test(channel.attributes['tvg-logo'] ?? '')) {
      delete channel.attributes['tvg-logo'];
    }
  }

  normalizeGroups(playlist);
  const filename = playlists[provider as keyof typeof playlists];
  return [`${playlistDirectory}/${filename}`, renderPlaylist(playlist, { includeAds: true })] as const;
}));

await Promise.all(updates.map(([path, body]) => Bun.write(path, body)));

function channelKey({ attributes, name }: Channel) {
  return (attributes['tvg-id'] || name).toLowerCase();
}
