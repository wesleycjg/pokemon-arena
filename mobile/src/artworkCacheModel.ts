export type ArtworkDisk = {
  directory:string;
  key:(uri:string)=>Promise<string>;
  info:(path:string)=>Promise<{exists:boolean;size?:number;isDirectory?:boolean}>;
  mkdir:(path:string)=>Promise<void>;
  remove:(path:string)=>Promise<void>;
  move:(from:string,to:string)=>Promise<void>;
  header:(path:string)=>Promise<string>;
  download:(uri:string,path:string)=>Promise<{status:number;mimeType?:string|null}>;
};

// Downloads are written to a temporary file and become readable only after
// validation. Completed files survive app restarts and OTA updates.
export function createArtworkCache(disk:ArtworkDisk,concurrency=3){
  const saved=new Map<string,string>();
  type Job={uri:string;foreground:boolean;promise:Promise<string>};
  type Work={job:Job;path:string;resolve:(value:string)=>void;reject:(error:unknown)=>void};
  const pending=new Map<string,Job>(),queue:Work[]=[];
  let active=0,ready:Promise<void>|undefined;
  const pathFor=async(uri:string)=>`${disk.directory}${await disk.key(uri)}.${/\.jpe?g$/i.test(new URL(uri).pathname)?'jpg':'png'}`;
  const ensureDirectory=()=>ready||(ready=disk.mkdir(disk.directory).catch(error=>{ready=undefined;throw error;}));
  async function download(uri:string,path:string){
    const temporary=`${path}.part`;
    await ensureDirectory();
    try{
      await disk.remove(temporary);
      const response=await disk.download(uri,temporary),info=await disk.info(temporary);
      if(response.status!==200||!info.exists||info.isDirectory||!info.size||info.size<24||info.size>8*1024*1024)throw Error('Artwork download was incomplete.');
      const signature=await disk.header(temporary);
      if(!signature.startsWith('iVBORw0KGgo')&&!signature.startsWith('/9j/'))throw Error('Artwork download was not an image.');
      await disk.move(temporary,path);
      return path;
    }finally{await disk.remove(temporary).catch(()=>{});}
  }
  function pump(){
    while(active<concurrency&&queue.length){
      const priority=queue.findIndex(work=>work.job.foreground),work=queue.splice(priority<0?0:priority,1)[0];
      active++;
      void download(work.job.uri,work.path).then(work.resolve,work.reject).finally(()=>{active--;pump();});
    }
  }
  function get(uri:string,foreground=true):Promise<string>{
    const hit=saved.get(uri);if(hit)return Promise.resolve(hit);
    const existing=pending.get(uri);if(existing){existing.foreground||=foreground;return existing.promise;}
    const job={} as Job;job.uri=uri;job.foreground=foreground;
    job.promise=Promise.resolve().then(async()=>{
      const path=await pathFor(uri),info=await disk.info(path);
      // Disk hits never wait behind network downloads, especially while offline.
      if(info.exists&&!info.isDirectory&&(info.size||0)>=24)return path;
      return new Promise<string>((resolve,reject)=>{queue.push({job,path,resolve,reject});pump();});
    }).then(path=>{saved.set(uri,path);return path;}).finally(()=>{pending.delete(uri);});
    pending.set(uri,job);return job.promise;
  }
  async function invalidate(uri:string){saved.delete(uri);await disk.remove(await pathFor(uri));}
  async function warm(uris:string[],progress:(saved:number,total:number)=>void,signal:AbortSignal){
    const unique=[...new Set(uris)];let count=0;progress(0,unique.length);
    for(const uri of unique){if(signal.aborted)return;await get(uri,false);if(signal.aborted)return;progress(++count,unique.length);}
  }
  return {get,invalidate,warm,peek:(uri:string)=>saved.get(uri)};
}

export const cardArtworkUri=(server:string,card:{fullName:string;artworkFormat?:string;artworkBase?:string})=>`${server}/art/${encodeURIComponent(card.artworkBase||card.fullName)}.${card.artworkFormat||'jpg'}`;
export const pokemonArtworkUri=(server:string,name:string)=>`${server}/art/${encodeURIComponent(name)}.png`;
