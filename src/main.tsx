import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { proxyBase } from '../lib/proxy.ts';
import type { GroupOption, Provider } from '../lib/playlist.ts';
import Faq from './faq.tsx';
import './style.css';

const api = location.origin;
const providers: Record<Exclude<Provider, 'http'>, string> = { fpt: 'FPT', viettel: 'Viettel', vnpt: 'VNPT / MyTV' };

function ChannelGroups({ groups, selected, onChange }: {
  groups: GroupOption[];
  selected: Set<string>;
  onChange: (name: string, checked: boolean) => void;
}) {
  return (
    <fieldset className="mt-4">
      <legend className="sr-only">Nhóm kênh</legend>
      <div id="group-options" className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
        {groups.map(({ name, count }) => {
          const match = /^(\d{2}) (.*)$/.exec(name);
          return (
            <label key={name} className="checkbox min-h-11 rounded-lg border border-line px-2.5 py-2 text-[0.82rem]">
              <input type="checkbox" name="group" value={name} checked={selected.has(name)}
                onChange={(event) => onChange(name, event.target.checked)} />
              {match && <span className="font-mono text-xs tabular-nums text-muted">{match[1]}</span>}
              <span className="flex-1">{match?.[2] ?? name}</span>
              <span className="text-xs font-normal tabular-nums text-muted">{count}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function App() {
  const [mode, setMode] = useState('udp');
  const [provider, setProvider] = useState<Exclude<Provider, 'http'>>('fpt');
  const [useProxy, setUseProxy] = useState(true);
  const [proxy, setProxy] = useState('http://192.168.1.1:4022');
  const [useGroups, setUseGroups] = useState(false);
  const [options, setOptions] = useState<Record<string, GroupOption[]> | null>(null);
  const [optionsFailed, setOptionsFailed] = useState(false);
  const [selections, setSelections] = useState<Record<string, Set<string>>>({});
  const [copyStatus, setCopyStatus] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch(new URL('/playlist-options.json', api), { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Group list unavailable');
        return response.json();
      })
      .then(setOptions)
      .catch(() => {
        if (!controller.signal.aborted) setOptionsFailed(true);
      });
    return () => controller.abort();
  }, []);

  const multicast = mode === 'udp';
  const key = multicast ? provider : 'http';
  const filename = multicast ? `${provider}.udp.m3u` : 'http.m3u';
  const groups = options?.[key] ?? [];
  const selected = selections[key] ?? new Set(groups.filter((group) => group.default).map(({ name }) => name));
  const url = new URL('/' + filename, api);
  let proxyError = '';
  if (multicast && useProxy) {
    try {
      url.searchParams.set('proxy', proxyBase(proxy));
    } catch {
      proxyError = 'Nhập địa chỉ udpxy hợp lệ.';
    }
  }

  let groupError = '';
  if (useGroups) {
    if (!options) groupError = optionsFailed ? 'Không tải được nhóm kênh.' : 'Đang tải nhóm kênh…';
    else if (!selected.size) groupError = 'Chọn ít nhất một nhóm kênh.';
    else if (groups.some((group) => selected.has(group.name) !== group.default)) {
      for (const { name } of groups) {
        if (selected.has(name)) url.searchParams.append('group', name);
      }
    }
  }
  const error = proxyError || groupError;
  const playlist = error ? '' : url.href;
  url.searchParams.set('download', '1');

  function changeGroup(name: string, checked: boolean) {
    const next = new Set(selected);
    if (checked) next.add(name);
    else next.delete(name);
    setSelections({ ...selections, [key]: next });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(playlist);
      setCopyStatus('Đã sao chép URL.');
    } catch {
      document.querySelector<HTMLInputElement>('#playlist')?.select();
      setCopyStatus('Nhấn Ctrl+C hoặc ⌘C để sao chép URL.');
    }
  }

  return (
    <main className="mx-auto max-w-[1120px] px-4 py-12 sm:px-8 lg:py-20">
      <header className="mb-8">
        <h1 className="mb-3 text-[clamp(2.6rem,6vw,4.75rem)] leading-none font-bold tracking-[-0.065em]">IPTV Playlist</h1>
        <p className="text-muted">Tạo liên kết M3U để dán vào ứng dụng IPTV.</p>
      </header>
      <div className="grid items-start gap-5 md:grid-cols-[1.15fr_1fr]">
        <form className="panel" onSubmit={(event) => event.preventDefault()} onChange={() => setCopyStatus('')}>
          <fieldset>
            <legend className="text-sm font-bold">Nguồn phát</legend>
            <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-[#eef2f8] p-1">
              {['http', 'udp'].map((name) => (
                <label key={name} className="cursor-pointer">
                  <input className="peer sr-only" type="radio" name="transport" value={name} checked={mode === name}
                    onChange={() => setMode(name)} />
                  <span className="block rounded-lg px-2 py-2.5 text-center font-bold text-muted
                    peer-checked:bg-white peer-checked:text-action peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-action">
                    {name.toUpperCase()}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {multicast && (
            <div className="mt-5 grid gap-4" id="udp-fields">
              <label className="field" htmlFor="provider">Nhà mạng
                <select className="control" id="provider" value={provider} onChange={(event) => setProvider(event.target.value as Exclude<Provider, 'http'>)}>
                  {Object.entries(providers).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </select>
              </label>
              <label className="checkbox">
                <input type="checkbox" id="proxy-enabled" checked={useProxy} onChange={(event) => setUseProxy(event.target.checked)} />
                Dùng udpxy
              </label>
              {useProxy && (
                <label className="field" id="proxy-field" htmlFor="proxy">Địa chỉ udpxy
                  <input className="control" type="text" id="proxy" value={proxy} onChange={(event) => setProxy(event.target.value)}
                    spellCheck={false} autoComplete="off" inputMode="url" aria-invalid={Boolean(proxyError)} />
                </label>
              )}
            </div>
          )}
          <div className="mt-5 border-t border-line pt-4">
            <label className="checkbox">
              <input type="checkbox" id="group-enabled" checked={useGroups} onChange={(event) => setUseGroups(event.target.checked)} />
              Chọn nhóm kênh
            </label>
            <p className="mt-1.5 ml-6 text-sm text-muted">Mặc định bỏ qua kênh quảng cáo.</p>
            {useGroups && options && <ChannelGroups groups={groups} selected={selected} onChange={changeGroup} />}
          </div>
        </form>
        <section className="panel md:sticky md:top-6" aria-labelledby="result-title">
          <h2 className="text-xl font-bold tracking-tight" id="result-title">URL playlist</h2>
          <p className="mt-1 text-sm text-muted">
            {multicast ? providers[provider] + (useProxy ? ' qua udpxy' : ' · multicast') : 'Kênh truyền hình qua HTTP'}
          </p>
          <label className="sr-only" htmlFor="playlist">URL playlist</label>
          <input className="control mt-4 bg-[#f5f8fd] font-mono text-sm" id="playlist" type="text"
            value={playlist} readOnly spellCheck={false} placeholder="URL sẽ xuất hiện ở đây" />
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="button button-primary" id="copy" type="button" disabled={Boolean(error)} onClick={copy}>
              Sao chép URL
            </button>
            {!error && <a className="button" id="download" href={url.href} download={filename}>Tải M3U</a>}
          </div>
          <p className="mt-2 text-sm text-muted empty:hidden" id="status" role="status">{error || copyStatus}</p>
        </section>
      </div>
      <Faq />
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
