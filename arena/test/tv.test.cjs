const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');

test('the TV opens a room automatically, resumes it, and replaces an expired room without a click',async()=>{
  for(const scenario of ['fresh','resume','expired']){
    const events={},calls=[],saved=new Map(),element={innerHTML:'',textContent:'',classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},querySelectorAll(){return[];}};
    if(scenario!=='fresh')saved.set('arena-session-host',JSON.stringify({code:'ABC234',token:'old-host'}));
    const socket={connected:true,on(name,handler){events[name]=handler;},connect(){},timeout(){return this;},
      emit(event,payload,ack){calls.push(event);ack(null,event==='resume'&&scenario==='expired'?{ok:false,error:'Room not found.'}:{ok:true,code:'NEW234',token:'new-host'});}};
    vm.runInNewContext(readFileSync(require.resolve('../public/app.js'),'utf8'),{
      document:{querySelector(){return element;},addEventListener(){}},location:{pathname:'/tv'},io:()=>socket,
      localStorage:{getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value),removeItem:key=>saved.delete(key)},
      fetch:async()=>({json:async()=>({decks:[],addresses:[]})}),setTimeout:()=>0,clearTimeout(){},URL,
    });
    await events.connect();
    assert.deepEqual(calls,scenario==='fresh'?['host']:scenario==='resume'?['resume']:['resume','host']);
    assert.doesNotMatch(element.innerHTML,/<button/,'TV entry requires no button press');
  }
});
