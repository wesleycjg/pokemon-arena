const {execFile}=require('node:child_process');
const {readFile}=require('node:fs');
function importCompletions(collections,rows){
 if(!Array.isArray(rows)||rows.length>50000)throw Error('Invalid PiP completion export.');
 let credited=0;
 for(const row of rows){if(collections.reward(row))credited++;}
 return credited;
}
function startPipRewards(collections,{command=process.env.ARENA_PIP_EXPORT,file=process.env.ARENA_PIP_FEED,interval=60000,run=execFile}={}){
 if(!command&&!file)return {stop(){},sync:()=>Promise.resolve(0)};
 let pending=false,stopped=false;
 const sync=()=>new Promise(resolve=>{if(pending||stopped)return resolve(0);pending=true;
  const receive=(error,out)=>{let count=0;try{if(error)throw error;if(out.length>8*1024*1024)throw Error('PiP export too large.');count=importCompletions(collections,JSON.parse(out));collections.db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').run('pip_last_sync',new Date().toISOString());}catch{console.warn('PiP rewards sync unavailable; will retry.');}finally{pending=false;resolve(count);}};
  if(file)readFile(file,'utf8',receive);
  else run(command,[],{timeout:20000,maxBuffer:8*1024*1024},receive);
 });
 const timer=setInterval(()=>void sync(),interval);timer.unref();void sync();
 return {sync,stop(){stopped=true;clearInterval(timer);}};
}
module.exports={startPipRewards,importCompletions};
