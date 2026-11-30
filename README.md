# QOVARK public website

Official public website for QOVARK.

## Homepage experience

The homepage is built around the actual QOVARK product structure rather than a flat set of promotional cards. Its hero pairs a real editorial workplace photograph with an HTML/CSS workspace preview. The preview has switchable Fast Chat, Deep Analysis, Services and Your Work screens; its sample status and content are clearly marked as illustrative, not live account data.

### Homepage photograph

- **Photographer:** Oktay Köseoğlu
- **Pexels photo:** https://www.pexels.com/photo/young-woman-working-on-laptop-at-night-desk-30215685/
- **Subject:** A woman working on a laptop under warm desk lighting in a dark modern office.
- **License:** Pexels License. The source page identifies the photo as free to use. Use must still follow the Pexels restrictions, including not implying that an identifiable person endorses QOVARK.
- **Implementation:** Served in responsive sizes from the Pexels image CDN, with a dark overlay and separate HTML text and controls.

## Product and content structure

The homepage explains:
- Fast Chat for everyday conversation.
- Deep Analysis for supported source material, task categories, instructions and structured reports.
- Expert Review as a separate workflow for eligible work, with its security boundaries clearly stated.
- Files, Pages and Alerts for the workspace activity around a task.

It also includes a keyboard-accessible illustrative workspace preview and a task guide. The preview does not connect to an account or submit requests.

## Responsive behaviour

The public homepage has dedicated desktop, tablet and phone layouts. The hero workspace preview stays beside the introduction at large sizes and moves below it at tablet and phone sizes. On phones, its navigation becomes a horizontally scrollable tab row. Motion respects the user's reduced-motion preference.

## Files

- `index.html`: public homepage.
- `site-v4.css`: homepage visual system and responsive layouts.
- `site-v4.js`: theme, mobile navigation, workspace preview tabs, task guide and scroll reveals.
- `site.css`, `site-v3.css`, `site.js`, `site-v3.js`: legacy public-page styles and behaviour still used by the existing secondary pages.
- `qovark-workspace.html`: actual workspace; it is not changed by this homepage redesign.

Do not imply that the homepage preview is a live product session. Keep all text, navigation and actions as HTML so they remain editable and accessible.
