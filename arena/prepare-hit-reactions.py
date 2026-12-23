#!/usr/bin/env python3
"""Edit licensed creature recordings into short nonverbal hit reactions."""
from pathlib import Path
import os, shutil, subprocess, tempfile, zipfile

root = Path(__file__).resolve().parent
output = root / 'native/assets/reactions'
ffmpeg = os.environ.get('FFMPEG_BIN') or shutil.which('ffmpeg')
if not ffmpeg:
    raise SystemExit('Install ffmpeg or set FFMPEG_BIN.')
output.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory(prefix='arena-reactions-') as directory:
    cache = Path(directory)
    for filename in ['monster_sfx_pack.zip', 'qubodupSqueakyRat.7z']:
        subprocess.run(['curl', '-fLsS', '--max-time', '60', 'https://opengameart.org/sites/default/files/' + filename, '-o', str(cache / filename)], check=True)
    with zipfile.ZipFile(cache / 'monster_sfx_pack.zip') as archive:
        for number in [2, 3, 4, 5, 7]:
            (cache / f'monster-{number}.wav').write_bytes(archive.read(f'monster_sfx_pack/monster-{number}.wav'))
    # Extract one known recording, never paths or executable content from the archive.
    rat = subprocess.run(['bsdtar', '-xOf', str(cache / 'qubodupSqueakyRat.7z'), 'qubodupSqueakyRat/qubodupSqueakyRatPain.flac'], check=True, capture_output=True).stdout
    (cache / 'rat-pain.flac').write_bytes(rat)
    edits = [
        ('rat-pain.flac', 'small-1', 1.0, .55), ('monster-3.wav', 'small-2', 1.45, .55),
        ('monster-2.wav', 'medium-1', 1.1, .65), ('monster-4.wav', 'medium-2', 1.1, .65),
        ('monster-5.wav', 'large-1', .85, .8), ('monster-7.wav', 'large-2', .85, .8),
    ]
    for source, name, pitch, duration in edits:
        # Resampling edits an existing voice; no generated/synthesized voice is used.
        filters = (f'aresample=44100,asetrate={round(44100*pitch)},aresample=44100,'
                   'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.015,'
                   f'atrim=duration={duration},asetpts=PTS-STARTPTS,'
                   f'afade=t=in:d=0.008,afade=t=out:st={duration-.1}:d=0.1,'
                   'loudnorm=I=-19:TP=-3:LRA=7')
        subprocess.run([ffmpeg, '-nostdin', '-v', 'error', '-y', '-i', str(cache/source), '-af', filters,
                        '-ac', '1', '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '5', str(output/(name+'.ogg'))], check=True)
print('Prepared six nonverbal hit reactions; see native/CREDITS.md.')
