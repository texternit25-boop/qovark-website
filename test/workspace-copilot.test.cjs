const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
test('waveform opens TEXTER, existing settings retain automatic read-aloud',()=>{
 const html=read('qovark-workspace.html');
 assert.match(html,/id="speakToggle" title="Open TEXTER workspace copilot"/);
 assert.match(html,/workspaceCopilot.open\(\)/);
 assert.match(html,/autoSpeakOption.innerHTML=.*Automatically read Fast Chat replies aloud/);
 assert.match(html,/uid:\(\)=>organizerLocked\(\) \|\| \(texterSecurityScopes.deepWork && !texterSecurityPin\)/);
});
test('copilot module uses only explicit POST to the gated route, never task mutations',()=>{
 const js=read('workspace-copilot.js');new vm.Script(js);
 assert.equal((js.match(/method:'POST'/g)||[]).length,1);
 assert.match(js,/if\(!enabled\|\|busy\|\|!question\|\|!valid\(uid,version\)\)return/);
 assert.match(js,/api.request\('\/api\/workspace\/copilot'/);
 assert.match(js,/controller\?\.abort\(\)/);
 assert.match(js,/feed.replaceChildren\(\)/);
 assert.match(js,/owner!==api.uid\(\)/);
 assert.doesNotMatch(js,/\/api\/workspace\/tasks\/|\/api\/chat\/|localStorage/);
});
test('resilient boot runs before imports without referencing module-only bindings',()=>{
 const html=read('qovark-workspace.html');
 const boot=html.match(/<script id="texter-resilient-boot">([\s\S]*?)<\/script>/)?.[1];
 assert.ok(boot);
 assert.doesNotMatch(boot,/workspaceCopilot\s*=|mountWorkspaceCopilot\?\./);
 assert.equal((html.match(/workspaceCopilot=window\.mountWorkspaceCopilot/g)||[]).length,1);
 assert.match(html,/<script src="\.\/workspace-copilot\.js\?v=1"><\/script>[\s\S]*?workspaceCopilot=window\.mountWorkspaceCopilot/);
});
test('live states follow observed speech and request lifecycle, not a simulated timer',()=>{
 const js=read('workspace-copilot.js'),css=read('workspace-copilot.css'),html=read('qovark-workspace.html');new vm.Script(js);
 for(const s of ['listening','thinking','speaking','ready','unavailable'])assert.ok(js.includes("'"+s+"'"));
 assert.match(js,/if\(phase==='start'\)status\('Speaking…','speaking'\)/);
 assert.match(js,/else if\(phase==='idle'\)/);
 assert.match(js,/r\.onstart=\(\)=>\{if\(valid\(uid,e\)\)\{status\('Listening…','listening'\)/);
 assert.match(html,/dispatchEvent\(new CustomEvent\('qovark-copilot-speech-state',\{detail:\{state\}\}\)\)/);
 assert.match(js,/result.source==='workspace'\?'Ready · saved workspace data'/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
