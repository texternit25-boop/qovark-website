const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const {measure,publish}=require('../workspace-viewport.js');
test('modern gesture and three-button browsers use the measured visible space, not a guessed device height',()=>{
 const base={innerHeight:780,clientHeight:780,width:390,touch:true,dynamicViewport:true,scale:1};
 assert.deepEqual(measure({...base,visualHeight:746,visualTop:0}),{height:746,layoutHeight:780,top:0,gap:34,legacyBottom:0,normalScale:true});
 assert.equal(measure({...base,visualHeight:780}).legacyBottom,0);
});
test('legacy touch browser with no dynamic viewport receives a conservative protected strip only when needed',()=>{
 const base={innerHeight:720,clientHeight:720,width:360,touch:true,dynamicViewport:false};
 assert.equal(measure(base).height,720);assert.equal(measure(base).legacyBottom,48);
 assert.equal(measure({...base,visualHeight:672,visualTop:0,scale:1}).legacyBottom,0);
 assert.equal(measure({...base,touch:false}).legacyBottom,0);
 assert.equal(measure({...base,width:800}).legacyBottom,0);
});
test('keyboard clearance disappears; viewport and safe strip return after dismissal even without blur',()=>{
 const base={innerHeight:720,clientHeight:720,width:360,touch:true,dynamicViewport:false};
 const map=new Map(),doc={documentElement:{style:{setProperty:(key,val)=>map.set(key,val)}}};
 publish(doc,measure(base),false);assert.equal(map.get('--qovark-legacy-bottom'),'48px');
 publish(doc,measure({...base,innerHeight:410,visualHeight:410}),true);assert.equal(map.get('--qovark-visual-height'),'410px');assert.equal(map.get('--qovark-legacy-bottom'),'0px');
 publish(doc,measure(base),false);assert.equal(map.get('--qovark-visual-height'),'720px');assert.equal(map.get('--qovark-legacy-bottom'),'48px');
});
test('pinch zoom does not reclassify the keyboard or shrink layout; landscape can use short space',()=>{
 assert.deepEqual(measure({innerHeight:700,clientHeight:700,visualHeight:350,scale:2,width:390,touch:true,dynamicViewport:true}),{height:700,layoutHeight:700,top:0,gap:0,legacyBottom:0,normalScale:false});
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
