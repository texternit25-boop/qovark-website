const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
test('waveform opens TEXTER, existing settings retain automatic read-aloud',()=>{
 const html=read('qovark-workspace.html');
 assert.match(html,/id="speakToggle" title="Open TEXTER voice"/);
 assert.match(html,/workspaceCopilot.openVoice\(speakToggle\)/);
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
 assert.match(html,/<script src="\.\/workspace-copilot\.js\?v=5"><\/script>[\s\S]*?workspaceCopilot=window\.mountWorkspaceCopilot/);
});
test('live states follow observed speech and request lifecycle, not a simulated timer',()=>{
 const js=read('workspace-copilot.js'),css=read('workspace-copilot.css'),html=read('qovark-workspace.html');new vm.Script(js);
 for(const s of ['listening','thinking','speaking','ready','unavailable'])assert.ok(js.includes("'"+s+"'"));
 assert.match(js,/if\(phase==='start'\)status\('Speaking…','speaking'\)/);
 assert.match(js,/else if\(phase==='idle'\)/);
 assert.match(js,/r\.onstart=\(\)=>\{if\(valid\(uid,e\)&&recognition===r&&dialog\.open\)\{status\('Listening…','listening'\)/);
 assert.match(html,/dispatchEvent\(new CustomEvent\('qovark-copilot-speech-state',\{detail:\{state\}\}\)\)/);
 assert.match(js,/result.source==='workspace'\?'Ready · saved workspace data'/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});

test('adaptive composer, voice mode and minimized session retain explicit safety controls',()=>{
 const js=read('workspace-copilot.js'),css=read('workspace-copilot.css');
 assert.match(js,/send\.hidden=!input\.value\.trim\(\)\|\|!!recognition;mic\.hidden=!send\.hidden/);
 assert.match(js,/input\.addEventListener\('input',controls\)/);
 assert.match(js,/get\('\.tc-wave'\)\.onclick=.*enterVoice\(\)/);
 assert.match(js,/if\(greet&&enabled&&dialog\.open&&!busy\)speak\('Hello/);
 assert.match(js,/get\('\.tc-voice-send'\)\.onclick=submit/);
 assert.match(js,/r\.onresult=.*input\.value=event\.results/);
 assert.doesNotMatch(js,/r\.onresult=.*submit\(/);
 assert.match(js,/minimized=true;dialog\.close\(\);dock\.hidden=false/);
 assert.match(js,/if\(minimized&&owner===api\.uid\(\)&&owner\)/);
 assert.match(js,/\(dialog\.open\|\|minimized\)&&owner!==api\.uid\(\)/);
 assert.match(js,/haltRecognition\(\);stopVoice\(\);owner=null/);
 assert.match(css,/\.tc-panel\[data-mode=voice\].*footer\)\{display:none\}/);
 assert.match(css,/\.tc-orb span/);assert.match(css,/scrollbar-width:thin/);
});

test('chat conversation uses available space, avatar moves into header and resets on close',()=>{
 const js=read('workspace-copilot.js'),css=read('workspace-copilot.css');
 assert.doesNotMatch(js,/Workspace overview|tc-summary/);
 assert.match(js,/function setChatStarted\(started\)/);
 assert.match(js,/get\(started\?'\.tc-head-avatar-slot':'\.tc-intro-avatar-slot'\)\.append\(avatar\)/);
 assert.match(js,/if\(role==='user'&&dialog\.dataset\.chatStarted!=='true'\)setChatStarted\(true\)/);
 assert.match(js,/setChatStarted\(false\)/);
 assert.match(css,/\.tc-panel\[data-chat-started=true\].*\.tc-intro\)\{display:none\}/);
 assert.match(css,/\.tc-content\{flex:1;min-height:0;overflow:auto/);
});

test('workspace waveform enters voice directly and desktop TEXTER rail enters chat',()=>{
 const js=read('workspace-copilot.js'),css=read('workspace-copilot.css'),html=read('qovark-workspace.html');
 assert.match(html,/id="navTexterDesktop" aria-label="Open TEXTER assistant"/);
 assert.match(html,/workspaceCopilot\.openChat\(navTexterDesktop\)/);
 assert.match(js,/openVoice:trigger=>open\('voice',trigger\),openChat:trigger=>open\('chat',trigger\)/);
 assert.match(js,/clear\(\);owner=api\.uid\(\);if\(requestedVoice\)enterVoice\(false\)/);
 assert.match(js,/if\(voiceMode\)enterVoice\(\);else input\.focus\(\)/);
 assert.match(css,/#navTexterDesktop\{display:none!important}/);
 assert.match(css,/#appContent \.bottom-nav #navTexterDesktop\{display:flex!important;order:6!important;margin-top:auto!important/);
 assert.match(js,/min:icon\('<path d="M6 12h12"/);
 assert.match(css,/\.tc-dock \.tx-robot\{width:100%;transform:scaleX\(-1\)\}/);
 assert.match(css,/\.tc-avatar \.tx-robot\{width:100%;transform:none\}/);
 assert.match(css,/\.tc-rail-robot \.tx-robot\{width:100%;transform:none\}/);
 assert.match(css,/\.tc-panel textarea\{scrollbar-width:none;overflow-y:auto\}/);
});
