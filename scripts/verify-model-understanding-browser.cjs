const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const backend=process.env.BACKEND_ROOT||path.resolve(__dirname,'../../texter-model-understanding-backend');
const {fixture,admin,client}=require(path.join(backend,'test/fixtures/admin-organizer-fixture.cjs'));
const {createAdminUnderstanding}=require(path.join(backend,'workspace-admin-understanding.cjs'));
const f=fixture(Date.now()),root=path.resolve(__dirname,'..'),preview=path.join(root,'model-understanding-preview.html');
const requests=[],attempts=[],providerInputs=[];let enabled=true;
const model=createAdminUnderstanding({env:{...f.env,QOVARK_ADMIN_TEXTER_MODEL_ENABLED:'1',QOVARK_ADMIN_TEXTER_PROVIDER_CONFIRMED:'1',GROQ_API_KEY:'fictional-only'},db:{rpc:async(name,args)=>{
 if(name.endsWith('_status'))return {data:{enabled,remaining:6-attempts.length,reset_at:'2026-12-25T19:00:00Z'}};
 if(!enabled)return {data:{error:'disabled'}};attempts.push(args);return {data:{admitted:true}};
}},allowed:f.organizer.allowed,fetcher:async(url,opts)=>{
 const body=JSON.parse(opts.body);providerInputs.push(body);assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
 const isGeneral=body.messages[1].content.includes('study');
 return {ok:true,text:async()=>JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(isGeneral?{kind:'answer',text:'Use short study sessions with active recall.',command:''}:{kind:'command',text:'A workspace progress review can help.',command:'Show my workspace progress'})}}]})};
}});
const html=fs.readFileSync(path.join(root,'qovark-workspace.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<base[^>]*>/gi,'');
const bootstrap=`<script src="./workspace-copilot.js"></script><script>
let uid='fictional-admin',role='admin',listeners=[];
async function request(path,opts={}){const r=await window.fixtureRequest(path,opts.body?JSON.parse(opts.body):null,role);if(r.code>=400){const e=Error(r.body.error);e.code=r.body.code;throw e;}return r.body;}
const assistant=mountWorkspaceCopilot({uid:()=>uid,request,observeIdentity:fn=>{listeners.push(fn);fn({uid});},trigger:document.getElementById('speakToggle'),speak:async()=>{},stop:()=>{},navigate:()=>true});
document.querySelector('.tc-voice').checked=false;document.getElementById('appContent').style.display='block';
window.demo={assistant,switchRole:r=>{role=r;uid=r==='admin'?'fictional-admin':'fictional-client';listeners.forEach(fn=>fn({uid}));}};
</script>`;
fs.writeFileSync(preview,html.replace('</body>',bootstrap+'</body>'));
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});try{
 const p=await b.newPage({viewport:{width:390,height:740}});await p.route(/^https?:\/\//,r=>r.abort());const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await p.exposeFunction('fixtureRequest',async(route,body,role)=>{
 requests.push([route,body,role]);const res=f.response(),req={dbUser:role==='admin'?admin:client,query:{view:'organizer-v1'},body:body||{}};
 if(route.startsWith('/api/workspace/copilot?'))f.organizer.get(req,res);
 else if(route==='/api/workspace/copilot')await f.organizer.ask(req,res);
 else if(route==='/api/workspace/copilot/understanding'){if(body)await model.ask(req,res);else await model.get(req,res);}
 else throw Error('Unexpected route '+route);return {code:res.code,body:res.body};
 });
 await p.goto('file://'+preview);await p.evaluate(()=>demo.assistant.openChat());await p.waitForFunction(()=>document.querySelector('.tc-state').textContent.includes('Organizer ready'));
 const send=async(q)=>{await p.locator('.tc-panel textarea').fill(q);await p.locator('.tc-send').click();await p.waitForFunction(()=>!document.querySelector('.tc-panel textarea').disabled);};
 await send('Show my workspace progress');assert.equal(providerInputs.length,0);assert.equal(await p.locator('.tc-model-offer').count(),0);
 await send('Delete project Orbit');assert.equal(providerInputs.length,0);assert.equal(await p.locator('.tc-model-offer').count(),0);
 const q='Could you help me make sense of my fictional workload?';await send(q);const offer=p.locator('.tc-model-offer').last();assert(await offer.isVisible());assert.equal(await p.locator('.tc-message.tc-assistant').filter({hasText:'I could not map that question'}).count(),0);assert.match(await offer.innerText(),/Do not include personal or confidential information/);assert.equal(providerInputs.length,0);await p.screenshot({path:path.join(root,'model-opt-in-preview.png')});
 await offer.locator('button').click();await p.waitForSelector('.tc-model-result');assert.equal(await p.locator('.tc-model-offer').count(),0);assert.equal(providerInputs.length,1);assert.equal(providerInputs[0].messages[1].content,q);assert(!JSON.stringify(providerInputs[0]).includes('OTHER-ACCOUNT-SECRET'));assert.equal(attempts.length,1);assert.equal(f.writes.length,0);
 await p.waitForFunction(()=>!document.querySelector('.tc-panel textarea').disabled);await p.screenshot({path:path.join(root,'model-suggestion-preview.png')});
 let before=requests.length;await p.locator('.tc-model-result button').click();assert.equal(await p.locator('.tc-panel textarea').inputValue(),'Show my workspace progress');assert.equal(requests.length,before);assert.equal(f.writes.length,0);await p.locator('.tc-send').click();await p.waitForFunction(()=>!document.querySelector('.tc-panel textarea').disabled);assert.equal(providerInputs.length,1);
 await send('What is a good study habit?');await p.locator('.tc-model-offer').last().locator('button').click();await p.waitForFunction(()=>document.querySelector('.tc-model-result:last-child')?.innerText.includes('active recall'));assert.equal(providerInputs.length,2);assert.equal(await p.locator('.tc-model-offer').count(),0);
 await p.waitForFunction(()=>!document.querySelector('.tc-panel textarea').disabled);await send('What is a fictional plan for the month?');const pending=p.locator('.tc-model-offer').last();assert(await pending.locator('button').isEnabled());await p.evaluate(()=>demo.switchRole('client'));await p.evaluate(()=>demo.assistant.openChat());await p.waitForFunction(()=>document.querySelector('.tc-state').textContent.includes('AI replies unavailable'));assert.equal(await p.locator('.tc-model-offer').count(),0);assert.equal(providerInputs.length,2);assert.equal(f.writes.length,0);assert.deepEqual(errors,[]);
 console.log('PASS actual local organizer + bounded model adapter fixture: no provider call for known controls or forbidden requests, explicit fictional-only opt-in, exact prompt-only transport, suggested command stays in composer until user sends, general reply, identity change. No external calls.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
