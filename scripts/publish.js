import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { loadPlaylists, playlistDirectory, renderPlaylist, sources } from '../lib/playlist.js';
import { proxyBase } from '../lib/proxy.js';

const [destination] = process.argv.slice(2);
if (!destination) throw new Error('Usage: node scripts/publish.js OUTPUT_DIRECTORY');
const output = resolve(destination);
const profilesFile = 'profiles.json';
const originalProfiles = await readFile(profilesFile, 'utf8');
const profiles = JSON.parse(originalProfiles);
const reserved = new Set([profilesFile, ...await readdir('dist'), ...Object.values(sources).map(({ filename }) => filename)]);

for (const [key, profile] of Object.entries({
  ...profiles,
  ...requestedProfile(),
})) {
  if (!/^[a-z0-9][a-z0-9._:-]{0,79}$/i.test(key) || reserved.has(key)) {
    throw new Error(`Invalid playlist profile name: ${key}`);
  }
  if (profile.proxy) proxyBase(profile.proxy);
  profiles[key] = profile;
}

const lists = await loadPlaylists({ upstream: true });
await writePlaylists(output);
await cp('dist', output, { recursive: true });
for (const [name, { proxy, ...filters }] of Object.entries(profiles)) {
  await writePlaylists(join(output, name), { ...filters, proxy: proxy ? proxyBase(proxy) : undefined });
}

const profileFileContents = JSON.stringify(profiles, null, 2) + '\n';
await writeFile(join(output, profilesFile), profileFileContents);
if (profileFileContents !== originalProfiles) await writeFile(profilesFile, profileFileContents);
await writePlaylists(resolve(playlistDirectory), { includeAds: true });

function requestedProfile() {
  const { IPTV_PROFILE, IPTV_PROXY, IPTV_GROUP, IPTV_TAG, IPTV_SEARCH } = process.env;
  if (!IPTV_PROFILE) return {};
  const profile = { proxy: IPTV_PROXY?.trim() ?? '' };
  if (IPTV_GROUP?.trim()) profile.group = [IPTV_GROUP.trim()];
  if (IPTV_TAG?.trim()) profile.tag = [IPTV_TAG.trim()];
  if (IPTV_SEARCH?.trim()) profile.q = IPTV_SEARCH.trim();
  return { [IPTV_PROFILE]: profile };
}

async function writePlaylists(directory, settings) {
  await mkdir(directory, { recursive: true });
  await Promise.all(Object.entries(sources).map(([provider, { filename }]) => (
    writeFile(join(directory, filename), renderPlaylist(lists[provider], settings))
  )));
}
