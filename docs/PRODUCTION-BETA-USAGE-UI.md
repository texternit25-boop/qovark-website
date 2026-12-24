# Premium usage UI — locked release

The production accounting backend is already deployed and locked. This website candidate reads only the existing authenticated `GET /api/workspace/beta/usage` and `GET /api/user/profile`. No enrollment, credit grants, payment calls, provider configuration or new server writes are introduced by viewing usage.

- Signed-in client with closed access: show planned daily/weekly limits as **not active**, never invent a balance or a reset.
- Eligible tester with active processing: show server-issued remaining replies, weekly allowance, balance, reservations and exact local-time resets. Used credits are shown only if the fixed plan and returned counts reconcile; otherwise the value is not reported. A wallet not yet issued is not equivalent to zero.
- Existing administrators: show separate account access, no tester cap or grant. The existing legacy lane remains untouched while the runtime is off. If the server enables metered admin processing, prevent the old unmetered submission lane from the UI.
- Signed-out or switched account: clear previous data; discard late responses. Unverified tester status blocks model processing without disabling saved work, navigation, copy, or viewing reports.
- Fast Chat, Deep Analysis, and TEXTER UI display current quota before new model calls, preserve server authorization, refresh after terminal actions and never automatically redispatch metered Fast Chat. TEXTER sends a request ID; local navigation is independent. Bounded beta disables edit/regenerate operations that would mutate saved conversation history before the new metered request is accepted.
- The production task API remains authoritative about scope, credit confirmation and eligible analysis. The candidate does not enlarge file/model scope.
- Desktop status badge and mobile account access; compact composer indicator and acknowledgement-free custom modal; no native popup. Light/dark, narrow viewport and scroll handling.

## Validation
`node --test test/workspace-beta-usage.test.cjs test/workspace-copilot.test.cjs test/workspace-viewport.test.cjs` — 45 passed. An additional 24 existing request journey/registration regressions passed with the independent VM fixtures updated to inject their explicit quota state. Two new refusal tests prove that a closed client does not send a model request or submit a legacy analysis request.

The optional `scripts/verify-beta-ui-browser.cjs` uses actual workspace markup, local scripted fixtures and blocks all remote network requests. Verified 22 layout checks at 320–1280 px, dark/light, short screens, account switching, quota exhaustion, admin separation, deterministic TEXTER and single-credit task gating. Screenshots are fictional; no real balances or AI usage.

Do not deploy fixture HTML or screenshot files. Full GitHub CI, a read-only signed-in smoke check and approval are required before website deployment. This is not authorization to enable testers, change wallet balances, or add provider credentials.
