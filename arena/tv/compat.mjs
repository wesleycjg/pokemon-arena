// Silk may lag the current desktop JavaScript runtime. Keep recent conveniences
// out of the minimum browser requirements; rendering still detects WebGL 2.
if(!Array.prototype.at)Object.defineProperty(Array.prototype,'at',{value:function(index){const n=Math.trunc(index)||0;return this[n<0?this.length+n:n];},configurable:true,writable:true});
