const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../workspace-voice-wake.js'),'utf8');
const tick=ms=>new Promise(r=>setTimeout(r,ms));
function fixture({supported=true}={}){
 const events=new EventTarget(),document=new EventTarget();document.hidden=false;
 const instances=[],commands=[],states=[];let uid='owner',blocked=true;
 class Recognition{
  static async available(opts){assert.equal(opts.processLocally,true);return 'available';}
  constructor(){instances.push(this);this.started=false;}
  start(){assert.equal(this.processLocally,true);this.started=true;this.onstart?.();}
  abort(){this.started=false;this.onend?.();}
  hear(text){const result=[{transcript:text}];result.isFinal=true;this.onresult?.({resultIndex:0,results:[result]});}
 }
 Object.defineProperty(Recognition.prototype,'processLocally',{get(){return this.local===true},set(v){this.local=v}});
 const root={document,SpeechRecognition:supported?Recognition:undefined,addEventListener:events.addEventListener.bind(events),removeEventListener:events.removeEventListener.bind(events)};
 const ctx={window:root,globalThis:root,Date,setTimeout,clearTimeout,setInterval,clearInterval,Promise};vm.createContext(ctx);vm.runInContext(src,ctx);
 const toggle=new EventTarget();toggle.disabled=false;toggle.checked=false;const status={textContent:''};
 const control=root.mountQovarkVoiceWake({toggle,status,eligible:()=>uid,blocked:()=>blocked,voice:(text,owner)=>{commands.push([text,owner]);return true},indicator:state=>states.push(state)});
 return {control,toggle,status,instances,commands,states,document,unblock(){blocked=false;control.refresh()},block(){blocked=true;control.pause()},changeUser(){uid='other';control.refresh()},enable(){toggle.checked=true;toggle.dispatchEvent(new Event('change'));}};
}
test('unsupported browser never falls back to ambient network recognition',async()=>{
 const f=fixture({supported:false});try{f.enable();await tick(25);assert.equal(f.control.enabled(),false);assert.equal(f.instances.length,0);assert.match(f.status.textContent,/not supported/);}finally{f.control.destroy();}
});
test('explicit local wake opt-in, ignore ambient words, wake once then handle one command',async()=>{
 const f=fixture();try{
  assert.equal(f.control.enabled(),false);f.enable();await tick(150);assert.equal(f.control.enabled(),true);assert.equal(f.instances.length,0);
  f.unblock();await tick(400);const r=f.instances.at(-1);assert(r.started);assert.equal(r.processLocally,true);
  r.hear('open files');assert.equal(f.commands.length,0);
  r.hear('texter');assert.equal(f.states.at(-1),'command');r.hear('open pages');await tick(50);assert.deepEqual(f.commands,[['open pages','owner']]);assert.equal(r.started,false);
  r.hear('open files');assert.equal(f.commands.length,1);
  f.document.hidden=true;f.document.dispatchEvent(new Event('visibilitychange'));await tick(500);assert(f.instances.every(x=>!x.started));assert.equal(f.commands.length,1);
  f.changeUser();assert.equal(f.control.enabled(),false);assert.equal(f.toggle.checked,false);
 }finally{f.control.destroy();}
});
test('mic denial turns wake off without retry or network fallback',async()=>{
 const f=fixture();try{f.enable();await tick(150);f.unblock();await tick(400);const r=f.instances.at(-1);assert(r.started);r.onerror({error:'not-allowed'});await tick(30);assert.equal(f.control.enabled(),false);assert.equal(r.started,false);assert.match(f.status.textContent,/not-allowed/);}finally{f.control.destroy();}
});
