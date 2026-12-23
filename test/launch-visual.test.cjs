const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('launch stylesheet follows feature styles and declares both theme palettes',()=>{
 const html=read('qovark-workspace.html'),css=read('workspace-final-polish.css');
 const final=html.match(/workspace-final-polish\.css\?v=[^"\s]+/),tasks=html.match(/workspace-tasks\.css\?v=[^"\s]+/);
 assert.ok(final&&tasks&&final.index>tasks.index,'versioned final stylesheet must follow versioned task styles');
 assert.match(css,/body\.dark-theme\s*\{[^}]*--bg:#0b0c0d;[^}]*--qv-primary-ink:#071418;/s);
 assert.match(css,/body\.light-theme\s*\{[^}]*--bg:#f6f7f8;[^}]*--qv-primary-ink:#fff;/s);
 assert.match(html,/isLight \? '#f6f7f8' : '#0b0c0d'/);
});

test('primary, destructive, unavailable and keyboard focus states have intentional visual treatments',()=>{
 const css=read('workspace-final-polish.css');
 assert.match(css,/\.dw-btn\.primary-submit[^{}]*\{[^}]*background:var\(--primary\)!important;[^}]*color:var\(--qv-primary-ink\)/s);
 assert.match(css,/\.qovark-confirm-primary\.danger[^{}]*\{[^}]*background:var\(--qv-danger-fill\)!important/s);
 assert.match(css,/:is\(:disabled,\[aria-disabled="true"\],\.btn-disabled\)/);
 assert.match(css,/:focus-visible/);
 assert.match(css,/#servicesView\[data-texter\] \.tx-intro h2,[^{}]*\{color:var\(--text\)\}/s);
 assert.match(css,/data-state=completed[^{}]*\{[^}]*background:#5bdfa9/);
});

test('responsive existing shell and public style cache busting are preserved',()=>{
 const css=read('workspace-final-polish.css'),html=read('qovark-workspace.html');
 assert.match(css,/@media\(max-width:899px\)/);
 assert.match(html,/body\.keyboard-open \.bottom-nav/);
 assert.match(html,/env\(safe-area-inset-bottom/);
 for(const file of ['index.html','about.html','deep-analysis.html','fast-chat.html','files-and-pages.html','faq.html','security.html','texter-recheck.html']){
   assert.ok(read(file).includes('site-v4.css?v=20261222.launch'),file);
 }
});
