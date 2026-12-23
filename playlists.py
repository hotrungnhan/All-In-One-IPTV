"""Refresh the IPTV catalog or serve filtered multicast and udpxy playlists."""
import argparse
import ipaddress
import json
import re
import unicodedata
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
CATALOG = ROOT / "channels.json"
UPSTREAM = "ntd249/ntdiptv"
SOURCES = {
    "fpt": "fptudp",
    "viettel": "viettelrtp",
    "vnpt": "mytvrtp",
}
FILENAMES = {f"{provider}.udp.m3u": provider for provider in SOURCES}
EXTINF = re.compile(r'#EXTINF:(-?\d+(?:\.\d+)?)(\s+(?:[\w-]+="[^"]*"\s*)+)?,(.*)')
ATTR = re.compile(r'([\w-]+)="([^"]*)"')
IPV4 = r"[0-9.]+"
MULTICAST = re.compile(rf"(udp|rtp)://(?:(?P<source>{IPV4})?@)?(?P<group>{IPV4}):(?P<port>[0-9]+)")
HOST = re.compile(r"[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?")
GROUP_TAGS = {
    "FPT Service": "service",
    "FPT Advertisement": "service",
    "MyTV Service": "service",
    "Viettel Service": "service",
    "Phát Thanh": "radio",
}


def read_catalog():
    return json.loads(CATALOG.read_text(encoding="utf-8"))


def download(url):
    with urlopen(url, timeout=30) as response:
        return response.read().decode("utf-8-sig")


def parse_source(playlist, provider, logo_overrides):
    lines = playlist.splitlines()
    if not lines or not lines[0].startswith("#EXTM3U"):
        raise ValueError(f"{provider}: missing #EXTM3U header")
    pending = None
    channels = []
    for line in map(str.strip, lines[1:]):
        if line.startswith("#EXTINF:"):
            entry = EXTINF.fullmatch(line)
            if pending or not entry:
                raise ValueError(f"{provider}: invalid entry {line!r}")
            duration, attributes, name = entry.groups()
            attributes = dict(ATTR.findall(attributes or ""))
            logo = attributes.get("tvg-logo", "")
            if logo:
                attributes["tvg-logo"] = logo_overrides.get(logo, logo)
                host = urlsplit(attributes["tvg-logo"]).hostname or ""
                if host == "imgur.com" or host.endswith(".imgur.com"):
                    print(f"{provider}: missing GitHub logo for {name} ({logo})")
                    attributes["tvg-logo"] = ""
            pending = (duration, attributes, name)
        elif line and not line.startswith("#"):
            stream = MULTICAST.fullmatch(line)
            if not (
                pending
                and stream
                and ipaddress.IPv4Address(stream["group"]).is_multicast
                and 1 <= int(stream["port"]) <= 65535
            ):
                raise ValueError(f"{provider}: invalid multicast stream {line!r}")
            if stream["source"]:
                ipaddress.IPv4Address(stream["source"])
            duration, attributes, name = pending
            tag = GROUP_TAGS.get(attributes.get("group-title"), "tv")
            if name.startswith("("):
                tag = "service"
            channels.append({
                "provider": provider,
                "stream": line,
                "name": name,
                "duration": duration,
                "attributes": attributes,
                "enabled": True,
                "tags": [tag],
            })
            pending = None
    if pending or not channels:
        raise ValueError(f"{provider}: incomplete or empty playlist")
    return lines[0], channels


def write_file(path, content):
    if path.exists() and path.read_text(encoding="utf-8") == content:
        return
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(content, encoding="utf-8", newline="\n")
    temporary.replace(path)


def refresh():
    catalog = read_catalog()
    existing = {(row["provider"], row["stream"]): row for row in catalog["channels"]}
    revision = json.loads(download(f"https://api.github.com/repos/{UPSTREAM}/commits/main"))["sha"]
    catalog["source_commit"] = revision
    catalog["headers"] = {}
    catalog["channels"] = []
    for provider, filename in SOURCES.items():
        source = download(f"https://raw.githubusercontent.com/{UPSTREAM}/{revision}/{filename}")
        source = source.replace('tvg-logo="tvg-logo="', 'tvg-logo="')
        header, channels = parse_source(source, provider, catalog["logo_overrides"])
        catalog["headers"][provider] = header
        for row in channels:
            previous = existing.get((provider, row["stream"]))
            if previous:
                row["enabled"], row["tags"] = previous["enabled"], previous["tags"]
        catalog["channels"].extend(channels)
        print(f"{provider}: {len(channels)} entries")
    for filename, provider in FILENAMES.items():
        write_file(ROOT / filename, render(catalog, provider, None, {}))
    write_file(CATALOG, json.dumps(catalog, ensure_ascii=False, indent=2) + "\n")


