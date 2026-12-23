export type JournalDisk={read:(path:string)=>Promise<string|null>;write:(path:string,text:string)=>Promise<void>;replace:(from:string,to:string)=>Promise<void>;prepare:()=>Promise<void>};
export type Journal<T>={load:()=>Promise<T|null>;save:(value:T)=>Promise<void>};

// Alternate complete snapshots. If a write is interrupted, the other slot still
// contains the last acknowledged save, including its unsent deck edits.
export function createJournal<T>(disk:JournalDisk,prefix:string,accept:(value:unknown)=>value is T):Journal<T>{
 let revision=0,loaded:Promise<T|null>|undefined,tail=Promise.resolve();
 function load(){return loaded||(loaded=(async()=>{
  const records=await Promise.all([0,1].map(async slot=>{
   const raw=await disk.read(`${prefix}.${slot}.json`);if(raw===null)return {present:false};
   try{const row=JSON.parse(raw);if(row.schema===1&&Number.isSafeInteger(row.revision)&&row.revision>0&&accept(row.value))return {present:true,row};}catch{}
   return {present:true};
  }));
  const valid=records.flatMap(r=>r.row?[r.row]:[]).sort((a,b)=>b.revision-a.revision);
  if(!valid.length){if(records.some(r=>r.present))throw Error('The saved collection could not be read. Your files have been kept.');return null;}
  revision=valid[0].revision;return valid[0].value as T;
 })());}
 function save(value:T){
  const snapshot=JSON.stringify(value);
  const next=tail.then(async()=>{await load();await disk.prepare();const n=revision+1,temp=`${prefix}.pending`;
   await disk.write(temp,`{"schema":1,"revision":${n},"value":${snapshot}}`);
   await disk.replace(temp,`${prefix}.${n%2}.json`);revision=n;loaded=Promise.resolve(JSON.parse(snapshot) as T);
  });tail=next.catch(()=>{});return next;
 }
 return {load,save};
}
