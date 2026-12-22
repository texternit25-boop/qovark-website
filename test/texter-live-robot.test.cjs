const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
test('TEXTER renders independent articulated layers in both existing robot containers',()=>{
 const js=read('texter.js'),css=read('texter.css'),html=read('qovark-workspace.html');
 assert.equal((js.match(/\$\{robotMarkup\}/g)||[]).length,2);
 for(const layer of ['stage','torso','arm-left','arm-right','head','blink'])assert.ok(js.includes('tx-robot-'+layer));
 assert.match(js,/tx-robot--live" aria-hidden="true"/);
 assert.match(css,/@supports \(clip-path:polygon/);
 assert.match(css,/background:url\('\.\/texter\.webp'\) no-repeat 0 0\/200% 200%/);
 assert.match(html,/texter\.css\?v=20261222\.phone-polish\.live/);
 assert.match(html,/texter\.js\?v=20261222\.retired-review\.live/);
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
