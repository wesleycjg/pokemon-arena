import {useEffect,useRef} from 'react';

// Retry a receipt, never a game move. A lost acknowledgement or reconnect must
// not strand the match; the server accepts duplicates without advancing play.
export function usePresentationAck(receipt:string|null|undefined,connected:boolean,animating:boolean,
  acknowledge:(payload:Record<string,unknown>)=>Promise<boolean>) {
  const send=useRef(acknowledge);
  useEffect(()=>{send.current=acknowledge;},[acknowledge]);
  useEffect(()=>{
    if(!receipt||!connected||animating)return;
    let stopped=false,timer:ReturnType<typeof setTimeout>;
    const attempt=async()=>{
      const accepted=await send.current({type:'presentationComplete',receipt});
      if(!accepted&&!stopped)timer=setTimeout(attempt,600);
    };
    // Let post-commit battle cues populate their queues before acknowledging.
    timer=setTimeout(attempt,80);
    return()=>{stopped=true;clearTimeout(timer);};
  },[receipt,connected,animating]);
}
