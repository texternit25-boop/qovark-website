const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../workspace-tasks.js'),'utf8');
const helper=source.slice(source.indexOf('function qovarkProjectRemoval('),source.indexOf('// Conversation actions'));
const context=vm.createContext({});vm.runInContext(helper+';globalThis.remove=qovarkProjectRemoval;',context);
const id='project:10000000-0000-4000-8000-000000000001',other='project:10000000-0000-4000-8000-000000000002';
test('removing project unlinks all matching references but never removes saved task or draft data',()=>{
 const entries={[id]:'Roadmap',[other]:'Other','link:workspace-task:a':id,'link:chat:b':id,'link:workspace-task:c':other,'draft:secret':id,'task:record':'chat','alias:chat':'conversation'};
 const before=structuredClone(entries),result=context.remove(entries,id,'Roadmap');
 assert.deepEqual(JSON.parse(JSON.stringify(result)),{[other]:'Other','link:workspace-task:c':other,'draft:secret':id,'task:record':'chat','alias:chat':'conversation'});assert.deepEqual(entries,before);
});
test('stale project names, malformed identifiers and missing projects cannot delete anything',()=>{
 const entries={[id]:'Current','link:workspace-task:a':id};assert.equal(context.remove(entries,id,'Previous'),null);assert.equal(context.remove(entries,'workspace-task:a','Current'),null);assert.equal(context.remove(entries,other,'Current'),null);assert.equal(context.remove(null,id,'Current'),null);
});
