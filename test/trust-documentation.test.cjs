'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
test('public methodology has version, limits and primary-source evidence, with no certification claim',()=>{
 const s=read('trust.html');
 assert.match(s,/Methodology v1.0/);
 assert.match(s,/Controlled validation/);
 assert.match(s,/General-purpose web verification and ordinary-account processing are not yet enabled/);
 assert.match(s,/Search snippets are discovery leads, not evidence/);
 assert.match(s,/Unconfirmed/);
 assert.match(s,/not a finding that the claim is false/);
 assert.match(s,/https:\/\/science.nasa.gov\/moon\/facts\//);
 assert.match(s,/25 Dec 2026, 14:56:21 UTC/);
 assert.match(s,/No general accuracy percentage is asserted/);
 assert.match(s,/not independent peer review/);
 assert.match(s,/window.print\(\)/);
 assert.match(read('trust.css'),/@media print/);
});
test('trust documentation is accessible from home, security, Smart Recheck, and sitemap',()=>{
 for(const f of ['index.html','texter-recheck.html','security.html','faq.html','about.html'])assert.match(read(f),/href="\/trust.html"/);
 assert.match(read('texter.js'),/class="tx-methodology" href="\/trust.html" target="_blank" rel="noopener noreferrer"/);
 assert.match(read('sitemap.xml'),/https:\/\/qovark.com\/trust.html/);
 assert.match(read('qovark-workspace.html'),/texter.js\?v=20261225.recheck-workspace-polish/);
});
