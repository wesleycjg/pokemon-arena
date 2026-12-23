export class TVSession {
  constructor(socket,storage,onState,onConnection,onError){
    this.socket=socket;this.storage=storage;this.onState=onState;this.onConnection=onConnection;this.onError=onError;
    try{this.session=JSON.parse(storage.getItem('arena-session-host'));}catch{this.session=null;}
    socket.on('state',onState);
    socket.on('connect',()=>void this.connected());
    socket.on('disconnect',()=>{clearTimeout(this.retry);onConnection(false);});
    socket.on('connect_error',()=>onConnection(false));
  }
  rpc(event,payload={}){return new Promise((resolve,reject)=>this.socket.timeout(8000).emit(event,payload,(err,r)=>err?reject(Error('Connection interrupted')):!r?.ok?reject(Error(r?.error||'Unable to open arena')):resolve(r)));}
  async connected(){
    if(this.joining)return;this.joining=true;clearTimeout(this.retry);this.onConnection(true);
    try{
      if(this.session){try{await this.rpc('resume',this.session);return;}catch(e){if(!/expired|not found/i.test(e.message))throw e;this.session=null;this.storage.removeItem('arena-session-host');}}
      const result=await this.rpc('host');this.session={code:result.code,token:result.token};
      try{this.storage.setItem('arena-session-host',JSON.stringify(this.session));}catch{this.onError('Keep this window open to retain the room.');}
    }catch(e){this.onConnection(false);this.onError(e.message);if(this.socket.connected)this.retry=setTimeout(()=>this.connected(),4000);}finally{this.joining=false;}
  }
}
