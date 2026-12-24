// Offline browser regression using production markup and fictional server responses.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),fixture=path.join(root,'beta-usage-local-preview.html');
const html=fs.readFileSync(path.join(root,'qovark-workspace.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<base[^>]*>/gi,'');
const fixtureScript=`<script src="./workspace-beta-usage.js"></script><script src="./workspace-copilot.js"></script><script src="./task-analysis.js"></script><script>
const closed={enabled:false,processing_enabled:false,cohort:null,planned_chat_daily:4,planned_analysis_weekly:2};
const active={enabled:true,processing_enabled:true,cohort:'tester',chat_limit:4,chat_remaining:3,chat_reset:new Date(new Date().setUTCHours(24,0,0,0)).toISOString(),analysis_limit:2,analysis_remaining:1,analysis_reset:new Date(Date.UTC(new Date().getUTCFullYear(),new Date().getUTCMonth(),new Date().getUTCDate()+((8-new Date().getUTCDay())%7||7))).toISOString(),wallet_available:1,wallet_reserved:0};
let uid='fictional-a', role='client',usage=closed,watchers=[],postCalls=[],getCalls=[],pendingProfile=null;
window.qvDemo={};
const request=async(path,options={})=>{
 if(!uid)throw Error('signed out');
 const identity=uid,person=role;
 if(options.method==='POST'){postCalls.push({path,body:typeof options.body==='string'?JSON.parse(options.body):Object.fromEntries(options.body)});if(path.endsWith('/copilot'))return {answer:'Fictional saved task status.',source:'workspace'};return {analysis:{document_id:'fictional-doc'}};}
 getCalls.push(path);
 if(path==='/api/user/profile'){if(pendingProfile)await pendingProfile;return {firebase_uid:identity,role:person};}
 if(path==='/api/workspace/beta/usage')return usage;
 if(path==='/api/workspace/copilot')return {enabled:usage.processing_enabled===true};
 if(path.endsWith('/analysis'))return {analysis:[],files:['inventory.csv'],creditUnits:1,creditMode:'production-beta',processingAllowed:usage.processing_enabled===true};
 throw Error('Unexpected fixture route '+path);
};
const observeIdentity=cb=>{watchers.push(cb);cb(uid?{uid}:null);};
const quota=window.mountQovarkBetaUsage({uid:()=>uid,request,observeIdentity});
const assistant=window.mountWorkspaceCopilot({uid:()=>uid,request,observeIdentity,quota,navigate:()=>true,speak:async()=>{},stop:()=>{},trigger:document.getElementById('speakToggle')});
window.mountWorkspaceUpload=()=>()=>{};
const analysis=window.mountTaskAnalysis({uid:()=>uid,request,quota,processing:false,back:()=>{},open:fn=>{document.getElementById('taskAnalysisPage').classList.add('active');return fn();},pages:()=>{}});
window.qvDemo={quota,assistant,analysis,postCalls,getCalls,closed,active,
 async state(nextRole,nextUsage){role=nextRole;usage=nextUsage;await quota.refresh(true);},
 async account(id,nextRole,nextUsage){uid=id;role=nextRole;usage=nextUsage;watchers.forEach(fn=>fn(uid?{uid}:null));await quota.refresh(true);},
 async delayedSwitch(){let release;pendingProfile=new Promise(r=>release=r);const old=quota.refresh();await Promise.resolve();uid='fictional-b';role='client';usage=closed;pendingProfile=null;watchers.forEach(fn=>fn({uid}));release();await old;await quota.refresh(true);},
 profile(open=true){document.getElementById('accountProfileOverlay').classList.toggle('active',open);},
 sampleTask(){return analysis.open({id:'fictional-task',name:'Sample inventory',scope_brief:{objective:'Analyze attached CSV.',requirements:'List both item counts and total units.',output:'plain text report.',files:'inventory.csv'},category:'Other'});}};
document.getElementById('accountProfileName').textContent='Sample account';
document.getElementById('accountProfileEmail').textContent='preview@example.com';
document.getElementById('accountBtn').onclick=()=>qvDemo.profile(true);
document.getElementById('accountProfileBackBtn').onclick=()=>qvDemo.profile(false);
document.getElementById('welcomeCard').hidden=true;
document.querySelectorAll('.bu-eyebrow').forEach(el=>el.textContent='FICTIONAL PREVIEW · NO LIVE AI');
</script>`;
fs.writeFileSync(fixture,html.replace('</body>',fixtureScript+'</body>'));
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1280,height:850}});
 await page.route(/^https?:\/\//,r=>r.abort());const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Page error:',e.message)});
 await page.goto('file://'+fixture);await page.waitForFunction(()=>window.qvDemo?.quota?.state().kind==='locked');
 assert.match(await page.locator('.bu-account').innerText(),/Planned daily limit/);
 assert.equal(await page.locator('#actionBtn').getAttribute('aria-disabled'),'true');
 await page.locator('#actionBtn').click({force:true});await page.waitForFunction(()=>document.querySelector('.bu-dialog').open);
 assert.equal(await page.evaluate(()=>qvDemo.postCalls.length),0);await page.locator('.bu-dialog [data-bu-close]').first().click();
 await page.evaluate(()=>qvDemo.profile(true));await page.locator('.bu-account [data-bu-open]').click();await page.waitForFunction(()=>document.querySelector('.bu-dialog').open);
 let checks=0;
 for(const theme of ['dark','light'])for(const [width,height] of [[320,620],[360,640],[390,740],[430,900],[768,600],[1280,850],[900,380]]){
  await page.setViewportSize({width,height});await page.evaluate(theme=>{document.body.classList.toggle('light-theme',theme==='light');document.body.classList.toggle('dark-theme',theme==='dark')},theme);
  const bounds=await page.evaluate(()=>{const d=document.querySelector('.bu-dialog'),b=d.getBoundingClientRect(),sc=d.querySelector('.bu-scroll'),f=d.querySelector('footer').getBoundingClientRect(),a=document.querySelector('.bu-account');return {x:b.x,y:b.y,r:b.right,b:b.bottom,sw:sc.scrollWidth,cw:sc.clientWidth,footer:f.bottom,account:a.scrollWidth,accountClient:a.clientWidth,w:innerWidth,h:innerHeight};});
  assert(bounds.x>=-1&&bounds.y>=-1&&bounds.r<=bounds.w+1&&bounds.b<=bounds.h+1,JSON.stringify(bounds));
  assert(bounds.sw<=bounds.cw+1&&bounds.account<=bounds.accountClient+1&&bounds.footer<=bounds.h+1,JSON.stringify(bounds));checks++;
 }
 await page.setViewportSize({width:1280,height:850});await page.evaluate(()=>(document.body.classList.remove('light-theme'),document.body.classList.add('dark-theme')));
 await page.screenshot({path:path.join(root,'premium-usage-locked.png')});
 await page.locator('.bu-dialog [data-bu-close]').first().click();
 await page.evaluate(()=>qvDemo.state('client',qvDemo.active));
 await page.waitForFunction(()=>qvDemo.quota.state().kind==='tester');
 assert.match(await page.locator('.bu-account').innerText(),/3 \/ 4/);assert.match(await page.locator('.bu-account').innerText(),/1 used/);
 await page.screenshot({path:path.join(root,'premium-account-preview.png')});
 await page.locator('.bu-account [data-bu-open]').click();await page.waitForFunction(()=>document.querySelector('.bu-dialog').open);
 await page.setViewportSize({width:390,height:740});await page.screenshot({path:path.join(root,'premium-usage-mobile.png')});await page.locator('.bu-dialog [data-bu-close]').first().click();
 await page.evaluate(()=>qvDemo.profile(false));
 await page.evaluate(()=>qvDemo.state('client',qvDemo.closed));
 for(const theme of ['dark','light'])for(const [width,height] of [[320,620],[390,740],[768,600],[1280,850]]){
  await page.setViewportSize({width,height});await page.evaluate(theme=>{document.body.classList.toggle('light-theme',theme==='light');document.body.classList.toggle('dark-theme',theme==='dark')},theme);
  const b=await page.evaluate(()=>{const rect=s=>document.querySelector(s).getBoundingClientRect(),input=rect('#inputArea'),box=rect('.input-box'),note=rect('.bu-composer-note'),act=rect('#actionBtn'),t=rect('#userInput');return {input:input.toJSON(),box:box.toJSON(),note:note.toJSON(),act:act.toJSON(),text:t.toJSON(),w:innerWidth,h:innerHeight};});
  assert(b.box.width>0&&b.box.height>0&&b.box.left>=-1&&b.box.right<=b.w+1&&b.box.bottom<=b.h+1,JSON.stringify(b));
  assert(b.note.bottom<=b.box.top+1&&b.text.right<=b.act.left+1,JSON.stringify(b));checks++;
 }
 await page.setViewportSize({width:390,height:740});await page.evaluate(()=>{document.body.classList.remove('light-theme');document.body.classList.add('dark-theme')});
 await page.screenshot({path:path.join(root,'premium-locked-composer.png')});
 // Verify zero reply allowance blocks new model questions but not deterministic questions or navigation.
 await page.evaluate(()=>qvDemo.state('client',{...qvDemo.active,chat_remaining:0}));
 await page.evaluate(()=>qvDemo.assistant.openChat());await page.waitForFunction(()=>document.querySelector('.tc-panel .tc-state').textContent==='Ready');
 await page.locator('.tc-panel textarea').fill('Explain more');assert(await page.locator('.tc-send').isDisabled());
 await page.locator('.tc-panel textarea').fill('Which task should I work on next?');assert(!await page.locator('.tc-send').isDisabled());
 await page.locator('.tc-send').click();await page.waitForFunction(()=>qvDemo.postCalls.length===1);
 assert.match(await page.evaluate(()=>qvDemo.postCalls[0].body.clientRequestId),/^[0-9a-f-]{36}$/);
 await page.evaluate(()=>qvDemo.assistant.close());
 // No available wallet should block even after a correct scope. The saved scope remains readable.
 await page.evaluate(()=>qvDemo.state('client',{...qvDemo.active,analysis_remaining:0,wallet_available:0,wallet_reserved:1}));
 await page.evaluate(()=>qvDemo.sampleTask());assert(await page.locator('.qa-task-pane button[type=submit]').isDisabled());
 assert.match(await page.locator('.qa-task-pane').innerText(),/Weekly analysis allowance used/);
 await page.evaluate(()=>qvDemo.analysis.close());
 await page.evaluate(()=>qvDemo.state('client',{...qvDemo.active,analysis_remaining:2,wallet_available:null,wallet_reserved:null}));
 await page.evaluate(()=>qvDemo.sampleTask());assert(!await page.locator('.qa-task-pane button[type=submit]').isDisabled());
 await page.evaluate(()=>qvDemo.analysis.close());
 await page.evaluate(()=>qvDemo.delayedSwitch());assert.equal(await page.evaluate(()=>qvDemo.quota.state().kind),'locked');assert.equal(await page.evaluate(()=>qvDemo.quota.state().reply),null);
 // Admin role verified separately; beta badges do not restrict the existing admin lane.
 await page.evaluate(()=>qvDemo.account('admin-fixture','admin',qvDemo.closed));assert.equal(await page.evaluate(()=>qvDemo.quota.state().kind),'admin');assert.equal(await page.locator('#actionBtn').getAttribute('data-bu-locked'),null);
 await page.evaluate(()=>qvDemo.account(null,'client',qvDemo.closed));assert.equal(await page.evaluate(()=>qvDemo.quota.state().kind),'guest');assert(await page.locator('.bu-account').isHidden());
 assert.deepEqual(errors,[]);await browser.close();console.log('PASS '+checks+' responsive theme checks; verified closed/active/exhausted/administrator/signed-out states, account-switch fencing, deterministic TEXTER, and task credit gating.');
})().catch(e=>{console.error(e);process.exit(1);});
