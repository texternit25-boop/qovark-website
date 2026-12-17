// Regression test: the attach/add sheets opened by the "+" buttons (Fast Chat attach,
// Files add, folder add) must open and close from the main workspace module, on phone
// and desktop. The sheet helpers live in the boot script and are shared via
// window.__qovarkSheetActions. Run with: node --test test/plus-buttons.test.cjs
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const html = fs.readFileSync(path.join(__dirname, "..", "qovark-workspace.html"), "utf8");

test("workspace module can open and dismiss the boot script's attachment sheets on mobile and desktop",()=>{
 const part=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j)};
 for(const desktop of [false,true]){
  const nodes={},$=id=>nodes[id]??={style:{},classList:{add(){},remove(){}},setAttribute(k,v){this[k]=v},addEventListener(k,f){this[k]=f}};
  const ctx=vm.createContext({window:{matchMedia:()=>({matches:desktop})},document:{getElementById:$},requestAnimationFrame:f=>f()});
  vm.runInContext("(()=>{const $=document.getElementById;"+part("  function closeSheet(sheetId, overlayId)","  // Desktop dialogs close with Escape;")+"})();",ctx);
  const start=html.indexOf('<script type="module">');
  const moduleLines=html.slice(start).split("\n");
  vm.runInContext(moduleLines.filter(l=>l.includes("= window.__qovarkSheetActions;")||l.includes("const plusBtn = document.getElementById(")||l.includes("plusBtn?.addEventListener('click'")||l.includes("function openFilesAddSheet()")||l.includes("function closeFilesAddSheet()")||/getElementById\('(filesAddBtn|folderAddBtn|filesActionOverlay)'\).*addEventListener/.test(l)).join("\n"),ctx);
  $("plusBtn").click();assert.equal($("bottomSheet")["aria-hidden"],"false");assert.equal($("plusBtn")["aria-expanded"],"true");
  vm.runInContext('closeSheet("bottomSheet","sheetOverlay")',ctx);assert.equal($("plusBtn")["aria-expanded"],"false");
  for(const id of ["filesAddBtn","folderAddBtn"]){
   $(id).click();assert.equal($("filesActionSheet")["aria-hidden"],"false");
   $("filesActionOverlay").click();assert.equal($("filesActionSheet")["aria-hidden"],"true");
  }
 }
});
