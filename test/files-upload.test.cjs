// Regression tests for Files-tab uploads: a signed-in upload must be saved through the backend
// (otherwise the file exists only in page memory and vanishes at the next workspace refresh).
// Run with: node --test test/files-upload.test.cjs
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const html = fs.readFileSync(path.join(__dirname, "..", "qovark-workspace.html"), "utf8");
const part = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i + a.length); assert.ok(i >= 0 && j > i, "source markers not found: " + a); return html.slice(i, j); };

class FakeInput { constructor(files) { this.id = "filesUploadInput"; this.files = files; this.value = "x"; } }
function setup({ signedIn = true, response, reject, folderId = null } = {}) {
  const log = { requests: [], toasts: [], reloads: 0, renders: 0, stopped: 0, hud: 0 };
  let listener;
  const ctx = vm.createContext({
    HTMLInputElement: FakeInput, FormData, File, Array, Error, String, Promise,
    document: { addEventListener: (type, fn, capture) => { if (type === "change") listener = { fn, capture }; }, getElementById: () => ({}) },
    auth: { currentUser: signedIn ? { uid: "u1" } : null },
    currentFolderId: folderId,
    pxxlRequest: async (route, options) => { log.requests.push({ route, options }); if (reject) throw reject; return response; },
    loadPxxlWorkspace: async () => { log.reloads++; },
    renderFiles: () => { log.renders++; },
    feedbackMessage:(error,context,fallback)=>require("../workspace-feedback").describe(error,{context,fallback,offline:false}),
    showToast: m => log.toasts.push(m), showHUD: () => log.hud++, hideHUD: () => log.hud--
  });
  vm.runInContext(part("  // Signed-in Files uploads must be stored", "  // TEXTER uses the dedicated workspace verification API."), ctx);
  const send = async names => {
    const input = new FakeInput(names.map(n => new File(["x"], n)));
    const event = { target: input, preventDefault() {}, stopImmediatePropagation() { log.stopped++; } };
    await listener.fn(event);
    return input;
  };
  return { log, send, listener: () => listener, ctx };
}

test("signed-in upload is sent to the backend, then the list is reloaded", async () => {
  const t = setup({ response: { success: true, files: [{ id: "d1" }, { id: "d2" }] } });
  const input = await t.send(["a.pdf", "b.png"]);
  assert.equal(t.listener().capture, true, "must run before the local-only handler");
  assert.equal(t.log.stopped, 1, "local-only handler is skipped for signed-in users");
  assert.equal(t.log.requests.length, 1);
  assert.equal(t.log.requests[0].route, "/api/files/upload");
  assert.equal(t.log.requests[0].options.method, "POST");
  assert.deepEqual(t.log.requests[0].options.body.getAll("files").map(f => f.name), ["a.pdf", "b.png"]);
  assert.equal(t.log.requests[0].options.body.has("folderId"), false);
  assert.equal(t.log.reloads, 1, "list comes from the server, so the file survives refreshes");
  assert.equal(input.value, "", "input is reset so the same file can be picked again");
  assert.match(t.log.toasts.at(-1), /2 files saved/);
  assert.equal(t.log.hud, 0, "loading indicator is always cleared");
});

test("uploads inside a folder send the folder id", async () => {
  const t = setup({ folderId: "folder9", response: { success: true, files: [{ id: "d1" }] } });
  await t.send(["a.pdf"]);
  assert.equal(t.log.requests[0].options.body.get("folderId"), "folder9");
});

test("failures and unconfirmed saves are reported, never shown as saved", async () => {
  const failed = setup({ reject: new Error("storage down") });
  await failed.send(["a.pdf"]);
  assert.equal(failed.log.reloads, 0); assert.equal(failed.log.toasts.at(-1), "storage down"); assert.equal(failed.log.hud, 0);
  const partial = setup({ response: { success: true, files: [{ id: "d1" }] } });
  await partial.send(["a.pdf", "b.pdf"]);
  assert.equal(partial.log.reloads, 0); assert.match(partial.log.toasts.at(-1), /did not confirm/);
});

test("more than 10 files is refused before anything is sent; guests keep the local flow", async () => {
  const many = setup({ response: { success: true, files: [] } });
  await many.send(Array.from({ length: 11 }, (_, i) => "f" + i));
  assert.equal(many.log.requests.length, 0); assert.match(many.log.toasts.at(-1), /up to 10/i);
  const guest = setup({ signedIn: false, response: {} });
  await guest.send(["a.pdf"]);
  assert.equal(guest.log.requests.length, 0); assert.equal(guest.log.stopped, 0, "guest event is left to the local handler");
});

function photoSetup({ signedIn, destination = "files" }) {
  const log = { saved: [], local: [], toasts: [], attached: [] };
  const ctx = vm.createContext({
    File, Date, Math, String, Promise,
    FileReader: class { readAsDataURL() { setTimeout(() => this.onload({ target: { result: "data:image/jpeg;base64,AAAA" } }), 0); } },
    auth: { currentUser: signedIn ? { uid: "u1" } : null },
    cameraScanMode: false, cameraTargetDestination: destination, currentFolderId: null,
    myFilesData: { unshift: item => log.local.push(item) },
    qovarkSaveFilesToAccount: async files => { log.saved.push(files); return true; },
    renderFiles: () => {}, document: { getElementById: () => ({}) },
    setAttachment: (url, name) => log.attached.push(name), stageFastChatFile:async file=>log.attached.push(file.name), showToast: m => log.toasts.push(m),
    openQovarkScanCropper: () => {}
  });
  vm.runInContext(part("  async function processCameraPhoto(file) {", "  // ==================== QOVARK DOCUMENT SCAN CROP EDITOR"), ctx);
  return { log, take: async file => { await vm.runInContext("processCameraPhoto", ctx)(file); await new Promise(r => setTimeout(r, 5)); } };
}

