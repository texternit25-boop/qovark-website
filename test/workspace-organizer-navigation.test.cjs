const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../workspace-copilot.js'),'utf8');
const context=vm.createContext({});vm.runInContext(source.slice(source.indexOf('function namedWorkspaceTarget('),source.indexOf('  root.mountWorkspaceCopilot='))+';globalThis.parse=namedWorkspaceTarget;',context);
const parse=q=>JSON.parse(JSON.stringify(context.parse(q)));
test('explicit named workspace requests map to local allowlisted controls',()=>{
 assert.deepEqual(parse('Open project "Operations"'),{kind:'project',name:'Operations'});
 assert.deepEqual(parse('Show me conversation “Weekly report”'),{kind:'conversation',name:'Weekly report'});
 assert.deepEqual(parse('Open Scope Brief of task Inventory'),{kind:'task-stage',stage:'scope',name:'Inventory'});
 assert.deepEqual(parse('Open Deep Analysis for task Inventory'),{kind:'task-stage',stage:'analysis',name:'Inventory'});
 assert.deepEqual(parse('Open draft report for current task'),{kind:'task-stage',stage:'draft',name:'current task'});
 assert.deepEqual(parse('Open final report for task Inventory'),{kind:'task-stage',stage:'final',name:'Inventory'});
 assert.deepEqual(parse('Open recheck history of task Inventory'),{kind:'task-stage',stage:'recheck',name:'Inventory'});
 assert.deepEqual(parse('Open new task form'),{kind:'form',name:'task'});
});
test('processing and destructive requests are never mapped to local navigation actions',()=>{
 for(const q of ['Delete project Operations','Submit analysis for task Inventory','Approve final report for task Inventory','Export report Inventory','Change my PIN','Open scope','Open project','Create task Inventory','Open project '+('x'.repeat(101))])assert.equal(parse(q),null,q);
});
