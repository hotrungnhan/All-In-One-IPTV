"""Refresh the IPTV catalog and publish filtered playlists to GitHub Pages."""
import argparse
import ipaddress
import json
import re
import unicodedata
from pathlib import Path
from shutil import copyfile
from urllib.parse import urlsplit
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
CATALOG = ROOT / "channels.json"
PROFILES = ROOT / "profiles.json"
UPSTREAM = "ntd249/ntdiptv"
HTTP_UPSTREAM = "khanh71/All-In-One-IPTV"
SOURCES = {
    "fpt": "fptudp",
    "viettel": "viettelrtp",
    "vnpt": "mytvrtp",
}
FILENAMES = {f"{provider}.udp.m3u": provider for provider in SOURCES} | {"http.m3u": "http"}
EXTINF = re.compile(r'#EXTINF:(-?\d+(?:\.\d+)?)(\s+(?:[\w-]+="[^"]*"\s*)+)?,(.*)')
ATTR = re.compile(r'([\w-]+)="([^"]*)"')
IPV4 = r"[0-9.]+"
MULTICAST = re.compile(rf"(udp|rtp)://(?:(?P<source>{IPV4})?@)?(?P<group>{IPV4}):(?P<port>[0-9]+)")
HOST = re.compile(r"[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?")
PROFILE_PATH = re.compile(r"[A-Za-z0-9][A-Za-z0-9._:-]{0,79}")
GROUP_TAGS = {
    "FPT Advertisement": "ads",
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
                    if provider != "http":
                        print(f"{provider}: missing GitHub logo for {name} ({logo})")
                    attributes["tvg-logo"] = ""
            pending = (duration, attributes, name)
        elif line and not line.startswith("#"):
            if not pending:
                raise ValueError(f"{provider}: stream without #EXTINF {line!r}")
            if provider == "http":
                url = urlsplit(line)
                if url.scheme not in {"http", "https"} or not url.hostname:
                    raise ValueError(f"{provider}: invalid HTTP stream {line!r}")
            else:
                stream = MULTICAST.fullmatch(line)
                if not (stream and ipaddress.IPv4Address(stream["group"]).is_multicast
                        and 1 <= int(stream["port"]) <= 65535):
                    raise ValueError(f"{provider}: invalid multicast stream {line!r}")
                if stream["source"]:
                    ipaddress.IPv4Address(stream["source"])
            duration, attributes, name = pending
            tag = GROUP_TAGS.get(attributes.get("group-title"), "tv")
            if name.startswith("("):
                tag = "service"
            if name.casefold() == "mytv promo":
                tag = "ads"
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
                source_ads = "ads" in row["tags"]
                row["enabled"], row["tags"] = previous["enabled"], previous["tags"]
                if source_ads and "ads" not in row["tags"]:
                    row["tags"] = [*row["tags"], "ads"]
        catalog["channels"].extend(channels)
        print(f"{provider}: {len(channels)} entries")
    http_revision = json.loads(download(f"https://api.github.com/repos/{HTTP_UPSTREAM}/commits/main"))["sha"]
    http_source = download(f"https://raw.githubusercontent.com/{HTTP_UPSTREAM}/{http_revision}/http-iptv.m3u")
    header, channels = parse_source(http_source, "http", catalog["logo_overrides"])
    catalog["http_source_commit"] = http_revision
    catalog["headers"]["http"] = header
    logos = {
        row["attributes"]["tvg-id"]: row["attributes"]["tvg-logo"]
        for row in catalog["channels"]
        if row["attributes"].get("tvg-id") and row["attributes"].get("tvg-logo")
    }
    for row in channels:
        previous = existing.get(("http", row["stream"]))
        if previous:
            row["enabled"], row["tags"] = previous["enabled"], previous["tags"]
        attributes = row["attributes"]
        channel_id = attributes.get("tvg-id", "")
        logo = logos.get(channel_id) or logos.get(channel_id.removesuffix("hd"))
        if logo:
            attributes["tvg-logo"] = logo
    catalog["channels"].extend(channels)
    print(f"http: {len(channels)} entries")
    write_playlists(catalog, ROOT)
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
        ads = "ads" in row["tags"]
        filter_group = "Quảng cáo" if ads else group or "Chưa phân nhóm"
        if (groups and normalize(filter_group) not in groups) or (ads and not groups):
            continue
        if tags and tags.isdisjoint(row["tags"]):
            continue
        if query and query not in normalize(f'{row["name"]} {attributes.get("tvg-id", "")} {group}'):
            continue
        metadata = "".join(f' {key}="{value}"' for key, value in attributes.items())
        stream = row["stream"]
        if proxy and provider != "http":
            protocol, endpoint = stream.split("://", 1)
            stream = f"{proxy}/{protocol}/{endpoint.removeprefix('@')}"
        lines.extend((f'#EXTINF:{row["duration"]}{metadata},{row["name"]}', stream))
    return "\n".join(lines) + "\n"


def write_playlists(catalog, directory, proxy=None, filters=None):
    directory.mkdir(parents=True, exist_ok=True)
    for filename, provider in FILENAMES.items():
        write_file(directory / filename, render(catalog, provider, proxy, filters or {}))


def read_profiles():
    return json.loads(PROFILES.read_text(encoding="utf-8"))


def profile_path(name):
    if not PROFILE_PATH.fullmatch(name) or name in {"index.html", "profiles.json", "channels.json", *FILENAMES}:
        raise ValueError(f"Invalid profile name: {name!r}")
    return name


def save_profile(options):
    name = profile_path(options.name)
    address = options.proxy.strip()
    if address:
        proxy_origin(address)
    profile = {"proxy": address}
    if options.group:
        profile["group"] = options.group
    if options.tag:
        profile["tag"] = options.tag
    if options.q:
        profile["q"] = options.q
    if options.status != "enabled":
        profile["status"] = options.status
    profiles = read_profiles()
    profiles[name] = profile
    write_file(PROFILES, json.dumps(profiles, ensure_ascii=False, indent=2) + "\n")


def publish(output):
    catalog = read_catalog()
    profiles = read_profiles()
    write_playlists(catalog, output)
    for name, profile in profiles.items():
        address = profile.get("proxy")
        proxy = proxy_origin(address) if address else None
        filters = {key: profile[key] for key in ("group", "tag") if key in profile}
        filters.update({key: [profile[key]] for key in ("q", "status") if key in profile})
        write_playlists(catalog, output / profile_path(name), proxy, filters)
    for artifact in ("profiles.json", "channels.json"):
        copyfile(ROOT / artifact, output / artifact)
    for artifact in (ROOT / "public").iterdir():
        copyfile(artifact, output / artifact.name)
    write_playlists(catalog, ROOT)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("refresh", help="Sync the latest upstream playlists and regenerate the catalog.")
    pages = commands.add_parser("publish", help="Build the GitHub Pages artifact.")
    pages.add_argument("output", type=Path)
    profile = commands.add_parser("profile", help="Save a playlist profile for the next publication.")
    profile.add_argument("name")
    profile.add_argument("--proxy", default="")
    profile.add_argument("--group", action="append")
    profile.add_argument("--tag", action="append")
    profile.add_argument("--q")
    profile.add_argument("--status", choices=["enabled", "disabled", "all"], default="enabled")
    options = parser.parse_args()
    if options.command == "refresh":
        refresh()
    elif options.command == "profile":
        save_profile(options)
    else:
        publish(options.output)


if __name__ == "__main__":
    main()
