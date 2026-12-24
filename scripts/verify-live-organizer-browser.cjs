const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {fixture,admin,client}=require(process.env.BACKEND_FIXTURE||path.resolve(__dirname,'../../admin-organizer-backend-candidate/test/fixtures/admin-organizer-fixture.cjs'));
const f=fixture(Date.now()),root=path.resolve(__dirname,'..'),preview=path.join(root,'live-organizer-test-preview.html');
const markup=fs.readFileSync(path.join(root,'qovark-workspace.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<base[^>]*>/gi,'');
const bootstrap=`<script src="./workspace-tasks.js"></script><script src="./workspace-copilot.js"></script><script>
let uid='fictional-admin',role='admin',listeners=[];
const observeIdentity=fn=>{listeners.push(fn);fn(uid?{uid}:null);};
async function request(path,opts={}){const response=await window.fixtureRequest(path,opts.body?JSON.parse(opts.body):null,role,uid);if(response.code>=400){const e=Error(response.body.error);e.code=response.body.code;throw e;}return response.body;}
const taskSidebar=document.querySelector('qovark-tasks');
taskSidebar.mount({uid:()=>uid,observeIdentity,request,active:()=>null,empty:()=>true,busy:()=>false,progressContext:()=>null,feed:document.getElementById('chatArea'),refreshProjects:id=>taskSidebar.setProjects(id,[],[]),resize:()=>{},history:open=>document.getElementById('historyOverlay').classList.toggle('open',open),createProject:()=>{throw Error('Unexpected direct save');}});
const assistant=mountWorkspaceCopilot({uid:()=>uid,request,observeIdentity,trigger:document.getElementById('speakToggle'),chatTrigger:document.getElementById('navTexterDesktop'),mobileChatTrigger:document.getElementById('navTexterMobile'),speak:async()=>{},stop:()=>{},navigate:()=>true,prepareOrganizerAction:async id=>id===uid,organizerChanged:async id=>{const projects=await window.fixtureProjects();taskSidebar.setProjects(id,projects,{});},presentProject:action=>taskSidebar.presentAssistantProject(action)});
document.querySelector('.tc-voice').checked=false;document.getElementById('appContent').style.display='block';
document.getElementById('navTexterMobile').onclick=()=>{document.getElementById('historyOverlay').classList.remove('open');assistant.openChat()};
window.demo={assistant,taskSidebar,switchRole:roleValue=>{role=roleValue;uid=role==='admin'?'fictional-admin':'fictional-client';listeners.forEach(fn=>fn({uid}));}};
</script>`;
fs.writeFileSync(preview,markup.replace('</body>',bootstrap+'</body>'));
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});try{
 const p=await b.newPage({viewport:{width:1280,height:850}});await p.route(/^https?:\/\//,r=>r.abort());const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await p.exposeFunction('fixtureRequest',async(route,body,role)=>{
   if(route==='/api/workspace/tasks')return {code:200,body:{tasks:[],trashed:[],trashReady:true}};
   const res=f.response(),req={dbUser:role==='admin'?admin:client,query:{view:'organizer-v1'},body:body||{}};
   if(route.startsWith('/api/workspace/copilot?'))f.organizer.get(req,res);
   else if(route==='/api/workspace/copilot')await f.organizer.ask(req,res);
   else if(route==='/api/workspace/copilot/confirm')await f.organizer.confirm(req,res);
   else throw Error('unexpected route '+route);
   return {code:res.code,body:res.body};
 });
 await p.exposeFunction('fixtureProjects',()=>Object.entries(f.orgs[0].entries).filter(([k])=>k.startsWith('project:')).map(([id,name])=>({id,name})));
 await p.goto('file://'+preview);
 const open=async()=>{await p.evaluate(()=>demo.assistant.openChat());await p.waitForFunction(()=>document.querySelector('.tc-state').textContent.includes('Organizer ready'));};
 const ask=async(q)=>{await p.locator('.tc-panel textarea').fill(q);await p.locator('.tc-send').click();};
 await open();await p.locator('.tc-panel textarea').focus();assert.equal(await p.locator('.tc-panel textarea').evaluate(e=>getComputedStyle(e).outlineStyle),'none');
 await ask('Could you create a project named "Roadmap"?'); // punctuation is normalized separately below
 await p.waitForSelector('.qt-organization-dialog[data-assistant-project][open]');
 const form=p.locator('.qt-organization-dialog');await p.waitForFunction(()=>!document.querySelector('.qt-organization-dialog .qt-add').disabled);
 assert.equal(await form.locator('input').inputValue(),'Roadmap');assert.equal(await p.locator('.tc-panel').evaluate(d=>d.open),false);assert.equal(f.writes.length,0);
 await form.locator('header button').click();await p.waitForFunction(()=>!document.querySelector('.qt-organization-dialog').open);assert.equal(f.writes.length,0);
 await open();await ask('Please create project "Roadmap"');await p.waitForSelector('.qt-organization-dialog[data-assistant-project][open]');await p.waitForFunction(()=>!document.querySelector('.qt-organization-dialog .qt-add').disabled);
 await p.waitForTimeout(350);await p.screenshot({path:path.join(root,'live-project-form-preview.png')});await form.locator('.qt-add').click();await p.waitForFunction(()=>!document.querySelector('.qt-organization-dialog').open);assert(Object.values(f.orgs[0].entries).includes('Roadmap'));assert.equal(f.writes.length,1);
 await open();await ask('Create project "Do not save"');await p.waitForSelector('.qt-organization-dialog[data-assistant-project][open]');await p.evaluate(()=>demo.switchRole('client'));await p.waitForFunction(()=>!document.querySelector('.qt-organization-dialog').open);assert.equal(f.writes.length,1);
 await p.evaluate(()=>{demo.switchRole('admin');demo.taskSidebar.exitContext();document.getElementById('historyOverlay').classList.remove('open');});
 for(const [w,h] of [[320,560],[390,740],[768,600],[1280,850]]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(130);
 const r=await p.evaluate(()=>{const compact=document.getElementById('navTexterCompact'),a=document.getElementById('accountBtn'),s=document.getElementById('settingsBtn'),bar=document.querySelector('.top-bar'),r=e=>e.getBoundingClientRect().toJSON();return{c:r(compact),a:r(a),s:r(s),bar:r(bar),visible:!!compact.getClientRects().length&&getComputedStyle(compact).visibility==='visible',width:innerWidth};});
 if(w<900){assert(r.visible,JSON.stringify(r));assert(r.c.right<=r.a.left+1&&r.a.right<=r.s.left+1&&r.s.right<=w+1,JSON.stringify(r));}
 }
 await p.setViewportSize({width:390,height:740});await p.evaluate(()=>document.getElementById('historyOverlay').classList.add('open'));await p.waitForTimeout(650);assert(await p.locator('#navTexterMobile').isVisible());const footer=await p.locator('#navTexterMobile').boundingBox();assert(footer.x>=0&&footer.x+footer.width<=390&&footer.y>=0&&footer.y+footer.height<=740,JSON.stringify(footer));
 await p.screenshot({path:path.join(root,'live-phone-texter-preview.png')});
 assert.deepEqual(errors,[]);console.log('PASS native signed project form, no writes before approval, cancellation, identity change, focus outline, responsive launcher and mobile drawer');
 }finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
