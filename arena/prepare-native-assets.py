#!/usr/bin/env python3
"""Prepare licensed native VFX/audio (requires curl and ffmpeg; no generation APIs)."""
from pathlib import Path
import shutil, subprocess, sys, tempfile, zipfile

root=Path(__file__).resolve().parent
assets=root/'native/assets'
assets.mkdir(parents=True,exist_ok=True)
if not shutil.which('ffmpeg'): raise SystemExit('Install ffmpeg before preparing native audio.')

def download(url,destination):
    subprocess.run(['curl','-fL','--retry','2',url,'-o',str(destination)],check=True)

with tempfile.TemporaryDirectory(prefix='arena-assets-') as directory:
    cache=Path(directory)
    mirror='https://raw.githubusercontent.com/nealholt/space-shooter-3d/main/Assets/Textures/kenney_particle-pack/'
    for name in ['flame_01','fire_01','smoke_07','spark_01','circle_05','star_04','trace_01']:
        download(mirror+name+'.png',assets/(name+'.png'))
    base='https://opengameart.org/sites/default/files/'
    archives={
        'rpg':('RPGsounds_Kenney.zip',{'OGG/bookFlip1.ogg':'card','OGG/knifeSlice.ogg':'slash'}),
        'water':('water-splash-slime-sfx.zip',{'splash_05.ogg':'water'}),
        'misc':('sfx_100_v2.zip',{'sfx100v2_stones_01.ogg':'earth','sfx100v2_glass_02.ogg':'ice','sfx100v2_air_01.ogg':'wind','sfx100v2_hit_01.ogg':'impact'}),
    }
    for key,(url,files) in archives.items():
        archive=cache/(key+'.zip');download(base+url,archive)
        with zipfile.ZipFile(archive) as z:
            for source,name in files.items(): (assets/(name+'.ogg')).write_bytes(z.read(source))
    download(base+'magical_1_0.ogg',assets/'magic.ogg')
    download(base+'magical_2.ogg',assets/'electric.ogg')
    music=cache/'music.zip'
    download(base+'5%20Action%20Chiptunes%20By%20Juhani%20Junkala.zip',music)
    with zipfile.ZipFile(music) as z:
        for title,name in [('Title Screen','lobby'),('Level 2','lobby-2'),('Level 3','lobby-3'),('Level 1','battle'),('Ending','victory')]:
            source=cache/(name+'.wav');source.write_bytes(z.read('Juhani Junkala [Retro Game Music Pack] '+title+'.wav'))
            subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(source),'-c:a','libvorbis','-q:a','5',str(assets/(name+'.ogg'))],check=True)
    fire=cache/'fire.wav';download(base+'fire.wav',fire)
    subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(fire),'-t','1.7','-af','afade=t=in:d=0.06,afade=t=out:st=1.15:d=0.55','-c:a','libvorbis','-q:a','5',str(assets/'fire.ogg')],check=True)
card_back=root.parent/'mobile/assets/card-back.jpg'
if card_back.exists(): shutil.copy2(card_back,assets/'card-back.jpg')
else: download('https://tcg.pokemon.com/assets/img/global/tcg-card-back-2x.jpg',assets/'card-back.jpg')
subprocess.run([sys.executable,str(root/'prepare-pokemon-cries.py')],check=True)
subprocess.run([sys.executable,str(root/'prepare-hit-reactions.py')],check=True)
print('Native assets prepared. See arena/native/CREDITS.md for their licences and sources.')
