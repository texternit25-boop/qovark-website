const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const script=fs.readFileSync(path.join(__dirname,'../workspace-copilot.js'),'utf8');
function setup(enabled=false){
 const dom=new JSDOM('<div id="appContent"><div id="chatArea"></div><button id="scrollToBottomBtn">Down</button><div id="inputArea"><div class="input-box"></div></div></div><button id="trigger">TEXTER</button>',{runScripts:'outside-only',pretendToBeVisual:true});const w=dom.window,d=w.document;
 w.matchMedia=q=>({matches:false,addEventListener(){}});w.HTMLElement.prototype.scrollIntoView=function(){};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 let uid='owner',nav=[],requests=[],identity;
 w.eval(script);
 const ctl=w.mountWorkspaceCopilot({uid:()=>uid,trigger:d.querySelector('#trigger'),navigate:(target,owner)=>{nav.push([target,owner]);return true},request:async(route,opts)=>{requests.push([route,opts.method||'GET']);return opts.method==='POST'?{answer:'Reply',source:'workspace'}:{enabled}},speak:async()=>{},stop(){},observeIdentity:fn=>identity=fn});
 return {w,d,ctl,nav,requests,setUid:v=>{uid=v;identity()},finish(){ctl.destroy();w.close()}};
}
test('typed and shortcut navigation works without model dispatch, unavailable AI stays disabled',async()=>{
 const x=setup();try{await x.ctl.openChat();const d=x.d,form=d.querySelector('.tc-panel form'),input=form.querySelector('textarea'),send=form.querySelector('.tc-send');
 assert.equal(input.disabled,false);assert.match(d.querySelector('.tc-state').textContent,/Navigation available/);assert.match(input.placeholder,/Open Tasks/);
 input.value='Delete all my tasks';input.dispatchEvent(new x.w.Event('input'));assert.equal(send.disabled,true);form.dispatchEvent(new x.w.Event('submit',{cancelable:true}));assert.equal(x.nav.length,0);
 input.value='Please open my Tasks';input.dispatchEvent(new x.w.Event('input'));assert.equal(send.disabled,false);form.dispatchEvent(new x.w.Event('submit',{cancelable:true}));
 assert.deepEqual(x.nav,[['tasks','owner']]);assert.deepEqual(x.requests,[['/api/workspace/copilot','GET']]);assert.equal(d.querySelector('.tc-panel').open,false);
 await x.ctl.openChat();d.querySelector('.tc-plus').click();d.querySelector('[data-navigate="projects"]').click();assert.deepEqual(x.nav,[['tasks','owner'],['projects','owner']]);assert.equal(x.requests.length,1);
 x.setUid('other');assert.equal(d.querySelector('.tc-dock').hidden,true);
 }finally{x.finish()}
});
test('model-enabled chat does not interpret other text as navigation',async()=>{
 const x=setup(true);try{await x.ctl.openChat();const d=x.d;const form=d.querySelector('.tc-panel form'),input=form.querySelector('textarea');input.value='What are my tasks?';form.dispatchEvent(new x.w.Event('submit',{cancelable:true}));await new Promise(resolve=>setImmediate(resolve));assert.equal(x.nav.length,0);assert.equal(x.requests.filter(r=>r[1]==='POST').length,1);assert.match(d.querySelector('.tc-feed').textContent,/Reply/)}finally{x.finish()}
});
test('scroll control centers on visible chat feed while docked, restores after close and when hidden',async()=>{
 const x=setup();try{await x.ctl.openChat();const d=x.d,app=d.querySelector('#appContent'),chat=d.querySelector('#chatArea'),btn=d.querySelector('#scrollToBottomBtn'),dock=d.querySelector('.tc-dock');
 const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});Object.defineProperty(btn,'offsetParent',{get:()=>app});Object.defineProperty(app,'clientWidth',{get:()=>1000});app.getBoundingClientRect=()=>rect(0,0,1000,700);chat.getBoundingClientRect=()=>rect(200,80,800,540);btn.getBoundingClientRect=()=>rect(900,600,40,40);dock.getBoundingClientRect=()=>rect(910,590,76,76);
 d.querySelector('.tc-minimize').click();assert.equal(btn.classList.contains('tc-scroll-centered'),true);assert.equal(btn.style.getPropertyValue('--tc-scroll-right'),'380px');dock.style.visibility='hidden';x.w.dispatchEvent(new x.w.Event('resize'));assert.equal(btn.classList.contains('tc-scroll-centered'),false);dock.style.visibility='visible';x.w.dispatchEvent(new x.w.Event('resize'));assert.equal(btn.classList.contains('tc-scroll-centered'),true);x.ctl.close();assert.equal(btn.classList.contains('tc-scroll-centered'),false);
 }finally{x.finish()}
});
