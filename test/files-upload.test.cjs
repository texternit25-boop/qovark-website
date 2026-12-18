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
    showToast: m => log.toasts.push(m), showHUD: () => log.hud++, hideHUD: () => log.hud--
  });
  vm.runInContext(part("  // Signed-in Files uploads must be stored", "  // Human Services now uses"), ctx);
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
