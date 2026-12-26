const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {fixture,admin,client,A,T1,T2,T5}=require(process.env.BACKEND_FIXTURE||path.resolve(__dirname,'../../admin-organizer-backend-candidate/test/fixtures/admin-organizer-fixture.cjs'));
const f=fixture(Date.now()),root=path.resolve(__dirname,'..'),preview=path.join(root,'expanded-organizer-preview.html');
const html=fs.readFileSync(path.join(root,'qovark-workspace.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<base[^>]*>/gi,'');
const markup=`<script src="./scope-intake.js"></script><script src="./task-scope.js"></script><script src="./workspace-tasks.js"></script><script src="./workspace-copilot.js"></script><script>
let uid='fiction-admin',role='admin',listeners=[],activeChat=null,analysisId=null,lastRoute=null,pinNeeded=false;
const observeIdentity=fn=>{listeners.push(fn);fn(uid?{uid}:null);};
async function request(path,opts={}){const r=await window.fixtureRequest(path,opts.body?JSON.parse(opts.body):null,role,uid);if(r.code>=400){const e=Error(r.body.error);e.code=r.body.code;throw e;}return r.body;}
const clearViews=()=>{document.querySelectorAll('.app-view.active,.deep-work-page.active,#taskAnalysisPage.active').forEach(e=>e.classList.remove('active'));document.getElementById('appContent').removeAttribute('data-smart-recheck');document.getElementById('pagesView').removeAttribute('data-report-task');};
const taskSidebar=document.querySelector('qovark-tasks');
async function refreshProjects(id){const result=await request('/api/workspace/organizer');taskSidebar.setProjects(id,Object.entries(result.entries).filter(([k])=>k.startsWith('project:')).map(([id,name])=>({id,name})),Object.fromEntries(Object.entries(result.entries).filter(([k])=>k.startsWith('link:workspace-task:')).map(([k,v])=>[k.slice('link:workspace-task:'.length),v])));return true;}
taskSidebar.mount({uid:()=>uid,observeIdentity,request,active:()=>activeChat,empty:()=>false,turns:()=>[],speak:async()=>{},stop:()=>{},toast:()=>{},busy:()=>false,progressContext:()=>activeChat?{chatId:activeChat,stage:'Chat'}:null,feed:document.getElementById('chatArea'),resize:()=>{},history:open=>document.getElementById('historyOverlay').classList.toggle('open',open),refreshProjects,refreshAssistantProjects:refreshProjects,
 open:async(task,id)=>{if(id!==uid)return false;clearViews();activeChat=task.chat_id;lastRoute='task:'+task.id;return true;},
 analysis:{taskId:()=>analysisId,open:async(task,opts)=>{analysisId=task.id;lastRoute='analysis:'+task.id+':'+opts.review;document.getElementById('taskAnalysisPage').classList.add('active');},close:()=>{}},
 reports:{open:async(task,kind,selection,auto)=>{if(pinNeeded){const overlay=document.createElement('div');overlay.id='texterPinOverlay';overlay.textContent='Fixture PIN';overlay.style.display='block';document.body.append(overlay);return;}lastRoute=kind+':'+task.id+':'+auto;const page=document.getElementById('pagesView');page.dataset.reportTask=task.id;page.classList.add('active');},close:()=>{}},
 texter:{history:task=>{lastRoute='recheck:'+task.id;document.getElementById('appContent').dataset.smartRecheck='expanded';},minimize:()=>{},reset:()=>{}},
 refreshConversations:async()=>{const r=document.createElement('div');r.className='history-chat-entry';r.dataset.chatKey='chat-standalone-1';r.innerHTML='<button class="history-chat-item"><strong>Standalone notes</strong></button>';document.getElementById('chatHistoryList').replaceChildren(r);},
 openAssistantConversation:async(id,owner)=>{if(owner!==uid||id!=='chat-standalone-1')return false;clearViews();activeChat=id;lastRoute='conversation:'+id;taskSidebar.openStandaloneConversation();return true;}
});
const assistant=mountWorkspaceCopilot({uid:()=>uid,request,observeIdentity,trigger:document.getElementById('speakToggle'),chatTrigger:document.getElementById('navTexterDesktop'),mobileChatTrigger:document.getElementById('navTexterMobile'),speak:async()=>{},stop:()=>{},navigate:()=>true,prepareOrganizerAction:async id=>id===uid,organizerChanged:refreshProjects,presentTask:a=>taskSidebar.presentAssistantTask(a),presentProject:a=>taskSidebar.presentAssistantProject(a),navigateNamed:(target,id,isCurrent)=>taskSidebar.navigateAssistantTarget(target,id,isCurrent),openTask:(id,uid)=>taskSidebar.openOrganizerTask(id,uid)});
document.querySelector('.tc-voice').checked=false;document.getElementById('appContent').style.display='block';
window.demo={assistant,taskSidebar,lastRoute:()=>lastRoute,activeChat:()=>activeChat,pinNeeded:()=>{pinNeeded=true;},clearViews,role:r=>{role=r;uid=r==='admin'?'fiction-admin':'fiction-client';activeChat=null;listeners.forEach(fn=>fn({uid}));}};
</script>`;
fs.writeFileSync(preview,html.replace('</body>',markup+'</body>'));
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});try{
 const p=await b.newPage({viewport:{width:1280,height:820}});await p.route(/^https?:\/\//,r=>r.abort());const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 const requests=[];await p.exposeFunction('fixtureRequest',async(route,body,role)=>{
   if(route==='/api/workspace/copilot/understanding'&&!body)return {code:200,body:{enabled:false}};
   requests.push({route,body,role});const user=role==='admin'?admin:client;
   if(route==='/api/workspace/tasks')return {code:200,body:{tasks:f.tasks.filter(t=>t.user_id===user.id).map(t=>({...t,chat_id:'chat-'+t.id,draft_count:t.drafts?.filter(d=>d.credit_status==='settled').length||0,final_count:t.finals?.length||0,analysis_pending:t.analysis?.credit_status==='reserved',check_count:t.id===T1?1:0,has_checks:t.id===T1,scope_brief:t.id===T1||t.id===T2||t.id===T5?{category:t.category,objective:'Fictional inventory objective',requirements:'Verify counts',output:'Plain text'}:null,scope_confirmed_at:t.id===T1||t.id===T2||t.id===T5?'2026-12-24':null})),trashed:[],trashReady:true}};
   if(route==='/api/workspace/organizer'){const org=f.orgs.find(o=>o.user_id===user.id);return {code:200,body:{entries:org?.entries||{},revision:org?.revision||0}}}
   if(/^\/api\/workspace\/tasks\/[^/]+\/(reports|analysis)$/.test(route))return {code:200,body:{versions:[],analysis:null}};
   if(route.startsWith('/api/workspace/texter'))return {code:200,body:{checks:[]}};
   const res=f.response(),req={dbUser:user,query:{view:'organizer-v1'},body:body||{}};
   if(route.startsWith('/api/workspace/copilot?'))f.organizer.get(req,res);
   else if(route==='/api/workspace/copilot')await f.organizer.ask(req,res);
   else if(route==='/api/workspace/copilot/confirm')await f.organizer.confirm(req,res);
   else throw Error('unexpected route '+route);
   return {code:res.code,body:res.body};
 });
 await p.goto('file://'+preview);await p.waitForTimeout(500);
 const open=async()=>{await p.evaluate(()=>demo.assistant.openChat());await p.waitForFunction(()=>document.querySelector('.tc-state').textContent.includes('Organizer ready'));};
 const ask=async(q)=>{await p.locator('.tc-panel textarea').fill(q);await p.locator('.tc-send').click();};
 const finish=async(message)=>{await p.waitForFunction(message=>document.querySelector('.tc-feed').innerText.includes(message),message);};
 await open();await ask('Please open project Operations');await finish('Opened project “Operations”');assert(await p.locator('.qt-project[data-project-name="Operations"]').evaluate(e=>e.open));
 await open();await ask('Could you open the scope of task Inventory review?');await finish('Opened saved Scope Brief');assert(await p.locator('#taskScope').evaluate(e=>e.open));assert.equal(await p.locator('#taskScope textarea[name=objective]').inputValue(),'Fictional inventory objective');await p.locator('#taskScope header button').click();
 await open();await ask('Open analysis of task Research scope');await finish('Opened Analysis view');assert.equal(await p.evaluate(()=>demo.lastRoute()),'analysis:'+T2+':false');
 await open();await ask('Open draft report for task Inventory review');await finish('Opened draft reports');assert.equal(await p.evaluate(()=>demo.lastRoute()),'draft:'+T1+':true');
 await open();await ask('Open final report for task Finished task');await finish('Opened final reports');assert.equal(await p.evaluate(()=>demo.lastRoute()),'final:'+T5+':true');
 await open();await ask('Open recheck history for task Inventory review');await finish('Opened Smart Recheck history');assert.equal(await p.evaluate(()=>demo.lastRoute()),'recheck:'+T1);await p.evaluate(()=>demo.clearViews());
 await open();await ask('Open conversation Standalone notes');await finish('Opened the saved conversation.');assert.equal(await p.evaluate(()=>demo.activeChat()),'chat-standalone-1');
 await open();await ask('Open final report for task Research scope');await finish('There is no approved final report');assert(await p.locator('.tc-panel').evaluate(e=>e.open));
 await ask('Open project OTHER-PROJECT-SECRET');await finish('No saved project has that exact name');assert.equal(f.writes.length,0);
 await ask('Create task "Expanded sample" category Business');await p.waitForSelector('dialog[data-assistant-task][open]');const form=p.locator('dialog[data-assistant-task]');await p.waitForFunction(()=>!document.querySelector('dialog[data-assistant-task] .qt-add').disabled);assert.equal(await form.locator('input[readonly]').inputValue(),'Expanded sample');assert(await form.locator('input[value=Business]').isChecked());assert.equal(f.writes.length,0);await form.locator('header button').click();await p.waitForFunction(()=>!document.querySelector('dialog[data-assistant-task][open]'));assert.equal(f.writes.length,0);
 await open();await ask('Create task "Expanded sample" category Business');await p.waitForSelector('dialog[data-assistant-task][open]');await p.waitForFunction(()=>!document.querySelector('dialog[data-assistant-task] .qt-add').disabled);await p.screenshot({path:path.join(root,'expanded-task-form-preview.png')});
 for(const [width,height] of [[320,560],[390,740],[900,380]]){await p.setViewportSize({width,height});await p.waitForTimeout(160);const r=await form.boundingBox();assert(r.x>=-1&&r.y>=-1&&r.x+r.width<=width+1&&r.y+r.height<=height+1,JSON.stringify(r));await form.locator('.qt-add').scrollIntoViewIfNeeded();assert(await form.locator('.qt-add').isVisible());}
 await p.setViewportSize({width:1280,height:820});await form.locator('.qt-add').click();await p.waitForFunction(()=>!document.querySelector('dialog[data-assistant-task][open]'));const saved=f.tasks.find(t=>t.name==='Expanded sample');assert(saved);await p.waitForFunction(id=>demo.activeChat()==='chat-'+id,saved.id);assert.equal(f.writes.length,1);
 await open();await p.evaluate(()=>demo.pinNeeded());await ask('Open final report for task Finished task');await finish('requires your Security PIN');assert(await p.locator('#texterPinOverlay').isVisible());assert(!await p.locator('.tc-panel').evaluate(e=>e.open));await p.locator('#texterPinOverlay').evaluate(e=>e.remove());
 await p.evaluate(()=>demo.role('client'));await p.evaluate(()=>demo.assistant.openChat());await p.waitForFunction(()=>document.querySelector('.tc-state').textContent.includes('AI replies unavailable'));await p.locator('.tc-panel textarea').fill('Open project Operations');assert(await p.locator('.tc-send').isDisabled());assert.equal(f.writes.length,1);
 assert(requests.every(r=>!r.body||r.route==='/api/workspace/copilot'||r.route==='/api/workspace/copilot/confirm'));assert.deepEqual(errors,[]);console.log('PASS: named project, real scope, analysis/draft/final/recheck navigation dispatch, standalone conversation, no missing-stage fallback, cross-account isolation, signed task form cancel and confirm, PIN handoff. No model calls or analysis submissions.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
