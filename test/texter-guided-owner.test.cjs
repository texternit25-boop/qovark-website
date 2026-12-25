'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=f=>fs.readFileSync(require.resolve('../'+f),'utf8');
test('owner-only guided UI uses authenticated allowlisted parent actions and destroys frame on identity/PIN change',()=>{
 const main=read('texter.js');
 assert.match(main,/guidedEntry\.hidden=true/);assert.match(main,/sampleState=sample\?\.authorized\?sample:null/);assert.match(main,/uploadState=upload\?\.authorized\?upload:null/);
 assert.match(main,/guidedFrame\.setAttribute\('sandbox','allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox'\)/);
 assert.match(main,/e\.source!==guidedFrame\.contentWindow\|\|e\.origin!=='null'/);
 assert.match(main,/m\.token!==guidedToken/);assert.match(main,/guidedRoute===uploadPath\?\['prepare','plan','run','web'\]:\['plan','run'\]/);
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
 assert.match(html,/no automatic resend/i);assert.match(html,/No additional AI or document credit used/);
});

test('guided launch is integrated into Services and retains locked and direct modes',()=>{
 const main=read('texter.js'),css=read('texter.css');
 assert.match(main,/guidedActions.insertBefore\(guidedEntry,guidedPlaceholder\)/);
 assert.match(main,/guidedPlaceholder.hidden=!guidedEntry.hidden/);
 assert.match(main,/New guided reviews are restricted/);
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
