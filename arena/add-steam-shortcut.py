#!/usr/bin/env python3
"""Add one non-Steam shortcut with a reversible backup; preserve all other entries."""
from pathlib import Path
import os, struct, subprocess, sys, time, zlib

def decode(data):
    offset=0
    def string():
        nonlocal offset
        end=data.index(b'\0',offset);s=data[offset:end].decode('utf-8');offset=end+1;return s
    def obj():
        nonlocal offset
        result=[]
        while offset<len(data):
            kind=data[offset];offset+=1
            if kind==8:return result
            name=string()
            if kind==0:value=obj()
            elif kind==1:value=string()
            elif kind in (2,3,7):
                size=8 if kind==7 else 4;value=data[offset:offset+size];offset+=size
            else:raise ValueError(f'Unsupported VDF field type {kind}; file was not changed.')
            result.append((kind,name,value))
        return result
    result=obj()
    if offset!=len(data):raise ValueError('Unexpected trailing VDF data.')
    return result

def encode(items):
    out=bytearray()
    for kind,name,value in items:
        out+=bytes([kind])+name.encode()+b'\0'
        out+=encode(value) if kind==0 else value.encode()+b'\0' if kind==1 else value
    return bytes(out)+b'\x08'

def install(path,exe,startdir,icon):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    original=path.read_bytes() if path.exists() else b'\x00shortcuts\x00\x08\x08'
    items=decode(original)
    if encode(items)!=original:raise ValueError('VDF round-trip failed; file was not changed.')
    roots=[v for t,k,v in items if t==0 and k=='shortcuts']
    if len(roots)!=1:raise ValueError('Unexpected shortcuts structure.')
    shortcuts=roots[0]
    def field(entry,key):return next((v for t,k,v in entry[2] if k==key),None)
    existing=[entry for entry in shortcuts if field(entry,'appname')=='Pokémon Arena']
    if existing:print('Pokémon Arena shortcut already exists; preserved.');return
    index=str(max([-1]+[int(k) for t,k,v in shortcuts if k.isdigit()])+1)
    name='Pokémon Arena';quoted='"'+exe+'"';appid=zlib.crc32((quoted+name).encode())|0x80000000
    def s(k,v):return (1,k,v)
    def n(k,v):return (2,k,struct.pack('<I',v))
    shortcuts.append((0,index,[n('appid',appid),s('appname',name),s('exe',quoted),s('StartDir','"'+startdir+'"'),s('icon',icon),s('ShortcutPath',''),s('LaunchOptions',''),n('IsHidden',0),n('AllowDesktopConfig',1),n('AllowOverlay',1),n('OpenVR',0),n('Devkit',0),s('DevkitGameID',''),n('DevkitOverrideAppID',0),n('LastPlayTime',0),s('FlatpakAppID',''),(0,'tags',[s('0','Local Multiplayer')])]))
    if sys.platform.startswith('linux') and subprocess.run(['pgrep','-u',str(os.getuid()),'-x','steam'],stdout=subprocess.DEVNULL).returncode==0:
        raise RuntimeError('Steam is still running; the game list was not changed.')
    if path.exists() and path.read_bytes()!=original:raise RuntimeError('Steam changed its game list; try again after closing it.')
    backup=path.with_name(path.name+'.arena-backup-'+time.strftime('%Y%m%d-%H%M%S'));backup.write_bytes(original)
    tmp=path.with_name(path.name+'.arena-tmp');tmp.write_bytes(encode(items));os.replace(tmp,path)
    assert any(field(e,'appname')==name for t,k,v in decode(path.read_bytes()) if k=='shortcuts' for e in v)
    print(f'Added Pokémon Arena to Steam. App ID: {appid}. Backup: {backup}')
if __name__=='__main__':install(*sys.argv[1:])
