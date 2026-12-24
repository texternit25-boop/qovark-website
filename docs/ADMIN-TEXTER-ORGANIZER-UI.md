# TEXTER administrator organizer
Website opens the versioned organizer protocol, retains existing local navigation, and shows the actual server-enabled state. Model-powered general replies are not enabled in the admin local organizer. Use the shortcuts or type commands such as:

- Which task should I work on next?
- Show my workspace progress; list projects; tasks in project Operations (use an existing name).
- Create project "Admin sandbox".
- Create task "Sample inventory" category Business.
- Rename task "Sample inventory" to "Inventory review".
- Move task "Inventory review" to project "Admin sandbox".

The assistant shows a confirmation card with the exact proposed change. Cancel does not write. Only explicit Confirm sends the short-lived signed token. Existing PIN rules are retained; the launcher offers the existing PIN overlay when the protected workspace needs unlocking. Successful confirmation refreshes the current owner workspace and task listing. Server-prepared owned-task navigation opens the real existing task; stale account and task state refuses. Switching accounts or closing the assistant clears proposals and aborts requests. Uncertain saves are reported without automatically retrying.

No tester grants, paid models, uploads, report submission, security changes, deletion or automatic external calls.

Local regressions: 45 existing/focused UI tests and 10 browser layout checks, using actual workspace markup plus companion backend organizer functions and fictional persistence. The browser test also proves cancel/confirm, create/rename/move, owned navigation, refresh and account switching. Run `scripts/verify-admin-organizer-browser.cjs` with `BACKEND_FIXTURE` pointing to the companion backend `test/fixtures/admin-organizer-fixture.cjs` and a supported local Playwright Chromium. The generated offline preview and screenshots must not be deployed.
