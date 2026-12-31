const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
test('waveform opens TEXTER, existing settings retain automatic read-aloud',()=>{
 const html=read('qovark-workspace.html');
 assert.match(html,/id="speakToggle" title="Open TEXTER voice"/);
 assert.match(html,/workspaceCopilot.openVoice\(speakToggle\)/);
 assert.match(html,/autoSpeakOption.innerHTML=.*Automatically read Fast Chat replies aloud/);
 assert.match(html,/uid:\(\)=>organizerLocked\(\) \|\| \(texterSecurityScopes.deepWork && !texterSecurityPin\)/);
});
test('copilot module uses only explicit POST to gated local ask, confirmation, and opt-in model routes, never direct task mutations',()=>{
 const js=read('workspace-copilot.js');new vm.Script(js);
 assert.equal((js.match(/method:'POST'/g)||[]).length,3);
 assert.match(js,/\/api\/workspace\/copilot\/understanding.*testDataConfirmed:true/);
 assert.match(js,/\/api\/workspace\/copilot\/confirm.*confirmed:true/);
 assert.match(js,/yes\.onclick=\(\)=>confirmProposal\(p\)/);
 assert.match(js,/if\(busy\|\|!question\|\|!valid\(uid,version\)\)return/); assert.match(js,/if\(!enabled\)return/);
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
 assert.match(html,/<script src="\.\/workspace-copilot\.js\?v=20261231\.main-visual1"><\/script>[\s\S]*?workspaceCopilot=window\.mountWorkspaceCopilot/);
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
 assert.match(css,/\.tc-panel textarea\{scrollbar-width:none;overflow-y:auto;max-height:132px\}/);
});

