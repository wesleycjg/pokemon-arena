// Measure delivered frames, including GPU pressure, instead of assuming that a
// smaller canvas is enough. Only the 3D canvas changes; the HTML HUD stays sharp.
export class AdaptiveResolution{
 constructor({maxWidth,minWidth=maxWidth}){this.max=maxWidth;this.min=minWidth;this.width=maxWidth;this.reset();}
 reset(){this.previous=null;this.window=0;this.frames=0;this.fast=0;this.fps=0;}
 sample(time){
  if(this.previous===null){this.previous=time;return false;}
  const dt=time-this.previous;this.previous=time;
  // Ignore tab resumes and one-off asset/shader stalls, not sustained low FPS.
  if(dt<=0||dt>250){this.window=0;this.frames=0;this.fast=0;return false;}
  this.window+=dt;this.frames++;if(this.window<2200)return false;
  const average=this.window/this.frames;this.fps=Math.round(1000/average);this.window=0;this.frames=0;const before=this.width;
  if(average>40){this.width=Math.max(this.min,Math.floor(this.width*.85/2)*2);this.fast=0;}
  else if(average<35){if(++this.fast>=5){this.width=Math.min(this.max,Math.ceil(this.width*1.1/2)*2);this.fast=0;}}
  else this.fast=0;
  return this.width!==before;
 }
}

export class FramePacer{
 constructor(fps){this.interval=1000/fps;this.next=null;}
 reset(){this.next=null;}
 ready(time){
  if(this.next===null)this.next=time;
  if(time+1<this.next)return false;
  // Retain the remainder on 50/60 Hz TVs, but never try to catch up by drawing
  // a burst of frames after the browser has stalled.
  this.next+=(Math.max(0,Math.floor((time-this.next+1)/this.interval))+1)*this.interval;
  return true;
 }
}

export const cueElapsed=(now,started)=>Math.max(0,(now-started)/1000);
