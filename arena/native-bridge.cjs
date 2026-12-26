// Loopback-only adapter: Godot receives the same public host projection as the TV.
const {createServer}=require('node:http');
const {WebSocketServer,WebSocket}=require('ws');
const {io}=require('socket.io-client');
const {mkdir,readFile,writeFile,rename}=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {homedir}=require('node:os');
const QRCode=require('qrcode');
const {attackProfile}=require('./attack-profiles.cjs');
async function createNativeBridge({server=process.env.ARENA_SERVER||'http://127.0.0.1:3000',displayToken='',port=3001,sessionFile=path.join(homedir(),'.config/pokemon-arena/native-room.json')}={}){
 const {PublicBattleFeed}=await import(pathToFileURL(path.join(__dirname,'tv/events.mjs')));
 const feed=new PublicBattleFeed();let saved=null,latest=null,joined=false,joining=false,generation=0,info={addresses:[]},qrCode='',qr='',retry;
 try{saved=JSON.parse(await readFile(sessionFile,'utf8'));}catch{}
 if(saved&&saved.server!==server&&!(saved.server===undefined&&server==='http://127.0.0.1:3000'))saved=null;
 const http=createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify({app:'pokemon-arena-native',version:1,connected:joined}));});
 const wss=new WebSocketServer({server:http,maxPayload:1024,verifyClient:({origin})=>!origin});
 const socket=io(server,{autoConnect:false,transports:['websocket'],reconnection:true});
 const send=(ws,value)=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(value));};
 const broadcast=value=>{for(const ws of wss.clients)send(ws,value);};
 const rpc=(event,payload={})=>new Promise((ok,no)=>socket.timeout(5000).emit(event,payload,(e,r)=>e?no(e):r?.ok?ok(r):no(Error(r?.error||'Connection interrupted'))));
 async function connect(){
  if(joining||!socket.connected||!wss.clients.size)return;joining=true;const epoch=generation;
  try{
   info=await fetch(`${server}/api/info`,{signal:AbortSignal.timeout(4000)}).then(r=>r.json());
   if(saved){try{await rpc('resume',saved);}catch(e){if(!/expired|not found/i.test(e.message))throw e;saved=null;}}
   if(!saved){const result=await rpc('host',displayToken?{displayToken}:{});saved={code:result.code,token:result.token,server};await mkdir(path.dirname(sessionFile),{recursive:true});await writeFile(`${sessionFile}.tmp`,JSON.stringify(saved),{mode:0o600});await rename(`${sessionFile}.tmp`,sessionFile);}
   if(epoch!==generation)return;joined=true;broadcast({type:'connection',connected:true});
  }catch(e){broadcast({type:'connection',connected:false,message:'Connecting to your local arena…'});clearTimeout(retry);retry=setTimeout(connect,2000);}finally{joining=false;if(epoch!==generation&&socket.connected&&wss.clients.size){clearTimeout(retry);retry=setTimeout(connect,100);}}
 }
 socket.on('connect',connect);
 socket.on('disconnect',()=>{generation++;joined=false;feed.reset();broadcast({type:'connection',connected:false});});
 socket.on('state',state=>{
  if(state.role!=='host')return;
  const result=feed.observe(state.game,state.code);
  const cues=result.cues.map(c=>c.kind==='attack'?{...c,profile:attackProfile(c.title)}:c);
  latest={type:'state',room:state,info,reset:result.reset,cues,qr};broadcast(latest);
  if(qrCode!==state.code){qrCode=state.code;const code=state.code;const join=new URL('pokemonarena://join');join.searchParams.set('server',info.addresses[0]||server);join.searchParams.set('room',code);
   QRCode.toDataURL(join.href,{width:300,margin:2,color:{dark:'#102439',light:'#f5f3e8'}}).then(image=>{if(qrCode!==code)return;qr=image.split(',')[1];if(latest){latest.qr=qr;broadcast({type:'qr',png:qr});}}).catch(()=>{});
  }
 });
 wss.on('connection',ws=>{
  // No command forwarding. Native displays cannot submit player moves.
  ws.on('message',()=>{});send(ws,{type:'connection',connected:joined});
  if(latest)send(ws,{...latest,reset:true,cues:[]});
  if(!socket.connected)socket.connect();else if(!joined)void connect();
  ws.on('close',()=>{if(wss.clients.size===0){clearTimeout(retry);socket.disconnect();latest=null;qrCode='';qr='';feed.reset();}});
 });
 return {start:()=>new Promise((ok,no)=>{http.once('error',no);http.listen(port,'127.0.0.1',()=>ok(http.address()));}),close:async()=>{clearTimeout(retry);socket.disconnect();for(const ws of wss.clients)ws.terminate();await new Promise(ok=>wss.close(ok));await new Promise(ok=>http.close(ok));}};
}
if(require.main===module){(async()=>{
 const displayToken=process.env.ARENA_DISPLAY_TOKEN_FILE?(await readFile(process.env.ARENA_DISPLAY_TOKEN_FILE,'utf8')).trim():'';
 if(process.env.ARENA_DISPLAY_TOKEN_FILE&&!/^[a-f0-9]{64}$/.test(displayToken))throw Error('Invalid display credential file.');
 const bridge=await createNativeBridge({displayToken});await bridge.start();console.log('Native stadium connection ready on loopback port 3001.');for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>bridge.close().then(()=>process.exit(0)));
})().catch(e=>{console.error(e.message);process.exit(1);});}
module.exports={createNativeBridge};
