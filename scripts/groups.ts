import { searchKey, type Playlist } from '../lib/playlist.ts';

const titles = [
  'VTV',
  'HTV & HTVC',
  'THVL',
  'Tin tức & Chính luận',
  'Thể thao',
  'Phim truyện',
  'Giải trí',
  'Thiếu nhi',
  'Âm nhạc',
  'Khám phá & Đời sống',
  'Địa phương • Miền Bắc',
  'Địa phương • Miền Trung',
  'Địa phương • Miền Nam',
  'Quốc tế',
  'Radio',
  'Khác',
];

const groupTitles = titles.map((title, index) => `${String(index + 1).padStart(2, '0')} ${title}`);

const topics = {
  4: [
    'antvhd', 'qpvnhd', 'oninfotv', 'hitv', 'bbcworldnews', 'bloomberg', 'cna', 'cnbc', 'cnn',
    'france24eng', 'france 24 (francais)', 'al jazeera', 'cctv13', 'first india news rajasthan',
    'phoenix infonews channel', 'poccnr 24', 'russia today', 'russia today deutsch', 'feed quoc hoi',
  ],
  5: ['htvthethaohd', 'onsports', 'onsportsplus', 'onfootball', 'onsportsnews', 'ongolf', 'spotv1', 'spotv2'],
  6: [
    'htvcphimhd', 'cinemaworld', 'cinemaworldhd', 'cinemaxhd', 'hbohd', 'kix', 'warnertvhd',
    'oncine', 'onmovies', 'onphimviet', 'onviedramas', 'hollywood', 'tv1000 pycckoe',
  ],
  7: ['axnhd', 'onechannel', 'ontrending', 'onviegiaitri', 'sctv2hd', 'sctv6hd'],
  8: [
    'cbeebies', 'bbc cbeebies', 'cartoonhd', 'boomerang', 'davinci', 'dreamworks', 'onbibi',
    'onkids', 'carousel', 'cctv14',
  ],
  9: ['htvccanhachd', 'onmusic', 'boxhits', 'musicbox', 'kmtv korea', 'cctv15'],
  10: [
    'htvcdulichhd', 'htvcphunuhd', 'animalhd', 'afnhd', 'bbcearth', 'bbclifestyle', 'discoveryasiahd',
    'discoveryhd', 'fashionhd', 'outdoorhd', 'tlchd', 'hgtv', 'onlife', 'ono2tv', 'onvfamily',
    'onstyle', 'dmax', 'woman', 'math!',
  ],
};
const topicByChannel = new Map(Object.entries(topics).flatMap(([number, channels]) =>
  channels.map((channel) => [channel, Number(number)] as const)));

const regions = {
  11: [
    'hanoi', 'bacninh', 'quangninh', 'haiphong', 'haiphongplus', 'dienbien', 'laichau', 'laocai',
    'sonla', 'tuyenquang', 'caobang', 'langson', 'thainguyen', 'phutho', 'hungyen', 'ninhbinh',
  ],
  12: [
    'thanhhoa', 'nghean', 'hatinh', 'quangtri', 'hue', 'danang', 'quangngai', 'gialai', 'daklak',
    'khanhhoa', 'lamdong',
  ],
  13: ['dongnai', 'cantho', 'tayninh', 'dongthap', 'angiang', 'camau'],
};
const regionByChannel = new Map(Object.entries(regions).flatMap(([number, channels]) =>
  channels.map((channel) => [channel, Number(number)] as const)));

const adSourceGroups = new Set(['FPT Advertisement', 'FPT Service', 'Viettel Service', 'MyTV Service']);

function tagFor(group: string, name: string) {
  if (adSourceGroups.has(group) || name.toLowerCase() === 'mytv promo') return 'ads';
  if (group === 'Phát Thanh') return 'radio';
  if (group.endsWith(' Service') || name.startsWith('(')) return 'service';
  return 'tv';
}

export function normalizeGroups(playlist: Playlist) {
  for (const channel of playlist.channels) {
    const { attributes, name } = channel;
    const sourceGroup = attributes['group-title'] ?? '';
    const tag = attributes['tvg-tag'] ?? tagFor(sourceGroup, name);
    const originalGroup = searchKey(sourceGroup);
    const title = name.replace(/\s+\((?:[248]K|U?F?HD|SD|H26[45])\b[^)]*\)$/i, '').replace(/\s+(?:HD|SD)$/i, '');
    const id = searchKey(attributes['tvg-id'] || title);
    const region = regionByChannel.get(id.replace(/\d+(?:hd)?$/, '')) ||
      (id === 'thanh hoa' ? 12 : undefined);

    let number = 16;
    if (tag === 'radio') number = 15;
    else if (tag !== 'ads') {
      if (originalGroup === 'vtv') number = 1;
      else if (/^vinhlong\d+(?:hd)?$/.test(id)) number = 3;
      else if (topicByChannel.has(id)) number = topicByChannel.get(id) ?? number;
      else if (originalGroup === 'htv' || originalGroup === 'htv/htvc') number = 2;
      else if (region) number = region;
      else if (originalGroup.startsWith('quoc te')) number = 14;
    }
    attributes['group-title'] = groupTitles[number - 1];
    if (sourceGroup) attributes['tvg-source-group'] = sourceGroup;
    if (tag !== 'tv') attributes['tvg-tag'] = tag;
  }
  playlist.channels.sort((a, b) => a.attributes['group-title'].localeCompare(b.attributes['group-title']));
}
