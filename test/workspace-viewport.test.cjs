const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const {measure,publish,composerLift,fitComposer}=require('../workspace-viewport.js');
test('modern gesture and three-button browsers use the measured visible space, not a guessed device height',()=>{
 const base={innerHeight:780,clientHeight:780,width:390,touch:true,dynamicViewport:true,scale:1};
 assert.deepEqual(measure({...base,visualHeight:746,visualTop:0}),{height:746,layoutHeight:780,top:0,gap:34,legacyBottom:0,normalScale:true,keyboardOverlay:false});
 assert.equal(measure({...base,visualHeight:780}).legacyBottom,0);
});
test('legacy Android custom tabs do not reserve a second bottom bar',()=>{
 const base={innerHeight:720,clientHeight:720,width:360,touch:true,dynamicViewport:false};
 assert.equal(measure(base).height,720);assert.equal(measure(base).legacyBottom,0);
 assert.equal(measure({...base,visualHeight:672,visualTop:0,scale:1}).legacyBottom,0);
 assert.equal(measure({...base,touch:false}).legacyBottom,0);
 assert.equal(measure({...base,width:800}).legacyBottom,0);
});
test('keyboard clearance resets on dismissal without introducing an extra navigation strip',()=>{
 const base={innerHeight:720,clientHeight:720,width:360,touch:true,dynamicViewport:false};
 const map=new Map(),doc={documentElement:{style:{setProperty:(key,val)=>map.set(key,val)}}};
 publish(doc,measure(base),false);assert.equal(map.get('--qovark-legacy-bottom'),'0px');
 publish(doc,measure({...base,innerHeight:410,visualHeight:410}),true);assert.equal(map.get('--qovark-visual-height'),'410px');assert.equal(map.get('--qovark-legacy-bottom'),'0px');
 publish(doc,measure(base),false);assert.equal(map.get('--qovark-visual-height'),'720px');assert.equal(map.get('--qovark-legacy-bottom'),'0px');
});
test('pinch zoom does not reclassify the keyboard or shrink layout; landscape can use short space',()=>{
 assert.deepEqual(measure({innerHeight:700,clientHeight:700,visualHeight:350,scale:2,width:390,touch:true,dynamicViewport:true}),{height:700,layoutHeight:700,top:0,gap:0,legacyBottom:0,normalScale:false,keyboardOverlay:false});
 assert.equal(measure({innerHeight:205,clientHeight:205,width:700,touch:true,dynamicViewport:false}).height,205);
});
test('actual markup preserves startup animation identifiers and loads viewport refinement after existing theme',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../qovark-workspace.html'),'utf8');
 assert.match(html,/id="welcomeStationaryHud"/);assert.match(html,/id="welcomeHudWrapper"/);
 assert.match(html,/A private workspace for structured analysis and verified review\.<\/p>/);
 assert.doesNotMatch(html,/<p class="welcome-tagline">Think\. Create\. Explore\./);
 assert.ok(html.indexOf('workspace-welcome-viewport.css')>html.indexOf('workspace-final-polish.css'));
 assert.match(html,/qovarkViewport.publish\(document, viewport, isKbOpen\)/);
 assert.match(html,/viewport.normalScale && hasEditableFocus/);
});

test('overlay keyboards and a panned visual viewport keep the composer in the measured visible area',()=>{
 const state=measure({innerHeight:800,clientHeight:800,visualHeight:800,visualTop:0,scale:1,keyboardTop:485,keyboardHeight:315,width:390,touch:true,dynamicViewport:true});
 assert.equal(state.height,485);assert.equal(state.keyboardOverlay,true);
 assert.equal(composerLift(500,485),15);assert.equal(composerLift(470,485),0);
 const values=new Map(),app={getBoundingClientRect:()=>({bottom:512})};
 const win={document:{getElementById:()=>app,documentElement:{style:{setProperty:(key,val)=>values.set(key,val)}}}};
 assert.equal(fitComposer(win,state,true),27);assert.equal(values.get('--qovark-keyboard-lift'),'27px');
 assert.equal(fitComposer(win,state,false),0);assert.equal(values.get('--qovark-keyboard-lift'),'0px');
});
test('phone has one drawer entry, circular mark, and a bottom dock outside blocked panels',()=>{
 const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'qovark-workspace.html'),'utf8'),css=fs.readFileSync(path.join(root,'workspace-welcome-viewport.css'),'utf8'),copilot=fs.readFileSync(path.join(root,'workspace-copilot.js'),'utf8');
 assert.equal((html.match(/id="navTexterMobile"/g)||[]).length,1);
 assert.match(html,/<aside class="history-sidebar" id="historySidebar"[\s\S]*?<footer class="qv-mobile-texter-footer">[\s\S]*?id="navTexterMobile"/);
 assert.match(html,/setHistoryOpen\(false\);\s*workspaceCopilot.openChat\(navTexterMobile\)/);
 assert.match(html,/interactive-widget=resizes-content/);
 assert.match(css,/welcome-stationary-logo\{[^}]*border-radius:50%!important/);
 assert.match(css,/body\.keyboard-open :is\(\.tc-dock,\.tc-dock-fade\)\{display:none!important\}/);
 assert.match(copilot,/const useDock=!blocked&&\(minimized\|\|!railVisible\|\|\['armed','command'\]\.includes\(wakeState\)\|\|backgroundSpeech\)/);
 assert.match(copilot,/mobileEntry.dataset.minimized=String\(minimized\)/);
});

test('Tecno-style measured viewport with a stale 48px compatibility strip clears it rather than doubling system navigation',()=>{
 const values=new Map(),doc={documentElement:{style:{setProperty:(k,v)=>values.set(k,v)}}};
 const state=measure({innerHeight:660,clientHeight:660,width:357,touch:true,dynamicViewport:false});
 assert.equal(state.height,660);assert.equal(state.legacyBottom,0);
 publish(doc,{...state,legacyBottom:48},false);
 assert.equal(values.get('--qovark-legacy-bottom'),'0px');
 const css=fs.readFileSync(path.join(__dirname,'../workspace-welcome-viewport.css'),'utf8');
 assert.match(css,/--qovark-phone-bottom:env\(safe-area-inset-bottom,0px\)/);
 assert.doesNotMatch(css,/--qovark-phone-bottom:max\(var\(--qovark-legacy-bottom/);
});
