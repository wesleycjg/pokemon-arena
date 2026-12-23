#!/usr/bin/env python3
"""Prepare the anime voice pack for the personal offline stadium installation."""
import argparse
import concurrent.futures
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
from urllib.parse import urlparse
import zipfile

SOURCE = 'https://www.mediafire.com/file/bwtoaxbvt2fnage/RealCries.zip/file'
SHA256 = '6e89d13a35bba0b09e15d8e52b7402fd65db814f13e7cc880b821931bd30999b'
root = Path(__file__).resolve().parent
species = json.loads((root / 'kanto.json').read_text())
destination = root / 'native/assets/cries'
destination.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--archive', type=Path, help='Previously downloaded RealCries.zip')
args = parser.parse_args()
if not shutil.which('ffmpeg'):
    raise SystemExit('Install ffmpeg before preparing the anime voices.')


class DownloadLink(HTMLParser):
    url = ''

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == 'a' and attributes.get('id') == 'downloadButton':
            self.url = attributes.get('href', '')


def download(url, target):
    subprocess.run(['curl', '-fsSL', '--retry', '2', '--max-time', '120',
                    url, '-o', str(target)], check=True)


with tempfile.TemporaryDirectory(prefix='arena-voices-') as directory:
    cache = Path(directory)
    archive = args.archive
    if not archive:
        page = cache / 'download.html'
        download(SOURCE, page)
        link = DownloadLink()
        link.feed(page.read_text())
        host = urlparse(link.url)
        if host.scheme != 'https' or not (host.hostname or '').endswith('.mediafire.com'):
            raise SystemExit('Voice pack download link is unavailable. Supply --archive RealCries.zip.')
        archive = cache / 'RealCries.zip'
        download(link.url, archive)
    if hashlib.sha256(archive.read_bytes()).hexdigest() != SHA256:
        raise SystemExit('Voice pack changed: verify the new archive before updating its checksum.')
    # Read exact numbered audio entries only; never extract or execute the archive.
    with zipfile.ZipFile(archive) as pack:
        for pokemon in species:
            (cache / f"{pokemon['id']}.wav").write_bytes(pack.read(f"cries/{pokemon['id']}.wav"))

    def convert(pokemon):
        target = destination / f"{pokemon['id']}.ogg"
        temporary = cache / target.name
        subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y',
                        '-i', str(cache / f"{pokemon['id']}.wav"), '-vn',
                        '-af', 'loudnorm=I=-18:TP=-2:LRA=7', '-ar', '48000',
                        '-c:a', 'libvorbis', '-q:a', '5', str(temporary)], check=True)
        shutil.copyfile(temporary, target)
        return pokemon['name'], pokemon['id']

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        mapping = dict(pool.map(convert, species))
    temporary = destination / 'index.download'
    temporary.write_text(json.dumps(mapping, indent=2) + '\n')
    temporary.replace(destination / 'index.json')
print(f'Prepared {len(mapping)} anime voices from Galladito/RojoY’s RealCries pack. See native/CREDITS.md.')
