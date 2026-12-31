'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=f=>fs.readFileSync(require.resolve('../'+f),'utf8');
test('owner-only guided UI uses authenticated allowlisted parent actions and destroys frame on identity/PIN change',()=>{
 const main=read('texter.js');
 assert.match(main,/guidedEntry\.hidden=true/);assert.match(main,/sampleState=sample\?\.authorized\?sample:null/);assert.match(main,/uploadState=upload\?\.authorized\?upload:null/);
 assert.match(main,/guidedFrame\.setAttribute\('sandbox','allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox'\)/);
 assert.match(main,/e\.source!==guidedFrame\.contentWindow\|\|e\.origin!=='null'/);
 assert.match(main,/m\.token!==guidedToken/);assert.match(main,/guidedRoute===uploadPath\?\['prepare','plan','run','web','direct'\]:\['plan','run'\]/);
 assert.match(main,/guidedOwner&&\(guidedOwner!==uid\|\|locked\)\)clearGuided\(\)/);
 assert.match(main,/guidedFrame\?\.remove\(\)/);
 assert.match(main,/api\.request\(route\+'\/'\+m\.action/);
});
test('static frame cannot call provider or API; uses server plan and server receipt',()=>{
 const html=read('qovark-guided-recheck.html');
 assert.match(html,/connect-src 'none'/);
 assert.match(html,/if\(parent===window\)\{locked\(\)\}/);
 assert.match(html,/event\.source!==parent/);
 assert.match(html,/rpc\('plan'/);assert.match(html,/rpc\('run'/);assert.match(html,/results=receipt\.results/);
 assert.doesNotMatch(html,/checks\.map\(evaluate\)|fetch\(/);
 assert.match(html,/no automatic resend/i);assert.match(html,/No additional credit/);
});

test('guided launch is integrated into Services and retains locked and direct modes',()=>{
 const main=read('texter.js'),css=read('texter.css');
 assert.match(main,/guidedActions.insertBefore\(guidedEntry,guidedPlaceholder\)/);
 assert.match(main,/guidedPlaceholder.hidden=!guidedEntry.hidden/);
 assert.match(main,/New reviews are currently restricted/);
 assert.match(main,/const enabled=Boolean\(api.processing\|\|allowed\)/);
 assert.match(main,/aria-label="How guided review works"/);
 assert.match(css,/tx-guided-steps/);
});
test('verification report includes the official brand in screen and print views',()=>{
 const html=read('qovark-guided-recheck.html'),main=read('texter.js');
 assert.match(html,/const brand=append\(panel,'div','report-brand'\)/);
 const logo=html.match(/logo.src='data:image\/png;base64,([A-Za-z0-9+/=]+)'/);assert.ok(logo);assert.deepEqual(Buffer.from(logo[1],'base64'),fs.readFileSync(require.resolve('../assets/qovark-report-mark.png')));
 assert.match(html,/report-brand img\{print-color-adjust:exact/);
 assert.match(html,/for\(const detail of closed\)detail.open=true/);
 assert.match(main,/class="tx-report-brand" hidden><img src="\.\/assets\/qovark-report-mark.png"/);
});

test('guided review is a square non-modal pane inside the Services app view, with navigation and lock cleanup',()=>{
 const main=read('texter.js'),css=read('texter.css');
 assert.match(main,/services.append\(guidedDialog\)/);
 assert.match(main,/guidedDialog.show\(\)/);assert.doesNotMatch(main,/guidedDialog.showModal\(/);
 assert.match(main,/delete services.dataset.guidedOpen/);assert.match(main,/guidedDialog.open&&!services.classList.contains\('active'\)/);
 assert.match(css,/#servicesView .tx-guided-dialog\{position:absolute;inset:0;margin:0;width:100%;height:100%/);
 assert.match(css,/border-radius:0;box-shadow:none/);
});
test('one dedicated public evidence area is driven by server eligibility and precise selected source group',()=>{
 const html=read('qovark-guided-recheck.html');
 assert.match(html,/function renderPublicResearch\(container,resultItems\)/);
 assert.match(html,/Array.isArray\(serverState.publicResearch\)/);
 assert.match(html,/x.groupIds\?\.includes\(g.id\)/);
 assert.match(html,/!web&&!direct&&\(\(!serverState.webAvailable&&!serverState.directAvailable\)\|\|!eligible.length\)/);
 assert.match(html,/renderPublicResearch\(panel,results\)/);
 assert.match(html,/if\(cb.checked&&group.value\)submit\('web',\{\},btn\)/);
 assert.match(html,/rpc\(action,\{confirmPublic:true,inputDigest:serverState.session.plan.inputDigest,itemId:selected.item.id,findingIndex:selected.index,group:group.value,\.\.\.body\}/);
 assert.match(html,/submit\('direct',\{url:input.value.trim\(\)\},btn\)/);
 assert.match(html,/renderReceipt\(web,false\);renderReceipt\(direct,true\)/);
 assert.match(html,/No search credit used/);
 assert.doesNotMatch(html,/<select\b|append\([^,]+,'select'/i);
 assert.doesNotMatch(read('texter.js'),/<select\b/i);
 assert.doesNotMatch(html,/function renderPublicFollowup\(/);
});
test('guided file picker appends source selections up to three and has separately labeled controls',()=>{
 const html=read('qovark-guided-recheck.html');
 assert.match(html,/const next=\[\.\.\.uploadSources\]/);assert.match(html,/if\(next.length>3\)/);
 assert.match(html,/box.setAttribute\('aria-label',ui\('Select check'\)\+' '/);
 assert.match(html,/"Select check": "Chagua ukaguzi"/);
 assert.match(html,/name.htmlFor=box.id/);
 for(const x of ['tx-robot-head','tx-robot-arm-left','tx-robot-arm-right','tx-robot-blink'])assert.ok(html.includes(x));
});
