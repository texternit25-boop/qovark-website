'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {inspect,draft}=require('../task-scope');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
test('acknowledgment never becomes a scope requirement and explicit action needs objective',()=>{
 const turns=[{sender:'user',text:'Analyze the attached CSV. Calculate total units and list both item counts. Expected output: plain text report. [file attached: sample.csv]'},{sender:'ai',text:'Do you have anything else?'},{sender:'user',text:'yes i have finished'}];
 const info=inspect(turns);
 assert.equal(info.complete,true);
 assert.equal(draft({category:'Other'},info).requirements,'Calculate total units and list both item counts.');
 assert.equal(inspect([{sender:'user',text:'yes i have finished'}]).goal,'');
 const js=read('task-scope.js');assert.match(js,/create\.hidden=!confirmed&&!info\.goal/);assert.match(js,/JSON\.stringify\(\{id:task\.id,ready:true\}\)/);
});
test('Analysis milestone sends actionable rather than review-only intent for a confirmed new task',()=>{
 const branch=read('workspace-tasks.js').match(/else if\(name==='Analysis'\)[^;]+;/)?.[0];assert.ok(branch);
 function review(task){let result;vm.runInNewContext('(function(name){if(false){} '+branch+'})("Analysis");',{task,api:{analysis:{open:(t,opt)=>result=opt.review}}});return result;}
 assert.equal(review({draft_count:0,analysis_pending:false,final_count:0,completed:false}),false);
 for(const field of ['draft_count','analysis_pending','final_count','completed']) assert.equal(review({[field]:1}),true);
});
