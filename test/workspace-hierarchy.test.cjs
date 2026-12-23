const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const read=x=>fs.readFileSync(path.join(__dirname,'..',x),'utf8');
test('projects, unassigned tasks and conversations are distinct workspace sections; task workflow stays intact',()=>{
 const html=read('qovark-workspace.html'), component=read('workspace-tasks.js'),css=read('workspace-tasks.css');
 assert.ok(component.indexOf('aria-label="Projects"')<component.indexOf('aria-label="Tasks"'));
 assert.match(html,/id="taskArchive">[\s\S]*?<span>Conversations<\/span>/);
 assert.match(component,/rootNav\.className='qv-context-root'/);
 assert.match(component,/Move to project[\s\S]*?Delete task/);
 assert.match(component,/containers\.get\(projectFor\(task\)\?\.id\)\|\|list/);
 assert.match(component,/\[\.\.\.tasks,\.\.\.trashed\]\.some\(task=>task\.chat_id===id\)/);
 assert.match(component,/\['Chat','Scope','Analysis','Draft','Final'\]/);
 for(const name of ['project','tasks','chat'])assert.ok(css.includes('--'+name+'-line'));
 assert.match(css,/body\.light-theme #historySidebar[\s\S]*?--project-ink:#1956a1/);
});
test('the existing owner organizer produces project-only references without granting task access',()=>{
 const html=read('qovark-workspace.html');
 const a=html.indexOf('    const projectRows=Object.entries(entries)'),b=html.indexOf('    const search = workEl("workSearch")',a);
 const code=html.slice(a,b);
 const id='project:12345678-1234-4234-a234-123456789abc';
 const data={[id]:'Education','link:workspace-task:A':id,'link:workspace-task:B':'project:missing','link:chat:x':id,'draft:x':'ignored'};
 let result;
 vm.runInNewContext(code,{entries:data,w:{uid:'owner',status:'Projects synced'},taskSidebar:{setProjects(...args){result=JSON.parse(JSON.stringify(args))}}});
 assert.deepEqual(result,['owner',[{id,name:'Education'}],{A:id},'Projects synced']);
 assert.match(html,/taskSidebar\?\.ownsTask\?\.\(id,uid\)/);
 assert.ok(html.includes("['link:workspace-task:'+id]:project||null"));
 assert.ok(html.includes('Its conversation, reports, files and credit history stay saved.'));
});