test('minimized dock remains above ordinary views, fades chat and respects settings',()=>{
 const js=read('workspace-copilot.js'),css=read('workspace-copilot.css'),html=read('qovark-workspace.html');
 assert.match(js,/railEntry\?\.classList\.toggle\('tc-rail-docked',minimized\)/);
 assert.match(js,/innerHeight-ar\.bottom\+\(ar\.height-size\)\/2\+\(phone\?10:18\)/);
 assert.match(js,/innerHeight-ar\.top\+\(phone\?8:22\)/);
 assert.match(js,/fadeHost\.append\(fade\)/);
 assert.match(js,/fade\.style\.clipPath='inset\('/);
 assert.match(css,/\.tc-dock-fade\{position:absolute;[^}]*z-index:5199/);
 assert.match(css,/#historyOverlay\.open\) :is\(\.tc-dock,\.tc-dock-fade\)\{visibility:hidden!important/);
 assert.match(css,/\.tc-dock\{z-index:110500/);
 assert.match(css,/\.tc-dock-fade\{[^\n]+pointer-events:none/);
 assert.match(css,/body:has\(#settingsPanel\.open/);
 assert.match(css,/#navTexterDesktop\.tc-rail-docked\{visibility:hidden!important/);
 assert.match(js,/if\(enabled\)\{railAvailability\('live',uid\)/);
 assert.match(html,/class="tc-rail-live-dot"/);
 assert.match(js,/input\.style\.height=Math\.min\(132,Math\.max\(42,input\.scrollHeight\)\)/);
});

test('service view suppresses the duplicate dock; mascot uses clean live silhouette layers',()=>{
 const css=read('workspace-copilot.css'),art=read('texter.css');
 assert.match(css,/body:has\([^\n]+#servicesView\.active[^\n]+\.tc-dock-fade/);
 for(const part of ['head','torso','arm-left','arm-right'])assert.match(art,new RegExp('\\.tx-robot-'+part+'\\{clip-path:polygon'));
 assert.match(art,/\.tx-robot-layer\{image-rendering:auto;filter:none/);
 assert.match(art,/\.tx-robot--live\{background:url\('\.\/texter\.webp'\)[^\n]+clip-path:polygon/);
});

test('Fast Chat unified composer retains attachment and adaptive control bindings',()=>{
 const html=read('qovark-workspace.html'),css=read('workspace-final-polish.css'),js=read('workspace-copilot.js');
 const composer=html.match(/<div class="input-area" id="inputArea">[\s\S]*?<!-- DEEP WORK PAGE/)?.[0];assert.ok(composer);
 assert.match(composer,/<div class="input-box">[\s\S]*?id="attachmentPreview"[\s\S]*?id="plusBtn"[\s\S]*?id="userInput"[\s\S]*?id="speakToggle"[\s\S]*?id="actionBtn"/);
 assert.match(composer,/<path d="M3 10v4m4-8v12/);assert.match(composer,/aria-label="Dictate message"/);
 assert.match(html,/actionBtn\.setAttribute\('aria-label','Send message'\)/);
 assert.match(html,/actionBtn\.setAttribute\('aria-label','Stop recording'\)/);
 assert.match(html,/plusBtn\?\.addEventListener\('click', \(\) => openSheet\("bottomSheet", "sheetOverlay"\)\)/);
 assert.match(css,/grid-template-columns:40px minmax\(0,1fr\) auto!important/);
 assert.match(css,/#appContent #inputArea #plusBtn\{\s*grid-column:1!important;grid-row:2!important/);
 assert.match(css,/#appContent #inputArea #actionBtn\.send-mode/);
 assert.match(html,/function resizeFastChatComposer\(/);
 assert.doesNotMatch(js,/class="tc-brand-dot"/);
 assert.match(html,/class="tc-rail-live-dot"/);
});

test('workspace search stays mounted and filters without rebuilding each keystroke',()=>{
 const html=read('qovark-workspace.html'),css=read('workspace-tasks.css');
 assert.match(html,/<div class="task-search" role="search">[\s\S]*?id="workSearch"[\s\S]*?id="workSearchClear"[\s\S]*?<\/div>\s*<div class="task-sidebar-scroll">/);
 assert.match(html,/event=>\{if\(!event\.isComposing\)applyWorkspaceSearch\(\);\}/);
 assert.match(html,/addEventListener\("compositionend",applyWorkspaceSearch\)/);
 assert.match(html,/clearTimeout\(workspaceSearchTimer\)/);
 assert.match(html,/setTimeout\(\(\)=>\{if\(currentWork\(ownerAtSearch\)\)refreshWork\(ownerAtSearch\);\},140\)/);
 assert.match(css,/#historySidebar > \.task-search\{\s*flex:0 0 auto/);
});
test('Voice Settings has a real device default, named voices, and explicit preview',()=>{
 const html=read('qovark-workspace.html');const modal=html.match(/<div class="voice-modal-overlay" id="voiceModalOverlay"[\s\S]*?<!-- SETTINGS PANEL -->/)?.[0];assert.ok(modal);
 assert.match(modal,/<option value="">Device default<\/option>/);
 assert.match(modal,/id="voicePreviewBtn"/);assert.match(modal,/id="voiceMoreBtn"/);
 assert.doesNotMatch(modal,/preset-btn|voiceSpeedSlider|voicePitchSlider|voicePickerOverlay/);
 assert.match(html,/const chosen=selectedVoiceId\?voices\.find/);
 assert.match(html,/if\(chosen\)utterance\.voice=chosen/);
 assert.match(html,/localStorage\.setItem\(voicePreferenceKey,preferredVoiceId\)/);
 const helpers=html.slice(html.indexOf('  function voiceLanguageLabel('),html.indexOf('  function renderDeviceVoiceChoices('));
 const sandbox={navigator:{language:'en-US'},Intl,candidateLanguage:'en',preferredVoiceId:''};vm.createContext(sandbox);
 vm.runInContext(helpers,sandbox);
 const choices=sandbox.makeVoiceChoices([{name:'Microsoft Ava Online (Natural) - English',lang:'en-US',voiceURI:'ava-online',localService:false},{name:'Microsoft Ava',lang:'en-US',voiceURI:'ava-local',localService:true},{name:'Google English',lang:'en-US',voiceURI:'google'}]);
 assert.equal(choices.length,2);assert.equal(choices[0].name,'Ava');assert.equal(choices[0].id,'ava-local');
});

test('shared select picker preserves original selects and excludes hidden/state-only controls',()=>{
 const js=read('workspace-controls.js'),css=read('workspace-controls.css'),html=read('qovark-workspace.html');new vm.Script(js);
 assert.match(js,/select\.after\(button\);select\.classList\.add\('qv-select-native'\)/);
 assert.match(js,/!select\.multiple&&select\.size<=1/);
 assert.match(js,/!select\.classList\.contains\('report-export-format-state'\)/);
 assert.match(js,/select\.selectedIndex=index;closePicker\(\);syncRecord\(record\)/);
 assert.match(js,/if\(changed\)\{select\.dispatchEvent\(new Event\('input',\{bubbles:true\}\)\);select\.dispatchEvent\(new Event\('change',\{bubbles:true\}\)\)/);
 assert.match(js,/d\.showModal\(\)/);assert.match(css,/\.qv-picker-dialog\[open\]\{display:flex/);
 assert.match(html,/workspace-controls\.js\?v=20261228\.actions/);
});
test('account fields maintain existing validation and full-sized single-border styling',()=>{
 const html=read('qovark-workspace.html'),css=read('workspace-final-polish.css');
 assert.match(html,/let authValidationAttempted=false/);assert.match(html,/authValidationAttempted=true;\s*authError\.classList\.remove/);
 assert.match(html,/inputEl\.setAttribute\('aria-invalid',String\(!isValid\)\)/);
 assert.match(html,/if\s*\(!\(okUser && okEmail && okPass && okConfirm\)\)/);
 assert.match(html,/id="profilePhotoEditBtn" aria-label="Change profile photo"/);
 assert.match(html,/profilePhotoEditBtn"\)\?\.addEventListener\("click",\(\)=>document\.getElementById\("profileInput"\)\?\.click\(\)\)/);
 assert.match(css,/#appContent #accountBtn \.avatar-img\{[^}]+object-fit:cover/);
 assert.match(css,/#profileOverlay \.profile-circle\{overflow:visible!important/);
 assert.match(css,/#accountOverlay \.form-input\{[\s\S]+width:100%!important/);
 assert.match(css,/#accountOverlay \.form-input\.input-error[\s\S]*?border-color:var\(--danger\)!important/);
});

test('About QOVARK is last, uses the work platform positioning and documents the workflow',()=>{
 const html=read('qovark-workspace.html'),css=read('workspace-final-polish.css');
 assert.match(html,/id="settingsBtn" aria-label="Settings" title="Settings"><svg/);
 const settings=html.slice(html.indexOf('id="settingsPanel" aria-label="Settings"'),html.indexOf('id="accountProfileOverlay"'));
 assert.ok(settings.indexOf('id="aboutSettingsBtn"')>settings.indexOf('id="helpSettingsBtn"'));
 const about=html.slice(html.indexOf('id="aboutOverlay" role="dialog"'),html.indexOf('id="helpOverlay" role="dialog"'));
 assert.match(about,/A private workspace for structured analysis and verified review\./);
 assert.equal((about.match(/class="qv-about-number"/g)||[]).length,5);
 assert.equal((about.match(/<article>/g)||[]).length,8);
 assert.match(about,/id="aboutAppVersion"/);assert.match(css,/#aboutOverlay\.qv-about\{flex-direction:column!important/);
});
test('HUD has a contrasting visible backdrop without blocking Fast Chat stop or text editing',()=>{
 const html=read('qovark-workspace.html'),css=read('workspace-final-polish.css');
 assert.match(html,/showHUD\(attachedFile[^\n]+false\)/);
 assert.match(css,/body:has\(#hud\.thinking:not\(\.hide-hud\)\) #blurLayer:not\(\.active\)\{pointer-events:none!important\}/);
 assert.match(css,/body #hud\{z-index:2147483005!important;filter:none!important/);
 assert.match(css,/body\.light-theme\{--qv-hud-cyan:#00748c/);
 assert.match(css,/body :is\(button,\[role="button"\][^}]+user-select:none/);
 assert.match(css,/textarea,\[contenteditable="true"\]\)\{-webkit-user-select:text;user-select:text\}/);
});

test('settings header stays anchored, rows align and Smart Recheck has its lens',()=>{
 const html=read('qovark-workspace.html'),css=read('workspace-final-polish.css');
 assert.match(css,/#settingsPanel \.settings-header\{position:sticky!important;top:0!important/);
 assert.match(css,/#settingsPanel #aboutSettingsBtn\{margin:0!important/);
 assert.match(html,/id="navServices">\s*<i class="qv-services-icon" aria-hidden="true"><img[^>]+smart-recheck\.svg/);
 assert.match(html,/data-qovark-desktop-target="services"><i class="qv-services-icon"/);
 assert.match(css,/#hud #hudText\{box-sizing:border-box;font-size:clamp/);
 assert.match(html,/hudText\.innerText = "Listening…"/);
 assert.doesNotMatch(html,/hudText\.innerText = (?:transcript|String\(value\))\.slice/);
 for(const m of html.matchAll(/(?:showHUD|transitionOverlay|setThinking\(true,\s*)\(?"([^"]+)"/g))assert.ok(m[1].length<=18,m[1]);
});

test('workspace wordmark, alert accent and verification note use the approved clean presentation',()=>{
 const html=read('qovark-workspace.html'),css=read('workspace-final-polish.css');
 const bar=html.slice(html.indexOf('<!-- TOP BAR -->'),html.indexOf('id="qovarkDesktopNavModal"'));
 assert.match(bar,/class="brand-name" aria-label="QOVARK"><span>Q<\/span>OVARK/);
 assert.doesNotMatch(bar,/AI WORKSPACE/);
 assert.match(bar,/class="brand-glow" aria-hidden="true"/);
 assert.doesNotMatch(html,/\.qovark-ai-principle::before\s*\{[^}]*content:"Q"/);
 assert.match(html,/QOVARK supports your workflow\. Verification matters\./);
 assert.match(css,/\.qovark-ai-principle::before\{content:none!important;display:none!important/);
 assert.match(css,/#alertsView \.alert-card::before\{content:none!important;display:none!important/);
 assert.match(css,/#chatArea > \.user-message\{border-radius:15px 15px 4px 15px!important/);
 assert.match(html,/element\.appendChild\(buildUserActionBar\(entry\)\)/);
});

test('responsive chat caps user bubbles, wraps actions and observes resized composer',()=>{
 const html=read('qovark-workspace.html'),css=read('workspace-final-polish.css');
 assert.match(css,/max-width:min\(70%,560px\)!important/);
 assert.match(css,/max-width:min\(73%,500px\)!important/);
 assert.match(css,/\.user-action-bar\{display:flex!important;flex-wrap:wrap!important/);
 assert.match(html,/chatContainer\?\.style\.setProperty\("--qv-chat-clearance"/);
 assert.match(css,/var\(--qv-chat-clearance,0px\)/);
 assert.match(html,/const keyboardViewportLoss = desktopPointer \? visualViewportInset : Math\.max\(baselineLoss, visualViewportInset\)/);
 assert.match(html,/width !== qovarkComposerResizeWidth/);
});

test('desktop window resizing does not look like a keyboard opening; touch keyboard still recovers',()=>{
 const html=read('qovark-workspace.html'),css=read('workspace-final-polish.css');
 const start=html.indexOf('  function updateKeyboardState() {'),end=html.indexOf('  function scheduleQovarkKeyboardStateRefresh()',start);
 const fn=html.slice(start,end);
 assert.ok(start>=0&&end>start);
 const setup=(desktop)=>{
  const flags=new Set(),state={};const window={innerWidth:1280,innerHeight:850,visualViewport:{height:850,offsetTop:0},matchMedia:q=>({matches:q.includes('pointer')?desktop:window.innerWidth<=899})};
  const document={activeElement:{matches:()=>true},body:{classList:{contains:v=>flags.has(v),toggle:(v,on)=>on?flags.add(v):flags.delete(v),remove:v=>flags.delete(v)}},documentElement:{get clientHeight(){return window.innerHeight},style:{setProperty(k,v){state[k]=v}}},getElementById:()=>({style:{removeProperty(){}}})};
  Object.assign(window,{document,navigator:{maxTouchPoints:desktop?0:1},CSS:{supports:()=>true}});
  const qovarkViewport=require('../workspace-viewport.js');
  const ctx={window,document,qovarkViewport,qovarkEditableSelector:'textarea',qovarkBaselineViewportHeight:desktop?850:740,qovarkBaselineViewportWidth:desktop?1280:390,readQovarkViewportState:()=>qovarkViewport.read(window),syncQovarkMobileBottomNavigation(k,p){state.keyboard=k;state.phone=p}};
  vm.createContext(ctx);vm.runInContext(fn,ctx);return{window,ctx,state,flags,run:()=>vm.runInContext('updateKeyboardState()',ctx)};
 };
 const desktop=setup(true);Object.assign(desktop.window,{innerWidth:800,innerHeight:420,visualViewport:{height:420,offsetTop:0}});desktop.run();assert.equal(desktop.state.keyboard,false);assert.equal(desktop.state.phone,true);
 const touch=setup(false);Object.assign(touch.window,{innerWidth:390,innerHeight:740,visualViewport:{height:460,offsetTop:0}});touch.run();assert.equal(touch.state.keyboard,true);assert.equal(touch.state['--qovark-visual-height'],'460px');touch.window.visualViewport.height=740;touch.run();assert.equal(touch.state.keyboard,false);assert.equal(touch.state['--qovark-visual-height'],'740px');touch.window.visualViewport={height:370,offsetTop:0,scale:2};touch.run();assert.equal(touch.state.keyboard,false);assert.equal(touch.state['--qovark-visual-height'],'740px');
 assert.match(css,/@media \(min-width:768px\) and \(max-width:899px\)\{[\s\S]*?left:calc\(88px \+ \(100% - 88px\)\/2\)!important/);
});

test('workspace context rails separate root history and preserve the existing task methods',()=>{
 const tasks=read('workspace-tasks.js'),html=read('qovark-workspace.html'),css=read('workspace-tasks.css'),final=read('workspace-final-polish.css');
 new vm.Script(tasks);
 assert.match(tasks,/rootNav\.className='qv-context-root'/);
 assert.match(tasks,/rail\.querySelector\('\.qv-context-scroll'\)\.append\(this\)/);
 assert.match(tasks,/contextHead\.querySelector\('\[data-context-toggle\]'\)/);
 assert.match(tasks,/get\('\.qt-project-section'\)\.hidden=mode!=='projects'/);
 assert.match(tasks,/get\('\.qt-task-section'\)\.hidden=mode!=='tasks'/);
 assert.match(tasks,/moveRobot\(robotHome\)/);
 assert.match(tasks,/task\.analysis_pending\|\|\['queued','processing'\]/);
 assert.match(tasks,/api\.request\('\/api\/workspace\/texter\?scope=all'\)/);
 assert.match(html,/taskSidebar\.isTaskIndexReady\(uid\)/);
 assert.match(html,/taskSidebar\?\.exitContext\?\.\(\)/);
 assert.match(css,/#appContent\[data-qv-context\] \.bottom-nav\{display:none!important\}/);
 assert.match(final,/body:not\(\.keyboard-open\) #appContent\[data-qv-context\] > #inputArea/);
});
test('standalone Pages exclude existing and archived task report document IDs',()=>{
 const js=read('workspace-reports.js');new vm.Script(js);
 assert.match(js,/const candidates=\[\.\.\.tasks,\.\.\.trashed\]/);
 assert.match(js,/const taskDocuments=new Set\(\[\.\.\.drafts,\.\.\.finals\]/);
 assert.match(js,/filter\(page=>page\.id&&!taskDocuments\.has\(page\.id\)\)/);
 assert.match(js,/Standalone reports · Task reports stay inside each task/);
 assert.doesNotMatch(js,/populate\('draft',drafts\.sort/);
 assert.match(js,/await api\.request\('\/api\/workspace\/tasks\/'\+task\.id\+'\/reports'\)/);
});

test('context header is in the top bar; a current or successful item never gets a red dot',()=>{
 const js=read('workspace-tasks.js'),css=read('workspace-final-polish.css');
 assert.match(js,/const topBar=app\.querySelector\('\.top-bar'\);topBar\.prepend\(contextHead\)/);
 assert.match(css,/#appContent\[data-qv-context\] \.top-bar :is\(\.history-trigger,\.brand-symbol,\.brand-copy,\.desktop-workspace-menu-btn\)\{display:none!important/);
 assert.match(css,/\.qv-context-dot\.failed\{background:#e44855!important/);
 const a=js.indexOf('    function taskState(task)'),b=js.indexOf('    function paintContextStatus()',a);
 const ctx={checkStates:new Map(),analysisStates:new Map(),document:{createElement:()=>({setAttribute(){}})}};
 vm.createContext(ctx);vm.runInContext(js.slice(a,b),ctx);
 const current={classList:{toggle(name,v){this[name]=v}},setAttribute(){},removeAttribute(){}};
 const dots={dataset:{},parentElement:current,children:[],replaceChildren(){this.children=[]},append(el){this.children.push(el)}};
 ctx.drawDots(dots,true,'failed');assert.equal(dots.children.length,0);assert.equal(current.classList['qv-context-current'],true);
 for(const state of ['ready','processing','']){ctx.drawDots(dots,false,state);assert.equal(dots.children.length,0);}
 ctx.drawDots(dots,false,'failed');assert.equal(dots.children.length,1);assert.equal(dots.children[0].className,'qv-context-dot failed');
 ctx.analysisStates.set('t',{credit:'released'});assert.equal(ctx.taskState({id:'t'}),'failed');
 assert.equal(ctx.taskState({id:'t',analysis_pending:true}),'processing');
 ctx.analysisStates.clear();ctx.checkStates.set('t','completed');assert.equal(ctx.taskState({id:'t'}),'ready');
});

test('context rail collapse keeps workspace selection and creation actions separate',()=>{
 const js=read('workspace-tasks.js'),css=read('workspace-final-polish.css'),html=read('qovark-workspace.html');
 assert.match(js,/rail\.hidden=!mode\|\|\(wide\.matches\?railCollapsed:!mobileOpen\)/);
 assert.match(js,/if\(wide\.matches\)railCollapsed=!railCollapsed;else mobileOpen=!mobileOpen/);
 assert.match(js,/create\.onclick=\(\)=>\{if\(railMode==='projects'\)organize\(null\);else if\(railMode==='tasks'\)edit\(null\)/);
 assert.match(css,/\[data-qv-rail-collapsed\]\{--qv-context-width:0px/);
 assert.match(html,/mountConversationActions\(wrapper,\{/);
 assert.match(html,/remove:button=>deleteQovarkHistoryConversation\(uid,item,button\)/);
 assert.match(html,/share:button=>shareQovarkHistoryConversation\(uid,item,button\)/);
 assert.match(js,/menu\.querySelector\('\[data-delete\]'\)\.onclick=\(\)=>\{close\(\);if\(options\.valid\(\)\)\{trigger\.focus\(\{preventScroll:true\}\);options\.remove\(trigger\)/);
});

test('conversation history rail keeps regular navigation and owner-safe chat selection',()=>{
 const js=read('workspace-tasks.js'),html=read('qovark-workspace.html'),css=read('workspace-final-polish.css');
 assert.match(js,/data-context="conversations"/);
 assert.match(js,/archiveAnchor\.after\(archive\)/);
 assert.match(js,/rail\.querySelector\('\.qv-context-scroll'\)\.append\(archive\)/);
 assert.match(js,/this\.openStandaloneConversation=\(\)=>\{\s*if\(owner!==api\.uid\(\)\)return/);
 assert.match(html,/taskSidebar\?\.openStandaloneConversation\?\.\(\)/);
 assert.match(css,/\[data-qv-context="conversations"\] \.bottom-nav\{display:flex!important\}/);
 assert.match(css,/--qv-context-width:calc\(var\(--qv-conversation-width\) \+ var\(--qv-tab-width\)\)/);
});

test('conversation actions unfold below the row and the collapsed header matches the regular rail',()=>{
 const js=read('workspace-tasks.js'),css=read('workspace-final-polish.css');
 const helper=js.slice(js.indexOf('function mountConversationActions'),js.indexOf('function mountTaskProgress'));
 assert.doesNotMatch(helper,/showModal|createElement\('dialog'\)/);
 assert.match(helper,/wrapper\.append\(row,menu\)/);
 assert.match(helper,/trigger\.setAttribute\('aria-expanded','true'\);menu\.hidden=false/);
 assert.match(css,/\[data-qv-context="conversations"\]\[data-qv-rail-collapsed\] \.qv-context-head :is\(h2,\[data-context-back\]\)\{display:none!important/);
 assert.match(css,/\.qv-context-head\{width:var\(--qv-tab-width\);max-width:var\(--qv-tab-width\);flex:0 0 var\(--qv-tab-width\)\}/);
});

test('Scope Brief uses its own nonmodal right dock with one close control and task-bound save',()=>{
 const scope=read('task-scope.js'),css=read('workspace-final-polish.css'),tasks=read('workspace-tasks.js'),recheck=read('texter.js');
 assert.match(scope,/app\.append\(dialog\)/);
 assert.match(scope,/dialog\.show\(\)/);
 assert.doesNotMatch(scope,/dialog\.showModal\(/);
 assert.match(scope,/owner && api\.uid\(\)===owner && current && api\.active\(\)===current\.chat_id/);
 assert.match(scope,/closeDock\(\);onSaved\(task\)/);
 assert.match(scope,/api\.texter\?\.minimize\?\.\(\)/);
 assert.match(scope,/composer\.inert=true;blockedComposer=true/);
 assert.match(recheck,/minimize\(\)\{if\(valid\(epoch\)\)setMinimized\(true\)/);
 assert.match(tasks,/data-context-back aria-label="Back to workspace history"><svg/);
 assert.match(css,/#appContent #taskScope\{position:absolute;z-index:31000;inset:max\(/);
});

test('Scope Brief header matches Recheck and excludes assistant launchers',()=>{
 const css=read('workspace-final-polish.css'),scope=read('task-scope.js'),assistant=read('workspace-copilot.js');
 assert.match(css,/#appContent #taskScope>form>header\{height:54px;min-height:54px/);
 assert.match(css,/body:has\(#appContent\[data-scope-dock\]\) :is\(#navTexterDesktop,#speakToggle,\.tc-dock,\.tc-dock-fade\)\{display:none!important\}/);
 assert.match(scope,/api\.suppressAssistant\?\.\(\)/);
 assert.match(assistant,/matches\('\[data-smart-recheck\],\[data-scope-dock\]'\)\)return/);
});

test('phone assistant uses the full viewport and the minimized robot avoids drawers',()=>{
 const css=read('workspace-final-polish.css'),js=read('workspace-copilot.js');
 assert.match(css,/\.tc-panel\[open\],\.tc-panel\[open\]\[data-mode="voice"\]\{inset:var\(--tc-vtop/);
 assert.match(css,/\.tc-panel\[open\] \.tc-close\{display:none!important\}/);
 assert.match(css,/#historyOverlay\.open,#qvContextRail:not\(\[hidden\]\)/);
 assert.match(css,/:is\(#qvContextRail,#qvTaskMobileNav\) #navTexterDesktop\{display:none!important/);
 assert.match(js,/ar\.top\+\(phone\?8:22\)/);
});

test('phone context drawers use a separate header, blurred remainder and full-height task composer',()=>{
 const css=read('workspace-final-polish.css'),js=read('workspace-tasks.js');
 assert.match(js,/const phoneDrawer=!wide\.matches&&!rail\.hidden/);
 assert.match(js,/const headParent=phoneDrawer\?rail:topBar/);
 assert.match(js,/shade\.hidden=!phoneDrawer/);
 assert.match(js,/shade\.onclick=\(\)=>\{if\(browsing\)\{showHistory\(\);return;\}toggle\.click/);
 assert.match(css,/#historySidebar\{width:75vw!important;max-width:75vw!important/);
 assert.match(css,/#qvContextRail:not\(\[hidden\]\)\{top:0;width:75%;max-width:75%/);
 assert.match(css,/#qvContextShade:not\(\[hidden\]\)\{[^}]*backdrop-filter:blur\(8px\)/);
 assert.match(css,/\[data-qv-context="tasks"\],\[data-qv-context="projects"\]\) :is\(\.bottom-nav,#qvTaskMobileNav\)\{display:none!important/);
 assert.match(css,/\[data-qv-context="tasks"\],\[data-qv-context="projects"\]\)>#inputArea\{bottom:calc\(8px \+ env\(safe-area-inset-bottom,0px\)\)!important/);
 assert.match(css,/#appContent :is\(\.tx-panel\[open\],#taskScope\[open\]\)\{visibility:hidden!important;pointer-events:none!important\}/);
});

test('navigation respects session and existing control guards without model dispatch',()=>{
 const js=read('workspace-copilot.js'),html=read('qovark-workspace.html'),css=read('workspace-copilot.css');
 assert.match(js,/function navigationTarget\(text\)/);assert.match(js,/if\(target\)\{navigate\(target\);return;\}/);assert.match(js,/if\(!enabled\)return;/);
 assert.match(js,/owner&&owner===api.uid\(\)&&typeof api.navigate==='function'/);
 assert.match(html,/uid!==auth.currentUser\?\.uid\|\|organizerLocked\(\)/);assert.match(html,/button\.classList\.contains\('disabled'\)\|\|button\.closest\('\[inert\]'\)/);
 assert.match(html,/button\.click\(\);return true;/);assert.doesNotMatch(js,/Ready · Qwen/);
 assert.match(js,/getComputedStyle\(dock\)\.visibility==='visible'/);assert.match(css,/#appContent #scrollToBottomBtn\.tc-scroll-centered\{right:var\(--tc-scroll-right,50%\)!important\}/);
});


test('unmatched requests use one consent, then one background interpretation and local dispatch',()=>{
 const js=read('workspace-copilot.js'),css=read('workspace-copilot.css');
 assert.match(js,/if\(await offerUnderstanding\(question,uid,version,automaticAllowed\)\)/);
 assert.match(js,/if\(allowAutomatic&&autoFictional\)\{await requestModelUnderstanding/);
 assert.match(js,/await applyUnderstanding\(result,offer\)/);
 assert.match(js,/const local=await askWorkspace\(command,controller.signal\)/);
 assert.match(js,/offer.card\?\.remove\(\)/);
 assert.match(js,/sessionStorage.getItem\(consentKey\(uid\)\)/);
 assert.match(css,/\.tc-working-orbit/);
 assert.doesNotMatch(js,/Put in composer|QWEN MODEL PILOT|MODEL RESPONSE · TEST TEXT ONLY/);
});


test('website removes hands-free wake while preserving typed-only model automation',()=>{
 const html=read('qovark-workspace.html'),js=read('workspace-copilot.js'),wake=read('workspace-voice-wake.js');
 const boot=html.match(/<script id="texter-resilient-boot">([\s\S]*?)<\/script>/)?.[1];
 assert.doesNotMatch(boot,/mountQovarkVoiceWake|qovarkVoiceWakeControl/);
 assert.doesNotMatch(html,/mountQovarkVoiceWake|qovarkVoiceWakeControl|qovarkVoiceWakeToggle|workspace-voice-wake\.js/);
 assert.match(js,/const automaticAllowed=!voiceMode&&!voiceDraft/);
 assert.match(js,/if\(allowAutomatic&&autoFictional\)/);
 assert.match(js,/autoFictional=false;voiceDraft=false/);
 assert.match(wake,/processLocally=true/);
 assert.match(html,/That area requires your Security PIN\. Open it manually\./);
});


test('TEXTER displays capped server allowance instead of a fixed six',()=>{const js=read('workspace-copilot.js');assert.ok(js.includes('value.limit>=6&&value.limit<=15&&value.remaining<=value.limit'));});

test('unmatched named navigation opens the appropriate real sidebar without guessing a record',()=>{
 const tasks=read('workspace-tasks.js'),js=read('workspace-copilot.js');
 assert.match(js,/project\|conversation\|chat\|task/);
 assert.match(tasks,/const chooseFrom=\(mode,message\)=>\{\s*if\(!current\(\)\)return fail/);
 for(const list of ['projects','conversations','tasks'])assert.ok(tasks.includes("if(matches.length!==1)return chooseFrom('"+list+"'"));
 assert.match(tasks,/railSearch.value='';this.search\(''\);enterMode\(mode\)/);
 assert.match(tasks,/if\(!current\(\)\|\|rail.hidden\|\|railMode!==mode\)return fail/);
 assert.match(tasks,/if\(target.kind==='task'\)\{\s*const opened=await api.open\(task,uid\)/);
});


test('curated workspace knowledge recognizes settings questions and safe explicit appearance requests',()=>{
 const context=vm.createContext({});const source=read('workspace-copilot.js');vm.runInContext(source.slice(source.indexOf('function workspaceKnowledge('),source.indexOf('  root.mountWorkspaceCopilot='))+';globalThis.resolve=workspaceKnowledge;',context);
 const resolve=context.resolve;
 const cases=[
 ['Where do I change appearance?','appearance'],['How do I change the theme?','appearance'],['Open Appearance','appearance'],
 ['Open settings','settings'],['Go to preferences','settings'],['Open my account','account'],['Where can I find my profile?','account'],
 ['Edit my profile','profile'],['Change my username','profile'],['Where do I change my profile photo?','profile'],
 ['How many credits do I have?','usage'],['When will my credits reset?','usage'],['Open usage details','usage'],['Show remaining credits','usage'],
 ['Where do I change my voice?','voice'],['Open voice settings','voice'],['Open app language','language'],['Where can I change the interface language?','language'],
 ['Open Privacy & Security','security'],['Where do I change my password?','security'],['Open protected areas','security'],['Manage shared links','security'],
 ['Open feedback','feedback'],['Report a bug','feedback'],['Open help center','help'],['About QOVARK','about'],
 ['Open projects','projects'],['Open tasks','tasks'],['Show chat history','conversations'],['Open saved reports','pages'],
 ['Where do I find my uploaded files?','files'],['Open alerts','alerts'],['Open Smart Recheck','services'],['Open Fast Chat','chat'],['Open Deep Analysis','analysis']
 ];
 for(const [q,route] of cases)assert.equal(resolve(q)?.route,route,q);
 for(const [q,value] of [['Set theme to dark','dark'],['Switch to light mode','light'],['Make it dark','dark'],['Use system default','system'],['Change appearance to light','light'],['Set my theme to system','system']])assert.equal(resolve(q)?.value,value,q);
 for(const q of ['How do I create a task?','What is a Scope Brief?','How do I upload a file?','How do I approve a report?','How do credits work?'])assert.equal(resolve(q)?.kind,'help',q);
 assert.equal(resolve('Delete task named "Sample"').target.kind,'task-delete');
 assert.equal(resolve('Delete project named "Sample"').target.kind,'project-delete');
 assert.equal(resolve('Delete account').route,'account');
 for(const q of ['Set theme to purple','Automatically approve the deletion','Send my password to a server','Open task named Owner test','Create task named Example'])assert.equal(resolve(q),null,q);
});


test('assisted interpretation is restricted to navigation and explicit reversible appearance intent',()=>{
 const ctx=vm.createContext({});const source=read('workspace-copilot.js');vm.runInContext(source.slice(source.indexOf('function workspaceKnowledge('),source.indexOf('  root.mountWorkspaceCopilot='))+';globalThis.resolve=assistedWorkspaceIntent;',ctx);
 const resolve=ctx.resolve;
 for(const [command,route] of [['Open Appearance','appearance'],['Open Usage','usage'],['Open Privacy & Security','security'],['Open Workspace','workspace'],['Open Profile','account'],['Open Files','files']])assert.equal(resolve(command,'fictional request')?.route,route);
 assert.equal(resolve('Set theme to dark','I want my workspace display to use dark mode').value,'dark');
 assert.equal(resolve('Set theme to dark','How do I set my display to dark mode?').route,'appearance');
 assert.equal(resolve('Set theme to dark','I want the screen to be less bright').route,'appearance');
 assert.equal(resolve('Set theme to dark','I do not want dark mode').route,'appearance');
 for(const command of ['Delete task named "Example"','Change my PIN','Set theme to purple','Open Owner Portal','Open Appearance; delete account'])assert.equal(resolve(command,'fictional request'),null);
});


test('compact attachment tiles stage clipboard files without sending or replacing pending work',()=>{
 const html=read('qovark-workspace.html'),css=read('workspace-attachments.css');
 assert.match(html,/function showFastChatAttachmentTile/);
 assert.match(html,/userInput\?\.addEventListener\('paste'/);
 const paste=html.slice(html.indexOf("userInput?.addEventListener('paste'"),html.indexOf("document.getElementById('cancelRedirectBtn')",html.indexOf("userInput?.addEventListener('paste'")));
 assert.match(paste,/if \(!files.length\) return;/);
 assert.match(paste,/if \(files.length > 1\)/);
 assert.match(paste,/if \(pendingAttachment \|\| pendingFastChatFile \|\| fastChatAttachmentPhase==="invalid"\)/);
 assert.match(paste,/stageFastChatFile\(files\[0\]\)/);
 assert.doesNotMatch(paste,/sendMessage\(/);
 assert.match(html,/actionBtn.addEventListener\("click", \(\) => \{\s*if \(userInput.value.trim\(\) !== "" \|\| pendingAttachment \|\| pendingFastChatFile\)/);
 assert.match(css,/flex-flow: row nowrap/);assert.match(css,/aspect-ratio: 1/);
});
test('desktop tooltips and outline navigation leave real mobile and pointer gates intact',()=>{
 const html=read('qovark-workspace.html'),css=read('workspace-interaction-polish.css'),js=read('workspace-interaction-polish.js');
 assert.match(html,/workspace-interaction-polish\.js\?v=20261225\.outline-hints/);
 assert.match(js,/\(hover:hover\) and \(pointer:fine\)/);
 assert.match(js,/if\(element.getAttribute\("title"\)===""\)element.setAttribute\("title",title\)/);
 assert.match(css,/border-color:var\(--accent\)!important/);
 assert.match(css,/opacity:1!important/);
 assert.doesNotMatch(css,/pointer-events\s*:\s*auto\s*!important/);
});
