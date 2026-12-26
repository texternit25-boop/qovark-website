const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const html = fs.readFileSync(path.join(__dirname, "../qovark-workspace.html"), "utf8");
const script = html.match(/<script id="qovark-startup-script">([\s\S]*?)<\/script>/)[1];

function harness(online = true) {
  const winEvents = new Map(), docEvents = new Map(), buttonEvents = new Map(), timers = new Map();
  let now = 0, sequence = 0, visible = false, removed = false;
  const status = { textContent:"Opening QOVARK…" };
  const hud = {
    setAttribute(name) { assert.equal(name,"data-active"); visible = true; },
    remove() { visible = false; removed = true; },
    querySelector() { return { addEventListener:(name, fn) => buttonEvents.set(name,fn) }; },
  };
  const window = {
    addEventListener:(name, fn) => winEvents.set(name,fn),
    removeEventListener:(name) => winEvents.delete(name),
  };
  const document = {
    getElementById:id => id === "qovarkStartupHud" ? hud : status,
    addEventListener:(name, fn) => docEvents.set(name,fn),
    removeEventListener:(name) => docEvents.delete(name),
  };
  vm.runInNewContext(script,{window,document,navigator:{onLine:online},
    Date:{now:()=>now},setTimeout:(fn,ms)=>{timers.set(++sequence,{fn,at:now+ms});return sequence;},
    clearTimeout:id=>timers.delete(id)});
  return {
    get visible(){return visible},get removed(){return removed},get text(){return status.textContent},
    advance(ms){now+=ms;for(const [id,timer] of timers) if(timer.at<=now){timers.delete(id);timer.fn();}},
    phase:state=>window.__qovarkStartupHud(state),
    offline:()=>winEvents.get("offline")?.(),
    continue:()=>buttonEvents.get("click")?.(),
    key:key=>docEvents.get("keydown")?.({key}), pagehide:()=>winEvents.get("pagehide")?.(),
    get timers(){return timers.size}, get listeners(){return winEvents.size+docEvents.size},
  };
}
test("startup states track actual shell and auth milestones, not elapsed time",()=>{
  const h=harness(); assert.equal(h.visible,true);
  h.advance(1500); assert.equal(h.text,"Opening QOVARK…");
  h.phase("shell"); assert.equal(h.text,"Connecting to your session…");
  h.phase("auth"); assert.equal(h.text,"Restoring your session…");
  h.advance(1400); assert.equal(h.text,"Restoring your session…");
  h.phase("workspace"); assert.equal(h.text,"Opening your workspace…");
  h.phase("shell"); assert.equal(h.text,"Opening your workspace…");
  h.phase("ready"); assert.equal(h.removed,true); assert.equal(h.timers,0); assert.equal(h.listeners,0);
});
test("instant ready does not impose a minimum display interval",()=>{
  const h=harness(); h.phase("ready"); assert.equal(h.visible,false);
});
test("unresolved network exits at the four-second deadline; late readiness cannot reopen",()=>{
  const h=harness(); h.phase("auth"); h.advance(3999); assert.equal(h.visible,true);
  h.advance(1); assert.equal(h.visible,false); h.phase("workspace"); h.phase("ready"); assert.equal(h.visible,false);
});
test("offline load, connection loss, errors, continue, keyboard and navigation fail open",()=>{
  assert.equal(harness(false).removed,true);
  for(const dismiss of [h=>h.offline(),h=>h.phase("unavailable"),h=>h.continue(),h=>h.key("Escape"),h=>h.key("Tab"),h=>h.pagehide()]){
    const h=harness(); dismiss(h); assert.equal(h.removed,true); assert.equal(h.timers,0); assert.equal(h.listeners,0);
  }
});
test("markup is before the workspace and hidden unless activated; reduced motion and CSS watchdog",()=>{
  assert.ok(html.indexOf('id="qovarkStartupHud"') < html.indexOf('id="appContent"'));
  assert.match(html,/#qovarkStartupHud\{display:none\}/);
  assert.match(html,/qovarkStartupSafety 4s steps\(1,end\) forwards/);
  assert.match(html,/@media\(prefers-reduced-motion:reduce\)\{#qovarkStartupHud \.qs-hud \.ring\{animation:none!important\}\}/);
  assert.match(html,/<div class="welcome-stationary-hud" id="welcomeStationaryHud">/);
});
test("phase hooks follow real readiness without changing account/session protection",()=>{
  assert.match(html,/__TEXTER_EARLY_NAV_STATE = \{ deepActive: false, index: null \};\s*window\.__qovarkStartupHud\?\.\("shell"\)/);
  assert.match(html,/__qovarkStartupHud\?\.\("auth"\);\s*window\.__TEXTER_AUTH_READY = auth\.authStateReady\(\)/);
  assert.match(html,/__TEXTER_AUTH_READY\.then\(\s*\(\) => window\.__qovarkStartupHud\?\.\("workspace"\)/);
  assert.match(html,/await window\.__TEXTER_AUTH_READY;[\s\S]*?window\.__TEXTER_AUTH_RESTORED = true;\s*window\.__TEXTER_MODULE_READY = true;\s*window\.__qovarkStartupHud\?\.\("ready"\)/);
});

test("startup reuses the real three-ring loading HUD and theme-aware core",()=>{
  const box=html.match(/<div id="qovarkStartupHud">([\s\S]*?)<script id="qovark-startup-script">/)[1];
  assert.match(box,/class="qs-hud thinking"/);
  for(const ring of [1,2,3]) assert.match(box,new RegExp('class="ring ring'+ring+'"'));
  assert.match(box,/<div class="center-logo">QOVARK<\/div>/);
  assert.doesNotMatch(box,/qs-spinner|qs-track/);
  assert.match(html,/qovarkStartupHud \.qs-hud \.ring1\{border-color:var\(--qv-hud-cyan/);
});
