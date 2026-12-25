'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=f=>fs.readFileSync(require.resolve('../'+f),'utf8');
test('owner-only guided UI uses authenticated allowlisted parent actions and destroys frame on identity/PIN change',()=>{
 const main=read('texter.js');
 assert.match(main,/guidedEntry\.hidden=true/);assert.match(main,/guidedState=state\?\.authorized\?state:null/);
 assert.match(main,/guidedFrame\.setAttribute\('sandbox','allow-scripts allow-modals'\)/);
 assert.match(main,/e\.source!==guidedFrame\.contentWindow\|\|e\.origin!=='null'/);
 assert.match(main,/m\.token!==guidedToken/);assert.match(main,/!\['plan','run'\]\.includes\(m\.action\)/);
 assert.match(main,/guidedOwner&&\(guidedOwner!==uid\|\|locked\)\)clearGuided\(\)/);
 assert.match(main,/guidedFrame\?\.remove\(\)/);
 assert.match(main,/api\.request\(guidedPath\+'\/'\+m\.action/);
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
