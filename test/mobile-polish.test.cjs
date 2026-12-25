const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
test('phone drawer uses a single vertically scrolling container with stable, matched gutters',()=>{
 const css=read('workspace-tasks.css');
 const mobile=css.slice(css.lastIndexOf('/* Phone drawer:'));
 assert.match(mobile,/@media \(max-width:899px\)/);
 assert.match(mobile,/#historySidebar \.task-sidebar-scroll\s*\{[^}]*overflow-x:hidden!important;[^}]*overflow-y:auto!important;[^}]*scrollbar-gutter:auto/s);
 assert.match(mobile,/#historySidebar :is\(#chatHistoryList,#projectList\)\s*\{[^}]*padding-inline:0!important;[^}]*overflow:visible!important/s);
 assert.equal((mobile.match(/padding-inline:max\(var\(--task-phone-inset\)/g)||[]).length,2);
 assert.ok(css.includes('--project-ink:#89bfff')&&css.includes('body.light-theme #historySidebar'));
});
test('TEXTER phone intro keeps robot, title, description and action in explicit grid areas',()=>{
 const css=read('texter.css'), html=read('qovark-workspace.html'), js=read('texter.js');
 const mobile=css.slice(css.lastIndexOf('/* Phone Services:'));
 assert.match(mobile,/grid-template-areas:"eyebrow robot" "headline robot" "description description" "actions actions"/);
 assert.match(mobile,/\.tx-intro \.tx-robot \{\s*grid-area:robot;[\s\S]*?aspect-ratio:1;/);
 assert.match(mobile,/\.tx-intro-copy > p\s*\{\s*grid-area:description;/);
 assert.match(mobile,/\.tx-intro-actions \{grid-area:actions;width:100%/);
 assert.match(mobile,/\.tx-intro-actions button\s*\{[^}]*width:100%;[^}]*min-height:44px/s);
 assert.ok(css.includes("background:url('./texter.webp')")&&js.includes('tx-intro-copy')&&js.includes('tx-intro-actions'));
 assert.match(html,/texter\.css\?v=[^"\s]+/);assert.match(html,/workspace-tasks\.css\?v=[^"\s]+/);
});

test('Smart Recheck action and availability notice never share an inline row',()=>{
 const css=read('texter.css');
 assert.match(css,/#servicesView\[data-texter\] \.tx-intro-actions\s*\{[^}]*display:flex;flex-direction:column;[^}]*gap:10px/s);
 assert.match(css,/#servicesView\[data-texter\] \.tx-intro-actions > button\s*\{[^}]*flex:none;[^}]*max-width:100%;[^}]*margin:0;[^}]*white-space:normal/s);
 assert.match(css,/#servicesView\[data-texter\] \.tx-intro-actions > \.tx-availability\s*\{[^}]*display:block;[^}]*max-width:100%;[^}]*margin:0;[^}]*overflow-wrap:anywhere/s);
 assert.match(css,/\.tx-intro-actions \{grid-area:actions;width:100%;min-width:0;align-items:stretch\}/);
 assert.match(read('qovark-workspace.html'),/texter\.css\?v=20261225\.recheck-workspace-polish/);
});