test("Take Photo into Files saves to the account when signed in (named, not kept only in memory)", async () => {
  const t = photoSetup({ signedIn: true });
  await t.take(new File(["x"], "", { type: "image/jpeg" }));
  assert.equal(t.log.saved.length, 1);
  assert.match(t.log.saved[0][0].name, /^Photo_.*\.jpg$/, "an unnamed camera file gets a name");
  assert.equal(t.log.local.length, 0, "no memory-only copy that would vanish at refresh");
  assert.equal(t.log.toasts.length, 0, "the upload reports its own result; no false 'Saved' toast");
});

test("Take Photo keeps the local behaviour for guests and for chat attachments", async () => {
  const guest = photoSetup({ signedIn: false });
  await guest.take(new File(["x"], "p.jpg", { type: "image/jpeg" }));
  assert.equal(guest.log.saved.length, 0); assert.equal(guest.log.local.length, 1);
  const chat = photoSetup({ signedIn: true, destination: "chat" });
  await chat.take(new File(["x"], "p.jpg", { type: "image/jpeg" }));
  assert.equal(chat.log.saved.length, 0); assert.deepEqual(chat.log.attached, ["p.jpg"]);
});

function workspaceSetup({ folderId, workspace }) {
  const log = { folderRenders: [], mainRenders: 0, closed: 0 };
  const overlay = { classList: { remove: () => log.closed++ } };
  const ctx = vm.createContext({
    Array, String, Date, Error,
    auth: { currentUser: { uid: "u1" } }, currentFolderId: folderId, myPagesData: [], myFilesData: [],
    texterWorkspaceLoaded: false,
    pxxlRequest: async () => workspace,
    mapPxxlPage: x => x, formatRelativeTime: () => "now", saveOfflineWorkspaceSnapshot: () => {},
    renderPages: () => {}, renderDeepWorkFileZone: () => {}, showToast: () => {},
    renderFiles: (container, parent, search) => { if (container) log.folderRenders.push({ parent, search }); else log.mainRenders++; },
    document: { getElementById: id => id === "folderFileList" ? { id } : id === "folderSearchInput" ? { value: "inv" } : id === "folderOverlayView" ? overlay : null }
  });
  vm.runInContext(part("  const QOVARK_REPORT_STATUSES", "  async function loadPxxlAlerts()"), ctx);
  return { log, ctx, load: () => vm.runInContext("loadPxxlWorkspace", ctx)({ quiet: true }), get folder() { return vm.runInContext("currentFolderId", ctx); } };
}

test("a workspace refresh also redraws the open folder (so deletes and new subfolders show up)", async () => {
  const t = workspaceSetup({ folderId: "fo1", workspace: { folders: [{ id: "fo1", name: "A" }], files: [] } });
  await t.load();
  assert.equal(t.log.mainRenders, 1);
  assert.deepEqual(t.log.folderRenders, [{ parent: "fo1", search: "inv" }], "folder list redrawn, keeping its search text");
  assert.equal(t.folder, "fo1");
});

test("if the open folder no longer exists on the server, the folder view is closed", async () => {
  const t = workspaceSetup({ folderId: "gone", workspace: { folders: [{ id: "fo1", name: "A" }], files: [] } });
  await t.load();
  assert.equal(t.log.folderRenders.length, 0); assert.equal(t.log.closed, 1); assert.equal(t.folder, null);
});

const stored = (id, name, size = 2048) => ({ id, title: name, status: "stored", source_files: [{ file_name: name, size }], size });
const job = (id, name, status = "processing", size = 2048) => ({ id, title: name, status, source_files: [{ file_name: name, size }], size });
async function filesAfterLoad(workspace) {
  const t = workspaceSetup({ folderId: null, workspace });
  await t.load();
  const plain = value => JSON.parse(JSON.stringify(value)); // vm results live in another realm
  return { files: plain(vm.runInContext("myFilesData", t.ctx)).filter(i => i.type === "file").map(i => i.id), pages: plain(vm.runInContext("myPagesData", t.ctx)).map(p => p.id) };
}

test("Files lists a saved file once after it is sent to Deep Analysis; the report stays in Pages", async () => {
  const r = await filesAfterLoad({ folders: [], files: [stored("d1", "contract.pdf"), job("j1", "contract.pdf")] });
  assert.deepEqual(r.files, ["d1"]);
  assert.deepEqual(r.pages, ["j1"]);
});

test("Files keeps a report whose file was never saved, and different files with the same name or other sizes", async () => {
  assert.deepEqual((await filesAfterLoad({ folders: [], files: [job("j1", "direct.pdf")] })).files, ["j1"], "direct device upload: the report is the only copy");
  assert.deepEqual((await filesAfterLoad({ folders: [], files: [stored("d1", "a.pdf", 100), job("j1", "a.pdf", "completed", 999)] })).files.sort(), ["d1", "j1"], "same name but a different size is a different file");
  assert.deepEqual((await filesAfterLoad({ folders: [], files: [stored("d1", "a.pdf"), stored("d2", "a.pdf")] })).files.sort(), ["d1", "d2"], "two saved copies are never hidden");
});
