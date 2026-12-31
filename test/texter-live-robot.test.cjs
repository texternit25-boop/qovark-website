const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
test('Smart Recheck uses the lens while TEXTER retains the original articulated robot',()=>{
 const js=read('texter.js'),assistant=read('workspace-copilot.js'),css=read('texter.css'),html=read('qovark-workspace.html');
 assert.equal((js.match(/\$\{reviewMark\}/g)||[]).length,2);
 assert.match(js,/class="qv-recheck-mark" src="\.\/smart-recheck\.svg"/);
 assert.doesNotMatch(js,/\$\{robotMarkup\}/);
 for(const layer of ['stage','torso','arm-left','arm-right','head','blink'])assert.ok(assistant.includes('tx-robot-'+layer));
 assert.match(assistant,/tx-robot--live" aria-hidden="true"/);
 assert.match(css,/@supports \(clip-path:polygon/);
 assert.match(css,/background:url\('\.\/texter\.webp'\) no-repeat 0 0\/200% 200%/);
 assert.match(html,/texter\.css\?v=[^"\s]+/);
 assert.match(html,/texter\.js\?v=20261231\.main-visual1/);
});

test('live motion is decorative, controlled by existing states, and respects visibility and reduced motion',()=>{
 const css=read('texter.css'),js=read('texter.js');
 for(const key of ['float','head','arm-left','arm-right','blink','focus','nod','complete','acknowledge'])assert.ok(css.includes('@keyframes tx-mascot-'+key),key);
 assert.match(css,/#servicesView\[data-texter\]\.active \.tx-robot--live/);
 assert.match(css,/\.tx-panel\[open\] \.tx-robot--live/);
 assert.match(css,/\.tx-panel\[open\]\[data-state=stopped\][\s\S]*?animation-play-state:paused/);
 assert.match(css,/data-state=complete\] \.tx-robot-stage \{animation:tx-mascot-complete/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)[\s\S]*?display:none!important/);
 assert.match(js,/root\.dataset\.state=done\?'complete':failed\|\|cancelled\?'stopped':\(stage\|\|'queued'\)/);
});

test('Smart Recheck uses an owner-scoped nonmodal dock and keeps its saved context when navigating',()=>{
 const js=read('texter.js'),css=read('workspace-final-polish.css'),html=read('qovark-workspace.html'),reports=read('workspace-reports.js'),assistant=read('workspace-copilot.js');
 assert.match(js,/root\.show\(\)/);
 assert.doesNotMatch(js,/root\.showModal\(/);
 assert.match(js,/owner===api\.uid\(\) && api\.allowed\?\.\(\)!==false && root\.open/);
 assert.match(js,/if\(root\.open&&\(!owner\|\|owner!==api\.uid\(\)\|\|api\.allowed\?\.\(\)===false\)\)close\(\)/);
 assert.match(js,/open\(context,check\.id,root\.dataset\.minimized==='true'\)/);
 assert.match(js,/api\.suppressAssistant\?\.\(\)/);
 assert.match(assistant,/matches\('\[data-smart-recheck\],\[data-scope-dock\]'\)\)return/);
 assert.doesNotMatch(reports,/function leaveReader\(\) \{\s*api\.texter\?\.close/);
 assert.match(reports,/ctx\.task_id!==state\.id\|\|ctx\.version!==state\.version/);
 assert.match(css,/\[data-smart-recheck="expanded"\].*?--sr-reserve:clamp/);
 assert.match(html,/suppressAssistant:\(\)=>workspaceCopilot\?\.suppress\?\.\(\)/);
 assert.match(js,/Smart Recheck/);
});

test('minimized Smart Recheck shares workflow row, hides close and retains restore',()=>{
 const css=read('workspace-final-polish.css');
 assert.match(css,/\[data-minimized="true"\] \[data-close\]\{display:none!important\}/);
 assert.match(css,/\.has-task-workflow\[data-smart-recheck="minimized"\]:not\(\[data-qv-browsing\]\) \.task-progress\{right:var\(--sr-mini-width\)!important/);
 assert.match(css,/\.task-progress-summary\{width:calc\(100% - var\(--sr-mini-width\) \+ 6px\)/);
});

test('phone Smart Recheck cannot minimize and restores after viewport transition',()=>{
 const js=read('texter.js'),css=read('workspace-final-polish.css');
 assert.match(js,/minimized=Boolean\(minimized\)&&!phoneMode\.matches/);
 assert.match(js,/phoneMode\.addEventListener\('change'.*?setMinimized\(false\)/);
 assert.match(css,/#appContent .tx-panel \[data-minimize\]\{display:none!important\}/);
});
