# QOVARK public website

Official public website for QOVARK.

## Product-led visual system

The public website is built around the real QOVARK workspace structure rather than a flat collection of promotional cards.

### Homepage

- `index.html` uses an editorial workplace photograph beside a switchable HTML/CSS workspace preview.
- The preview demonstrates Fast Chat, Deep Analysis, Services and Your Work. Sample labels make clear that it is not a live account or processing session.
- Workflow, Files, Pages, Alerts and the Expert Review security boundaries are explained below the hero.
- The workspace actions remain real links to the sign-in and account creation routes.

### Homepage photograph

- **Photographer:** Oktay Köseoğlu
- **Pexels photo:** https://www.pexels.com/photo/young-woman-working-on-laptop-at-night-desk-30215685/
- **Subject:** A woman working on a laptop under warm desk lighting in a dark modern office.
- **License:** Pexels identifies the image as free to use. Its license permits use on websites and apps without mandatory attribution, while restricting implied endorsement by identifiable people or brands and other specified uses.
- **Implementation:** Served in responsive sizes from the Pexels image CDN, with a dark overlay and separate HTML text and controls.

### Product and information pages

Fast Chat, Deep Analysis, Expert Review, Files & Pages, About, Security and FAQ share one header, navigation, theme control, visual system and footer. Existing product-preview mockups and feature-specific SVGs are retained where they explain the correct workflow. Security copy keeps the distinction between device-side Expert Review encryption and other account/workspace controls.

## Responsive behaviour

The homepage has separate desktop, tablet and phone layouts. The hero workspace preview moves below the introduction at tablet and phone widths; its sidebar becomes a horizontal tab row on small screens. Secondary pages stack their hero copy and product preview on smaller screens. Motion follows the user's reduced-motion preference.

## Files

- `index.html`: public homepage.
- `site-v4.css`: homepage design system, workspace preview and responsive layouts.
- `site-v4.js`: shared theme, mobile navigation, preview tabs, task guide and reveal transitions.
- `site-v4-pages.css`: shared design rules for product and information pages.
- `fast-chat.html`, `deep-analysis.html`, `expert-review.html`, `files-and-pages.html`, `about.html`, `security.html`, `faq.html`: secondary product and information pages.
- `site-account.js` and `site-account.css`: desktop-only account continuity in public navigation. The public pages read the same Firebase Auth session as the workspace; phone navigation is not modified.
- `qovark-workspace.html`: actual workspace. Its account handoff waits for Firebase's initial auth state before deciding whether sign-in is needed. The workspace layout and feature actions are not redesigned by this account handoff.

Keep all visible copy, navigation and actions as HTML. Do not present the illustrative landing-page preview as a live product session.
