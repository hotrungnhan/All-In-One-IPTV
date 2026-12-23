import { proxyBase } from './proxy.js';

const api = location.hostname.endsWith('.github.io') ? 'https://nhan-iptv.vercel.app' : location.origin;
const byId = (id) => document.getElementById(id);
const form = byId('settings');
const provider = byId('provider');
const proxyEnabled = byId('proxy-enabled');
const proxy = byId('proxy');
const groupEnabled = byId('group-enabled');
const groupOptions = byId('group-options');
const playlist = byId('playlist');
const copy = byId('copy');
const download = byId('download');
const status = byId('status');
const selections = new Map();
let options;
let optionsError = false;

function source() {
  return form.elements.transport.value === 'http' ? 'http' : provider.value;
}

function groupSelection() {
  const key = source();
  const groups = options?.[key] ?? [];
  if (!selections.has(key)) selections.set(key, new Set(groups.filter((group) => group.default).map((group) => group.name)));
  return selections.get(key);
}

function showGroups() {
  if (!groupEnabled.checked || !options) return;
  const selected = groupSelection();
  const groups = options[source()] ?? [];
  groupOptions.replaceChildren(...groups.map(({ name, count }) => {
    const label = document.createElement('label');
    label.className = 'check group';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.name = 'group';
    input.value = name;
    input.checked = selected.has(name);
    const text = document.createElement('span');
    text.textContent = name;
    const frequency = document.createElement('small');
    frequency.textContent = count;
    label.append(input, text, frequency);
    return label;
  }));
}

function updateURL() {
  const key = source();
  const multicast = key !== 'http';
  const throughProxy = multicast && proxyEnabled.checked;
  byId('udp-fields').hidden = !multicast;
  byId('proxy-field').hidden = !throughProxy;
  byId('group-picker').hidden = !groupEnabled.checked || !options;
  byId('summary').textContent = multicast
    ? provider.selectedOptions[0].textContent + (throughProxy ? ' qua udpxy' : ' · multicast')
    : 'Kênh truyền hình qua HTTP';
  const filename = multicast ? `${key}.udp.m3u` : 'http.m3u';
  const url = new URL('/' + filename, api);

  let message = '';
  if (throughProxy) {
    try {
      url.searchParams.set('proxy', proxyBase(proxy.value));
    } catch {
      message = 'Nhập địa chỉ udpxy hợp lệ.';
    }
  }
  proxy.setAttribute('aria-invalid', String(Boolean(message)));
  if (!message && groupEnabled.checked) {
    if (!options) {
      message = optionsError ? 'Không tải được nhóm kênh.' : 'Đang tải nhóm kênh…';
    } else {
      const selected = groupSelection();
      const groups = options[key] ?? [];
      if (!selected.size) {
        message = 'Chọn ít nhất một nhóm kênh.';
      } else if (groups.some((group) => selected.has(group.name) !== group.default)) {
        for (const group of selected) url.searchParams.append('group', group);
      }
    }
  }
  playlist.value = message ? '' : url.href;
  copy.disabled = Boolean(message);
  download.hidden = Boolean(message);
  if (!message) {
    url.searchParams.set('download', '1');
    download.href = url.href;
    download.download = filename;
  }
  status.textContent = message;
}

form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('change', ({ target }) => {
  if (target.name === 'group') {
    const selected = groupSelection();
    if (target.checked) selected.add(target.value);
    else selected.delete(target.value);
  } else {
    showGroups();
  }
  updateURL();
});
proxy.addEventListener('input', updateURL);
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(playlist.value);
    status.textContent = 'Đã sao chép URL.';
  } catch {
    playlist.select();
    status.textContent = 'Nhấn Ctrl+C hoặc ⌘C để sao chép URL.';
  }
});

updateURL();
try {
  const response = await fetch(new URL('/playlist-options.json', api));
  if (!response.ok) throw new Error('Group list unavailable');
  options = await response.json();
  showGroups();
} catch {
  optionsError = true;
}
updateURL();
