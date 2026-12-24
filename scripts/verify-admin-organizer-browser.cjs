// Local browser acceptance: real server organizer functions, fictional persistence only.
// Pass BACKEND_FIXTURE from the companion Texter-ai checkout; no production URL is contacted.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {fixture,admin,client,A,T4}=require(process.env.BACKEND_FIXTURE||path.resolve(__dirname,'../../admin-organizer-backend-candidate/test/fixtures/admin-organizer-fixture.cjs'));
const f=fixture(Date.now()),root=path.resolve(__dirname,'..'),preview=path.join(root,'admin-organizer-local-preview.html');
let signed='admin',modelCalls=0,opened=null,refreshes=0;
const markup=fs.readFileSync(path.join(root,'qovark-workspace.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<base[^>]*>/gi,'');
const bootstrap=`<script src="./workspace-copilot.js"></script><script src="./workspace-beta-usage.js"></script><script>
let uid='fictional-admin',role='admin',listeners=[];
const observeIdentity=fn=>{listeners.push(fn);fn(uid?{uid}:null);};
async function request(path,opts={}){
 const response=await window.fixtureRequest(path,opts.body?JSON.parse(opts.body):null,role,uid);
 if(response.code>=400){const e=Error(response.body.error);e.code=response.body.code;e.status=response.code;throw e;}return response.body;
}
const quota=window.mountQovarkBetaUsage({uid:()=>uid,request,observeIdentity});
const assistant=window.mountWorkspaceCopilot({uid:()=>uid,request,quota,observeIdentity,trigger:document.getElementById('speakToggle'),
 speak:async()=>{},stop:()=>{},navigate:()=>true,prepareOrganizerAction:async id=>id===uid,
 organizerChanged:async id=>window.fixtureRefresh(id),openTask:async (id,owner)=>window.fixtureOpenTask(id,owner,role)});
window.demo={assistant,quota,switchAccount:async next=>{role=next;uid=next==='admin'?'fictional-admin':'fictional-client';listeners.forEach(fn=>fn({uid}));await quota.refresh(true);},reset:()=>assistant.close()};
document.getElementById('welcomeCard').hidden=true;
document.querySelector('.tc-voice').checked=false;
</script>`;
fs.writeFileSync(preview,markup.replace('</body>',bootstrap+'</body>'));
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:1280,height:850}});await p.route(/^https?:\/\//,r=>r.abort());const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('Page error:',e.message)});
  await p.exposeFunction('fixtureRequest',async (route,body,role,uid)=>{
   if(route==='/api/workspace/copilot/understanding'&&!body)return {code:200,body:{enabled:false}};
   const user=role==='admin'?admin:client;signed=role;
   if(route==='/api/user/profile')return {code:200,body:{role:user.role,firebase_uid:uid}};
   if(route==='/api/workspace/beta/usage')return {code:200,body:{enabled:false,processing_enabled:false,cohort:null,planned_chat_daily:4,planned_analysis_weekly:2}};
   const res=f.response(),req={dbUser:user,query:{view:new URL(route,'https://offline.invalid').searchParams.get('view')},body:body||{}};
   if(route.startsWith('/api/workspace/copilot?'))f.organizer.get(req,res);
   else if(route==='/api/workspace/copilot')await f.organizer.ask(req,res);
   else if(route==='/api/workspace/copilot/confirm')await f.organizer.confirm(req,res);
   else {modelCalls++;throw Error('unexpected route');}
   return {code:res.code,body:res.body};
  });
  await p.exposeFunction('fixtureRefresh',id=>{assert.equal(id,'fictional-admin');refreshes++;return true;});
  await p.exposeFunction('fixtureOpenTask',(id,owner,role)=>{const row=f.tasks.find(t=>t.id===id&&t.user_id===A);if(!row||owner!=='fictional-admin'||role!=='admin')return false;opened=id;return true});
  await p.goto('file://'+preview);await p.waitForFunction(()=>demo.quota.state().kind==='admin');
  const open=async()=>{await p.evaluate(()=>demo.assistant.openChat());await p.waitForFunction(()=>document.querySelector('.tc-panel .tc-state').textContent.includes('Organizer ready'));};
  const ask=async(q)=>{await p.locator('.tc-panel textarea').fill(q);await p.locator('.tc-send').click();await p.waitForFunction(()=>!document.querySelector('.tc-panel textarea').disabled);};
  await open();await ask('Which task should I work on next?');assert.match(await p.locator('.tc-feed').innerText(),/Failed review/);
  await p.locator('.tc-open-task').last().click();assert.equal(opened,T4);await open();
  await ask('Create project "Roadmap"');assert.equal(f.writes.length,0);assert.match(await p.locator('.tc-proposal').last().innerText(),/No workspace change/);
  await p.locator('.tc-proposal [class="tc-proposal-actions"] button').first().click();assert.equal(f.writes.length,0);
  await ask('Create project "Roadmap"');await p.locator('.tc-proposal .tc-approve').last().click();await p.waitForFunction(()=>document.querySelector('.tc-proposal[data-state=saved]'));
  assert(Object.values(f.orgs[0].entries).includes('Roadmap'));assert.equal(refreshes,1);
  await ask('Create task "Quarterly plan" category Business');
  let checks=0;
  for(const theme of ['dark','light'])for(const [width,height] of [[320,620],[390,740],[768,600],[1280,850],[900,380]]){
   await p.setViewportSize({width,height});await p.waitForTimeout(150);await p.evaluate(theme=>{document.body.classList.toggle('light-theme',theme==='light');document.body.classList.toggle('dark-theme',theme==='dark')},theme);
   const z=await p.evaluate(()=>{const d=document.querySelector('.tc-panel'),f=d.querySelector('.tc-content'),card=d.querySelector('.tc-proposal:last-child'),r=d.getBoundingClientRect(),c=card.getBoundingClientRect(),buttons=card.querySelector('.tc-proposal-actions');return {x:r.left,y:r.top,r:r.right,b:r.bottom,w:innerWidth,h:innerHeight,sw:f.scrollWidth,cw:f.clientWidth,cardSW:card.scrollWidth,cardCW:card.clientWidth,buttonsW:buttons.scrollWidth,buttonsCW:buttons.clientWidth};});
   assert(z.x>=-1&&z.y>=-1&&z.r<=z.w+1&&z.b<=z.h+1&&z.sw<=z.cw+1&&z.cardSW<=z.cardCW+1&&z.buttonsW<=z.buttonsCW+1,JSON.stringify(z));checks++;
  }
  await p.setViewportSize({width:390,height:740});await p.evaluate(()=>{document.body.classList.remove('light-theme');document.body.classList.add('dark-theme');document.querySelector('.tc-proposal:last-child').scrollIntoView({block:'end'});});
  await p.screenshot({path:path.join(root,'admin-organizer-confirmation-preview.png')});
  await p.locator('.tc-proposal .tc-approve').last().click();await p.waitForFunction(()=>document.querySelectorAll('.tc-proposal[data-state=saved]').length===2);
  const created=f.tasks.find(t=>t.name==='Quarterly plan');assert(created);
  await ask('Rename task "Quarterly plan" to "Quarterly review"');await p.locator('.tc-proposal .tc-approve').last().click();await p.waitForFunction(()=>document.querySelectorAll('.tc-proposal[data-state=saved]').length===3);
  assert.equal(f.tasks.find(t=>t.id===created.id).name,'Quarterly review');
  await ask('Move task "Quarterly review" to project "Roadmap"');await p.locator('.tc-proposal .tc-approve').last().click();await p.waitForFunction(()=>document.querySelectorAll('.tc-proposal[data-state=saved]').length===4);
  assert.equal(f.orgs[0].entries[f.orgs[0].entries['link:workspace-task:'+created.id]],'Roadmap');
  const before=f.writes.length;await ask('Create project "Should not save"');await p.evaluate(()=>demo.switchAccount('client'));await p.evaluate(()=>demo.assistant.openChat());
  await p.waitForFunction(()=>document.querySelector('.tc-state').textContent.includes('AI replies unavailable'));assert.equal(await p.locator('.tc-proposal').count(),0);assert.equal(f.writes.length,before);
  await p.locator('.tc-panel textarea').fill('Create project forbidden');assert(await p.locator('.tc-send').isDisabled());
  assert.equal(modelCalls,0);assert.deepEqual(errors,[]);console.log('PASS '+checks+' layout checks; actual organizer server flow creates, renames, moves, cancels, opens owned tasks and rejects ordinary account. No provider calls.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
