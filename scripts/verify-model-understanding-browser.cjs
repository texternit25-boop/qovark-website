const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const backend=process.env.BACKEND_ROOT||path.resolve(__dirname,'../../texter-model-understanding-backend');
const {fixture,admin,client}=require(path.join(backend,'test/fixtures/admin-organizer-fixture.cjs'));
const {createAdminUnderstanding}=require(path.join(backend,'workspace-admin-understanding.cjs'));
const f=fixture(Date.now()),root=path.resolve(__dirname,'..'),preview=path.join(root,'model-understanding-preview.html');
const requests=[],attempts=[],providerInputs=[];let enabled=true;
const model=createAdminUnderstanding({env:{...f.env,QOVARK_ADMIN_TEXTER_MODEL_ENABLED:'1',QOVARK_ADMIN_TEXTER_PROVIDER_CONFIRMED:'1',GROQ_API_KEY:'fictional-only'},db:{rpc:async(name,args)=>{
 if(name.endsWith('_status'))return {data:{enabled,remaining:15-attempts.length,limit:15,reset_at:'2026-12-25T19:00:00Z'}};
 if(!enabled)return {data:{error:'disabled'}};attempts.push(args);return {data:{admitted:true}};
}},allowed:f.organizer.allowed,fetcher:async(url,opts)=>{
 const body=JSON.parse(opts.body);providerInputs.push(body);assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
 const prompt=body.messages[1].content,isGeneral=prompt.includes('study');
 await new Promise(r=>setTimeout(r,220));
 return {ok:true,text:async()=>JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(isGeneral?{kind:'answer',text:'Use short study sessions with active recall.',command:''}:prompt.includes('find Inventory review')?{kind:'command',text:'Opening the task.',command:'Open task "Inventory review"'}:{kind:'command',text:'A workspace progress review can help.',command:'Show my workspace progress'})}}]})};
}});
const html=fs.readFileSync(path.join(root,'qovark-workspace.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<base[^>]*>/gi,'');
const bootstrap=`<script src="./workspace-copilot.js"></script><script>
let uid='fictional-admin',role='admin',listeners=[],spoken=[],nav=[];
async function request(path,opts={}){const r=await window.fixtureRequest(path,opts.body?JSON.parse(opts.body):null,role);if(r.code>=400){const e=Error(r.body.error);e.code=r.body.code;throw e;}return r.body;}
const assistant=mountWorkspaceCopilot({uid:()=>uid,request,observeIdentity:fn=>{listeners.push(fn);fn({uid});},trigger:document.getElementById('speakToggle'),speak:async text=>{spoken.push(text);window.dispatchEvent(new CustomEvent('qovark-copilot-speech-state',{detail:{state:'idle'}}));},stop:()=>{},navigate:target=>{nav.push(target);return true;},openTask:async id=>{nav.push('task:'+id);return true;},voiceAccess:target=>target==='files'?'That area requires your Security PIN. Open it manually.':true});
document.querySelector('.tc-voice').checked=false;document.getElementById('appContent').style.display='block';
window.demo={assistant,spoken,nav,switchRole:r=>{role=r;uid=r==='admin'?'fictional-admin':'fictional-client';listeners.forEach(fn=>fn({uid}));}};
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
 await p.goto('file://'+preview);
 assert.equal(await p.evaluate(()=>demo.assistant.voiceCommand('Open Pages','fictional-admin')),true);
 assert.deepEqual(await p.evaluate(()=>demo.nav),['pages']);
 assert.equal(await p.evaluate(()=>demo.assistant.voiceCommand('Open Files','fictional-admin')),false);
 assert.deepEqual(await p.evaluate(()=>demo.nav),['pages']);
 assert.match(await p.evaluate(()=>demo.spoken.at(-1)),/Security PIN/);
 assert.equal(await p.evaluate(()=>demo.assistant.voiceCommand('Open task Inventory review','fictional-admin')),true);
 assert.match(await p.evaluate(()=>demo.nav.at(-1)),/^task:/);
 assert.equal(await p.evaluate(()=>demo.assistant.voiceCommand('Show my workspace progress','fictional-admin')),true);
 assert.match(await p.evaluate(()=>demo.spoken.at(-1)),/tasks/i);
 assert.equal(providerInputs.length,0);
 await p.evaluate(()=>demo.assistant.openChat());await p.waitForFunction(()=>document.querySelector('.tc-state').textContent.includes('Organizer ready'));
 const send=async(q)=>{await p.locator('.tc-panel textarea').fill(q);await p.locator('.tc-send').click();await p.waitForFunction(()=>!document.querySelector('.tc-panel textarea').disabled);};
 await send('Show my workspace progress');assert.equal(providerInputs.length,0);
 await send('Hey');assert.match(await p.locator('.tc-message.tc-assistant').last().innerText(),/Hello!/);assert.equal(providerInputs.length,0);
 await send('open task named "Inventory review"');await p.waitForFunction(()=>!document.querySelector('.tc-panel').open);assert.match(await p.evaluate(()=>demo.nav.at(-1)),/^task:/);assert.equal(providerInputs.length,0);
 await p.evaluate(()=>demo.assistant.openChat());await p.waitForFunction(()=>!document.querySelector('.tc-panel textarea').disabled);
 await send('Delete project Orbit');assert.equal(providerInputs.length,0);assert.equal(await p.locator('.tc-model-offer').count(),0);
 const q='Could you help me make sense of my fictional workload?';await send(q);
 const offer=p.locator('.tc-model-offer').last();assert(await offer.isVisible());assert.match(await offer.innerText(),/15 \/ 15 test attempts/);assert.equal(await p.locator('.tc-message.tc-assistant').filter({hasText:'I could not map that question'}).count(),0);assert.match(await offer.innerText(),/Do not include personal or confidential information/);assert.equal(providerInputs.length,0);
 await offer.locator('.tc-session-choice').click();await p.waitForFunction(()=>!document.querySelector('.tc-panel textarea').disabled);assert.equal(providerInputs.length,1);assert.equal(providerInputs[0].messages[1].content,q);assert(!JSON.stringify(providerInputs[0]).includes('OTHER-ACCOUNT-SECRET'));assert.equal(attempts.length,1);assert.equal(f.writes.length,0);assert.equal(await p.locator('.tc-model-offer').count(),0);assert.match(await p.locator('.tc-message.tc-assistant').last().innerText(),/Saved tasks|tasks/i);
 assert.equal(await p.locator('.tc-panel textarea').inputValue(),'');assert.equal(await p.locator('.tc-message.tc-user').filter({hasText:'Show my workspace progress'}).count(),1);
 await send('What is a good study habit?');assert.equal(providerInputs.length,2);assert.match(await p.locator('.tc-message.tc-assistant').last().innerText(),/active recall/);assert.equal(await p.locator('.tc-model-offer').count(),0);
 await p.evaluate(()=>demo.assistant.close());await p.evaluate(()=>demo.assistant.openChat());await p.waitForFunction(()=>document.querySelector('.tc-auto-model').getAttribute('aria-pressed')==='true');
 await send('What is another fictional study habit?');assert.equal(providerInputs.length,3);assert.equal(await p.locator('.tc-model-offer').count(),0);
 await send('Show my workspace progress');assert.equal(providerInputs.length,3);
 await p.locator('.tc-panel textarea').fill('Could you find Inventory review for me?');await p.locator('.tc-send').click();await p.waitForFunction(()=>!document.querySelector('.tc-working').hidden);
 assert(await p.locator('.tc-working-orbit').isVisible());await p.waitForFunction(()=>!document.querySelector('.tc-panel').open);assert.equal(providerInputs.length,4);assert.match(await p.evaluate(()=>demo.nav.at(-1)),/^task:/);
 await p.evaluate(()=>demo.assistant.openChat());await p.waitForFunction(()=>!document.querySelector('.tc-panel textarea').disabled);
 await p.locator('.tc-auto-model').click();assert.equal(await p.locator('.tc-auto-model').getAttribute('aria-pressed'),'false');
 await send('What is a fictional plan for the month?');const pending=p.locator('.tc-model-offer').last();assert(await pending.locator('.tc-approve').isEnabled());
 await p.evaluate(()=>demo.switchRole('client'));await p.evaluate(()=>demo.assistant.openChat());await p.waitForFunction(()=>document.querySelector('.tc-state').textContent.includes('AI replies unavailable'));assert.equal(await p.locator('.tc-model-offer').count(),0);assert.equal(providerInputs.length,4);assert.equal(f.writes.length,0);assert.deepEqual(errors,[]);
 console.log('PASS local named-task navigation, one-time fictional consent, automatic action handoff, ordinary reply, tab consent and account isolation; no external call.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
