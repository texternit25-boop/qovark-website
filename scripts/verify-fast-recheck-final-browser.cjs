'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const backend=path.resolve(process.argv[2]||'');if(!process.argv[2]||!fs.existsSync(path.join(backend,'fast-recheck.js')))throw Error('Pass the matching local backend checkout path.');
const express=require(path.join(backend,'node_modules/express')),{register}=require(path.join(backend,'fast-recheck.js'));
const taskId='b1111111-1111-1111-1111-111111111111';
const originalFiles=[
 {id:'a1111111-1111-1111-1111-111111111111',label:'Quarterly-operations.txt',media_type:'text/plain',bytes:Buffer.from('# 2026 CURRENT SALES\nSales TZS 1200.\n# 2026 CURRENT OPERATING EXPENSES\nExpenses TZS 300.\n# 2025 HISTORICAL REVENUE\nRevenue TZS 800.\n# 2026 REVENUE\nRevenue TZS 1500; status not stated.\n# MARKETING\nCampaign visits increased by 12%.')},
 {id:'a2222222-2222-2222-2222-222222222222',label:'Supporting-inventory.csv',media_type:'text/csv',bytes:Buffer.from('Team,Delivered units,Period\nWholesale,120,Q1\nRetail,95,Q1')}
];
let files=[...originalFiles],revision=7,scopeFailure=true;
const task={id:taskId,chat_id:'chat',revision:7,name:'Quarterly operations',category:'Business'};
const brief={objective:'Compare current 2026 revenue and costs.',category:'Business',requirements:'Retain source references.',files:files.map(f=>f.label).join('\n'),output:'Report'};
const traces=[];
const db={from(table){const q={table,fields:'',eq:{}};return {select(fields){q.fields=fields;return this;},eq(k,v){q.eq[k]=v;return this;},async maybeSingle(){
 if(table==='workspace_tasks'){if(q.eq.user_id!=='A'||q.eq.id!==taskId)return {data:null};
  if(q.fields==='revision,stage,archived_at')return {data:{revision,stage:'chat'}};
  return {data:{id:taskId,revision,stage:'chat',category:'Business',attachments:files.map(({id,label,media_type})=>({id,label,media_type}))}};}
 assert.equal(table,'workspace_task_attachments');assert.equal(q.eq.task_id,taskId);const f=files.find(x=>x.id===q.eq.id);return {data:{payload:'\\x'+f.bytes.toString('hex')}};
}}}};
Object.assign(process.env,{QOVARK_WORKSPACE_MODE:'test',QOVARK_FAST_RECHECK_PREVIEW:'1',FIREBASE_PROJECT_ID:'qovark-api-test',SUPABASE_URL:'https://eznidqkbngwcemfxxsef.supabase.co'});for(const k of ['GEMINI_API_KEY','GROQ_API_KEY','OPENAI_API_KEY'])delete process.env[k];
(async()=>{
 const app=express(),web=path.join(__dirname,'..'),out=path.resolve(process.env.FR_PREVIEWS||path.join(require('node:os').tmpdir(),'qovark-fast-recheck-final-previews'));fs.mkdirSync(out,{recursive:true});
 app.use(express.json());app.use((req,res,next)=>{if(req.url.startsWith('/api/'))traces.push({p:req.url,method:req.method,body:req.body});next();});
 register(app,db,(req,res,next)=>{req.dbUser={id:req.headers.authorization};next();});
 app.post('/api/workspace/tasks/scope/generate',(req,res)=>res.json({id:taskId,revision,labels:files.map(f=>f.label),source:'fixture',brief,fastRecheckAvailable:true}));
 app.post('/api/workspace/tasks/scope',(req,res)=>{if(scopeFailure){scopeFailure=false;return res.status(409).json({error:'A selected original changed or cannot be read. Reinspect the file.',code:'FAST_RECHECK_SELECTION'});}return res.json({task:{...task,revision,scope_confirmed_at:'test-date',scope_brief:req.body.brief}});});
 const html=fs.readFileSync(path.join(web,'qovark-workspace.html'),'utf8'),css=['task-scope.css','fast-recheck.css'].map(f=>fs.readFileSync(path.join(web,f),'utf8')).join('\n');
 const styles=':root'+html.match(/:root\s*(\{[^}]+\})/)[1]+'\n'+css;
 app.get('/',(req,res)=>res.type('html').send('<html><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+styles+'body{background:#090d10;color:var(--text);font:14px system-ui}#appContent{min-height:100vh;padding:20px}#feed{display:flex;flex-direction:column}#inputArea{margin-top:20px}</style><main id="appContent"><strong style="color:var(--accent)">QOVARK · Tasks</strong><h1>Quarterly operations</h1><div id="feed"></div><div id="inputArea">Fast Chat</div></main></html>'));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const bundled=process.env.FR_CHROMIUM_MODULE?(await import(process.env.FR_CHROMIUM_MODULE)).default:null;
 const browser=await chromium.launch({headless:true,...(bundled?{executablePath:await bundled.executablePath(),args:bundled.args}:{})});
 try{
 for(const [width,height] of [[1440,900],[390,844],[320,560]]){
  files=[...originalFiles];revision=7;scopeFailure=true;
  const page=await browser.newPage({viewport:{width,height},colorScheme:'dark'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  for(const f of ['workspace-input-limits.js','scope-intake.js','fast-recheck.js','task-scope.js'])await page.addScriptTag({path:path.join(web,f)});
  await page.evaluate(({task})=>{
   window.user='A';window.trace=[];window.testTask=task;window.delaySuggestions=0;
   const api={uid:()=>window.user,active:()=>task.chat_id,busy:()=>false,turns:()=>[{sender:'user',text:'Compare current 2026 revenue and costs. I have provided everything.'}],feed:document.getElementById('feed'),hud(){},hide(){},resize(){},stop(){},speak(){},toast(){},
    request:async(p,opts)=>{const start=performance.now();const resp=await fetch(p,{...opts,headers:{Authorization:window.user,'Content-Type':'application/json'}});const data=await resp.json();if(p.includes('/suggestions?')&&window.delaySuggestions)await new Promise(r=>setTimeout(r,window.delaySuggestions));trace.push({p,opts,ms:performance.now()-start,status:resp.status});if(!resp.ok)throw Object.assign(Error(data.error),{status:resp.status,code:data.code,payload:data});return data;}}
   window.scope=mountTaskScope(api,t=>window.confirmed=t);scope.sync(task,'A');
  },{task});
  const open=async()=>{await page.getByRole('button',{name:'Create Scope Brief'}).click();await page.locator('#fastRecheck .fr-file').first().waitFor();};
  await open();
  const root=page.locator('#fastRecheck'),count=root.locator('.fr-count'),panel=root.locator('.fr-proposal'),suggest=root.locator('[data-suggest]'),undo=root.locator('[data-undo]'),note=root.locator('textarea'),go=root.locator('[data-continue]');
  const inv=root.locator('.fr-file').nth(1),sale=root.locator('.fr-row').filter({hasText:'2026 CURRENT SALES'}).locator('input');
  await sale.uncheck();await inv.getByRole('button',{name:'Exclude Supporting-inventory.csv'}).click();await inv.locator('.fr-fold').click();
  const manual=await count.textContent();assert.match(manual,/^4 of 8/);
  const find=async()=>{await suggest.click();await panel.getByText('Review matches',{exact:true}).waitFor();};
  await find();assert.equal(await count.textContent(),manual);assert.equal(await panel.locator('.fr-proposal-row').count(),3);
  const excluded=panel.locator('.fr-proposal-row').filter({hasText:'2026 CURRENT SALES'}),possible=panel.locator('.fr-proposal-row').filter({hasText:'2026 REVENUE'}),expense=panel.locator('.fr-proposal-row').filter({hasText:'2026 CURRENT OPERATING EXPENSES'});
  assert.equal(await excluded.locator('input').isChecked(),false);assert.equal(await possible.locator('input').isChecked(),false);assert.equal(await expense.locator('input').isChecked(),true);
  assert.match(await panel.innerText(),/outside the requested period/);assert.doesNotMatch(await panel.innerText(),/2025 HISTORICAL REVENUE/);
  await excluded.locator('summary').click();assert.equal(await excluded.locator('input').isChecked(),false);assert.match(await excluded.locator('.fr-reason').textContent(),/Related words.*revenue.*sales/i);
  const dimensions=await root.boundingBox();assert.ok(dimensions.x>=0&&dimensions.x+dimensions.width<=width+1&&dimensions.y>=0&&dimensions.y+dimensions.height<=height+1);assert.ok(await root.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await page.screenshot({path:path.join(out,width===1440?'Desktop-review.png':width===390?'Mobile-review.png':'Compact-review.png')});
  await panel.getByRole('button',{name:'Keep manual selections'}).click();assert.equal(await count.textContent(),manual);
  await find();await excluded.locator('input').check();await panel.getByRole('button',{name:'Add matches'}).click();
  assert.match(await count.textContent(),/^5 of 8/);assert.equal(await sale.isChecked(),true);assert.equal(await inv.locator('.fr-file-count').textContent(),'0 of 3 sections selected');
  if(width===390)await page.screenshot({path:path.join(out,'Mobile-added.png')});
  await undo.click();assert.equal(await count.textContent(),manual);assert.equal(await sale.isChecked(),false);assert.equal(await inv.locator('.fr-fold').getAttribute('aria-expanded'),'false');
  await find();await panel.getByRole('button',{name:'Replace selection'}).click();assert.match(await count.textContent(),/^1 of 8/);assert.equal(await sale.isChecked(),false);
  if(width===1440)await page.screenshot({path:path.join(out,'Desktop-replaced.png')});
  await undo.click();assert.equal(await count.textContent(),manual);
  // Undo is invalidated after either Add or Replace followed by a manual decision.
  await find();await excluded.locator('input').check();await panel.getByRole('button',{name:'Add matches'}).click();assert.equal(await undo.isVisible(),true);
  await sale.uncheck();assert.equal(await undo.isVisible(),false);await undo.evaluate(n=>n.click());assert.equal(await sale.isChecked(),false);assert.match(await count.textContent(),/^4 of 8/);
  await find();await panel.getByRole('button',{name:'Replace selection'}).click();assert.equal(await undo.isVisible(),true);
  await sale.check();assert.equal(await undo.isVisible(),false);await undo.evaluate(n=>n.click());assert.equal(await sale.isChecked(),true);assert.match(await count.textContent(),/^2 of 8/);
  // Reconstruct original manual choices for the remaining navigation checks.
  await root.locator('[data-all]').click();await sale.uncheck();await inv.getByRole('button',{name:'Exclude Supporting-inventory.csv'}).click();
  assert.equal(await count.textContent(),manual);
  // Even when suggestions were never requested for historical evidence, final
  // Scope confirms the actual chosen leaves and blocks saving until reviewed.
  await go.click();const scopeDialog=page.locator('#taskScope'),warning=scopeDialog.locator('.qs-period-review');
  await scopeDialog.locator('button[type=submit]').click();await warning.waitFor();
  assert.match(await warning.innerText(),/1 selected section appears outside/);assert.match(await warning.innerText(),/2025 HISTORICAL REVENUE/);assert.equal(await page.evaluate(()=>trace.some(x=>x.p.endsWith('/scope'))),false);
  assert.ok(await warning.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  assert.match(await warning.locator('li').first().innerText(),/2025 HISTORICAL REVENUE/);
  const actionBounds=await warning.locator('[data-period-continue]').boundingBox(),warningBounds=await warning.boundingBox();assert.ok(actionBounds.y+actionBounds.height<=warningBounds.y+warningBounds.height+1,'deliberate action must be fully visible');
  await page.screenshot({path:path.join(out,'Period-warning-'+width+'.png')});
  // Review returns to the exact selection, with no extra attachments.
  await warning.getByRole('button',{name:'Review selection'}).click();await root.waitFor();
  assert.equal(await count.textContent(),manual);
  const historical=root.locator('.fr-row').filter({hasText:'2025 HISTORICAL REVENUE'}).locator('input');
  await historical.uncheck();assert.match(await count.textContent(),/^3 of 8/);
  await go.click();await scopeDialog.locator('button[type=submit]').click();await warning.waitFor();
  assert.doesNotMatch(await warning.innerText(),/outside the requested period/);
  // A changed scope invalidates the previous warning decision; no stale approval.
  await scopeDialog.locator('[name=objective]').fill('Compare actual revenue and costs in 2025.');
  assert.equal(await warning.isVisible(),false);await scopeDialog.locator('button[type=submit]').click();await warning.waitFor();assert.match(await warning.innerText(),/outside the requested period/);
  await warning.getByRole('button',{name:'Review selection'}).click();await root.waitFor();
  await historical.check();await sale.uncheck();assert.equal(await count.textContent(),manual);
  // Restore the initial objective via scope editor and close without saving.
  await go.click();await scopeDialog.locator('[name=objective]').fill(brief.objective);await scopeDialog.getByRole('button',{name:'Close scope brief'}).click();await open();
  assert.equal(await count.textContent(),manual);
  // Optional focus keeps objective reporting period and returns a blocked file
  // match unchecked. Explicitly restore a single column, not the whole file.
  await note.fill('Delivered units');await find();assert.equal(await panel.locator('.fr-proposal-row').count(),1);const col=panel.locator('.fr-proposal-row').first();assert.match(await col.innerText(),/Excluded/);assert.equal(await col.locator('input').isChecked(),false);
  assert.equal(await panel.getByRole('button',{name:'Add matches'}).isDisabled(),true);
  await col.locator('input').check();await panel.getByRole('button',{name:'Add matches'}).click();assert.match(await inv.locator('.fr-file-count').textContent(),/^1 of 3/);
  await undo.click();assert.equal(await inv.locator('.fr-file-count').textContent(),'0 of 3 sections selected');
  // Delayed result from a previous note must not change current state.
  await page.evaluate(()=>window.delaySuggestions=500);await note.fill('Revenue');await suggest.click();await note.fill('Costs');await page.waitForTimeout(650);assert.equal(await panel.isVisible(),false);assert.equal(await count.textContent(),manual);await page.evaluate(()=>window.delaySuggestions=0);
  // Reopen same revision. Existing explicit exclusions remain.
  await root.locator('[data-close]').click();await page.evaluate(()=>{scope.sync(null,'A');scope.sync(window.testTask,'A');});await open();assert.equal(await count.textContent(),manual);await note.fill('');await find();assert.equal(await excluded.locator('input').isChecked(),false);await panel.getByRole('button',{name:'Keep manual selections'}).click();
  // Revision advances with SAME files. Fresh inspection retains choices.
  await root.locator('[data-close]').click();revision=8;await page.evaluate(()=>{scope.sync(null,'A');window.testTask={...window.testTask,revision:8};scope.sync(window.testTask,'A');});await open();assert.equal(await count.textContent(),manual);await find();assert.equal(await excluded.locator('input').isChecked(),false);await panel.getByRole('button',{name:'Keep manual selections'}).click();
  // Changed source containing explicit section exclusions is held out in full;
  // new document also starts unselected. No stale hash can become selected.
  await root.locator('[data-close]').click();revision=9;files=[{...originalFiles[0],bytes:Buffer.concat([originalFiles[0].bytes,Buffer.from('\nAdditional note.')])},originalFiles[1]];
  await page.evaluate(()=>{scope.sync(null,'A');window.testTask={...window.testTask,revision:9};scope.sync(window.testTask,'A');});
  await open();assert.equal(await count.textContent(),'0 of 8 sections selected');await note.fill('Costs');await find();assert.equal(await panel.locator('input').first().isChecked(),false);
  await panel.locator('input').first().check();await panel.getByRole('button',{name:'Replace selection'}).click();assert.match(await count.textContent(),/^1 of 8/);
  await go.click();await page.locator('#taskScope').waitFor();
  await page.locator('#taskScope [name=objective]').fill('Historical costs in 2025');
  await page.locator('#taskScope button[type=submit]').click();await page.locator('#taskScope .qs-period-review').waitFor();
  assert.match(await page.locator('#taskScope .qs-period-review').innerText(),/outside the requested period/);
  assert.equal(await page.evaluate(()=>trace.some(x=>x.p.endsWith('/scope'))),false);
  assert.equal(await page.locator('#taskScope button[type=submit]').isVisible(),false);
  await page.locator('#taskScope [data-period-continue]').click();
  await page.locator('#taskScope [role=status]').getByText('A selected original changed or cannot be read. Reinspect the file. Your edits are still here.').waitFor();
  assert.equal(await page.locator('#taskScope [name=objective]').inputValue(),'Historical costs in 2025');
  assert.equal(await page.evaluate(()=>!!window.confirmed),false);
  await page.locator('#taskScope button[type=submit]').click();await page.locator('#taskScope .qs-period-review').waitFor();
  await page.locator('#taskScope [data-period-continue]').click();await page.waitForFunction(()=>!!window.confirmed);
  const attempts=await page.evaluate(()=>trace.filter(t=>t.p.endsWith('/scope')).map(t=>({status:t.status,body:JSON.parse(t.opts.body)})));
  assert.deepEqual(attempts.map(x=>x.status),[409,200]);assert.deepEqual(attempts[0].body,attempts[1].body);
  const sent=await page.evaluate(()=>JSON.parse(trace.find(t=>t.p.endsWith('/scope')).opts.body));assert.equal(sent.fastRecheckSelection.sources.length,1);assert.equal(sent.fastRecheckSelection.sources[0].sectionIds.length,1);assert.doesNotMatch(JSON.stringify(sent.fastRecheckSelection),/reason|suggest|fileName|Costs/);
  assert.equal(sent.revision,9);assert.match(sent.brief.requirements,/Costs/);
  const requests=await page.evaluate(()=>trace.filter(x=>x.p.includes('/suggestions?')).map(x=>Math.round(x.ms)));assert.deepEqual(errors,[]);
  console.log(width+' × '+height+' local API: validation error/preserved edits, period warning, stale Undo, exclusions and revisions passed',JSON.stringify(requests));await page.close();
 }
 assert.equal(traces.some(t=>t.p.includes('/analysis')),false);console.log('All viewports: no analysis endpoint, provider or credit call.');
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exit(1)});