def normalize(value):
    return "".join(
        char for char in unicodedata.normalize("NFD", value.casefold().replace("đ", "d"))
        if not unicodedata.combining(char)
    )


def proxy_origin(value):
    if value.startswith("["):
        match = re.fullmatch(r"\[([a-fA-F0-9:.]+)\](?::([0-9]+))?", value)
        if not match:
            raise ValueError("Use [IPv6] or [IPv6]:port.")
        address, port = match.groups()
        host = f"[{ipaddress.IPv6Address(address)}]"
    else:
        host, separator, port = value.partition(":")
        if not HOST.fullmatch(host) or (separator and not re.fullmatch(r"[0-9]+", port)):
            raise ValueError("Use an IPv4 address or hostname with an optional :port.")
    port = int(port) if port else 4022
    if not 1 <= port <= 65535:
        raise ValueError("The udpxy port must be between 1 and 65535.")
    return f"http://{host}:{port}"


def render(catalog, provider, proxy, filters):
    groups = {normalize(group) for group in filters.get("group", [])}
    tags = set(filters.get("tag", []))
    query = normalize(filters.get("q", [""])[0]).strip()
    status = filters.get("status", ["enabled"])[0]
    if status not in {"enabled", "disabled", "all"}:
        raise ValueError("Use status=enabled, status=disabled or status=all.")
    lines = [catalog["headers"][provider]]
    for row in catalog["channels"]:
        if row["provider"] != provider or (status != "all" and row["enabled"] != (status == "enabled")):
            continue
        attributes = row["attributes"]
        group = attributes.get("group-title", "")
        if groups and normalize(group) not in groups:
            continue
        if tags and tags.isdisjoint(row["tags"]):
            continue
        if query and query not in normalize(f'{row["name"]} {attributes.get("tvg-id", "")} {group}'):
            continue
        metadata = "".join(f' {key}="{value}"' for key, value in attributes.items())
        stream = row["stream"]
        if proxy:
            protocol, endpoint = stream.split("://", 1)
            stream = f"{proxy}/{protocol}/{endpoint.removeprefix('@')}"
        lines.extend((f'#EXTINF:{row["duration"]}{metadata},{row["name"]}', stream))
    return "\n".join(lines) + "\n"


class PlaylistHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.respond(send_body=True)

    def do_HEAD(self):
        self.respond(send_body=False)

    def respond(self, send_body):
        filename = None
        try:
            url = urlsplit(self.path)
            path = unquote(url.path)
            if path == "/":
                body = (ROOT / "index.html").read_bytes()
                content_type = "text/html; charset=utf-8"
            elif path == "/channels.json":
                body = CATALOG.read_bytes()
                content_type = "application/json; charset=utf-8"
            else:
                parts = path.removeprefix("/").split("/")
                if len(parts) not in {1, 2} or parts[-1] not in FILENAMES:
                    self.send_error(404)
                    return
                proxy = proxy_origin(parts[0]) if len(parts) == 2 else None
                filename = parts[-1]
                filters = parse_qs(url.query, max_num_fields=32)
                body = render(read_catalog(), FILENAMES[filename], proxy, filters).encode("utf-8")
                content_type = "audio/x-mpegurl; charset=utf-8"
        except ValueError as error:
            self.send_error(400, str(error))
            return
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        if filename:
            self.send_header("Content-Disposition", f'inline; filename="{filename}"')
        self.end_headers()
        if send_body:
            self.wfile.write(body)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("refresh", help="Sync the latest upstream playlists and regenerate the catalog.")
    serve = commands.add_parser("serve", help="Serve the playlist form and M3U endpoints.")
    serve.add_argument("--bind", default="127.0.0.1")
    serve.add_argument("--port", type=int, default=8080)
    options = parser.parse_args()
    if options.command == "refresh":
        refresh()
        return
    with ThreadingHTTPServer((options.bind, options.port), PlaylistHandler) as server:
        print(f"Playlist server listening at http://{options.bind}:{server.server_port}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
