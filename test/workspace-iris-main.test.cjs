const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const html=read('qovark-workspace.html'),css=read('workspace-iris.css'),
  guided=read('qovark-guided-recheck.html'),texter=read('texter.js'),lens=read('smart-recheck.svg');
test('main visual assets are present and linked without new runtime script dependencies',()=>{
  assert.match(html,/workspace-iris\.css\?v=20261231\.main-visual1/);
  assert.equal((html.match(/src="\.\/smart-recheck\.svg"/g)||[]).length,2);
  assert.match(lens,/<svg[\s\S]*qv-lens/);
  assert.match(texter,/const reviewMark='<img class="qv-recheck-mark"/);
  assert.doesNotMatch(texter,/\$\{robotMarkup\}/);
  assert.match(read('workspace-copilot.js'),/const robot='<span class="tx-robot/);
});
test('theme is screen-scoped and does not replace status, user or document content',()=>{
  assert.match(css,/@media screen/);
  assert.match(css,/--qv-action:linear-gradient\(108deg,#6947df 0%,#405fd7 100%\)/);
  assert.doesNotMatch(css,/--(?:success|danger|user-bg|user-border|text|bg):/);
  assert.doesNotMatch(css,/\.markdown-body|#userInput\s*\{|\.tx-robot\s*\{/);
  assert.match(css,/\.danger[\s\S]*?\[aria-disabled="true"\]/);
  assert.match(guided,/connect-src 'none'/);
  assert.match(guided,/--green:#08795d/);
  assert.match(guided,/--red:#b12c47/);
});
test('existing gated guided requests remain token checked; locale messages are UI-only',()=>{
  assert.match(texter,/e\.source!==guidedFrame\.contentWindow\|\|e\.origin!=='null'/);
  assert.match(texter,/m\.token!==guidedToken/);
  assert.match(texter,/qovark-guided-locale/);
  assert.match(guided,/m\.type==='qovark-guided-locale'&&m\.token===bridgeToken/);
  assert.match(html,/const smartUi = /);
  assert.match(html,/const usageUi = /);
  assert.match(html,/node\.parentElement/);
  assert.match(html,/MUHTASARI WA AKAUNTI/);
});
test('the Smart Recheck navigation keeps its original route and legacy alias',()=>{
  assert.match(html,/id="navServices"/);
  assert.match(html,/data-qovark-desktop-target="services"/);
  assert.match(read('workspace-copilot.js'),/'smart recheck':'services'/);
  assert.match(read('workspace-copilot.js'),/services\|smart recheck/);
});
