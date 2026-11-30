# QOVARK public website

Official public website for QOVARK.

## Visual direction

The public site uses a dark navy foundation with restrained cyan, blue and violet accents. The homepage hero pairs one editorial office photograph on the left with an editable QOVARK orbit/workspace illustration on the right. Navigation, headings, buttons, workspace labels and all other interface copy remain HTML/CSS rather than being baked into an image.

### Homepage hero photograph

- **Photographer:** Oktay Köseoğlu
- **Photo page:** https://www.pexels.com/photo/woman-working-on-laptop-at-night-in-modern-office-30215684/
- **Subject:** A professional working on a laptop in a dimly lit modern office at night.
- **License:** Pexels License. Pexels states that its photos are free to use, including on websites and apps, with no attribution required. The license prohibits implying endorsement by identifiable people or brands and restricts certain resale/redistribution uses.
- **Implementation:** The image is served from the Pexels image CDN, with a dark overlay and responsive cropping so the hero text and real UI remain readable.

### Other page visuals

Fast Chat, Deep Analysis, Expert Review, Files & Pages, About, Security and FAQ use QOVARK's own feature-specific SVG illustrations. These were retained instead of applying unrelated generic photography to every page.

## Responsive design

The marketing site has separate desktop, tablet and phone rules. The homepage orbit panel is side-by-side with the hero copy on larger screens and stacks below the introduction on smaller screens. Text, buttons, navigation, interactive workflow guide and feature details remain accessible HTML elements.

## Implementation boundary

This repository contains the public-facing marketing site and the workspace HTML. Visual polish changes should not alter authenticated workspace behaviour or expert-review security workflows unless a separate functional task explicitly requires it.
