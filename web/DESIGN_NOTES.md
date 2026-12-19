# Compass: design notes

The console is a claims desk tool, so it borrows from operational products (Linear, Stripe Dashboard, Intercom Inbox) rather than chat apps. These are the principles applied, and where.

1. **A workspace, not a chat stream.** Each question and answer is one case card. The question sits in a small header line (who asked, when). The answer leads with its value in large type (`₹31,210`), then a one-line verdict, then the explanation. Assessors look for the number first and read the reasoning second.

2. **Every claim points to its clause.** Inline numbered citations `[1]` are added after the clause or schedule the answer names. They match the numbered list in the Sources tab. Clicking a number opens that clause in the inspector, or expands the footnote for customers. Each card also shows the governing status (`In force · Effective 1 Oct 2026`) and, for staff, `Figures verified 100%` from `grounding`.

3. **One accent, colour for meaning only.** Warm-neutral stone greys carry the UI, with one deep-teal accent for primary actions, the current location and citations. Green, amber and red appear only as status (in force, flagged or superseded, unreadable). There are no gradients, glows or decorative icons. Light theme comes first. The dark theme uses lifted surfaces (`#181716` on `#0f0e0d`) and lighter tints instead of inverted colours.

4. **A tight type scale with tabular numbers.** Inter via `next/font`, at 12/13/14/16/20/28 only. Money and counts use `tabular-nums` and are right-aligned in tables, so digits line up. Clause references in tables are muted monospace, so they read as metadata, not content.

5. **Hairlines, not boxes in boxes.** Structure comes from 1px borders, an 8px spacing grid and dividers inside one container (for example the quick-action list and the stats strip). Shadows only appear on things that float, such as menus, sheets and the focused composer.

6. **Progressive disclosure.** The worksheet and next steps are collapsible sections inside the card, using a `grid-template-rows` reveal. Clause text is hidden until a source is opened. The trace lives in its own tab. A busy desk sees the answer first and asks for detail when it needs it.

7. **Declining calmly.** A declined answer gets a neutral card with a lock icon, a plain reason and "What I can help with" rows that fill the composer. There is no red alarm. Declining is expected behaviour, not an error.

8. **Honest loading.** The skeleton card names the stages the service actually runs (checking access, planning, reading the policy documents, calculating, verifying figures). It shows the elapsed seconds and has a Cancel button, and the send button turns into Stop while a request is in flight.

9. **Motion with purpose.** Hovers and presses take 150ms ease-out (`cubic-bezier(.23,1,.32,1)`), and buttons scale to 0.97 on press. Menus scale from their trigger (`origin-bottom-left` on the account menu). Cards and panels enter in 250ms with a 4px rise. Sheets slide from the edge they belong to. `prefers-reduced-motion` turns all of it off.

10. **Hit areas and focus.** Interactive rows are at least 40px tall, and on mobile at least 44px. Icon buttons and citation markers extend their hit area with pseudo-elements, so the layout doesn't change. Every control has a visible `:focus-visible` ring in the accent colour. Icon-only buttons have labels, and menus and tabs use proper ARIA roles.

11. **Identity as an account menu.** The role and user switcher sits in the sidebar footer, the way a real product's account menu does: avatar initials, name, ID and role, plus "Custom ID…" and the theme switch. Switching user starts a new conversation, so answers never leak across roles.

12. **The same product at every width.** Below 768px the sidebar becomes a left sheet. Below 1024px the inspector becomes a bottom sheet opened by "Sources". Inputs use 16px text on mobile, which stops iOS from zooming in. Wide tables scroll inside their own region, not the page.

13. **The inspector appears with the first answer.** Before anything has been answered, the conversation takes the full width and there is no Sources panel or Sources button. Once an answer arrives, the inspector slides in with that answer's sources, and it follows whichever answer is selected after that.

## Brand

**Name and mark.** Compass. The mark is a compass needle pointing at a section sign (§): the answer is steered to the clause that decides it. It sits on a deep-teal rounded square (radius 8 on a 32 grid). The solid north half of the needle points at the §, and the south half is the same white at 50%. The § is drawn as a stroke path, so it renders the same without a font. The geometry lives in `components/brand/Logo.tsx` (`Mark`, `Logo`) and is repeated in `app/icon.svg` (favicon). `public/apple-icon.png` (180px) and `public/og.png` (1200×630) are rendered from the same paths. The wordmark is "Compass" in Inter Semibold, tracking −0.02em, always in `--ink`.

**Tagline.** "Claims answers from the clause that decides it." The title template is "Compass — Claims answers from the clause that decides it", and inner pages use "%s · Compass".

**Colour tokens** (light / dark; defined once in `app/globals.css`):

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#fafaf9` | `#0f0e0d` | Page |
| `--surface` | `#ffffff` | `#181716` | Cards, panels |
| `--surface-2` / `-3` | `#f5f5f4` / `#eeedeb` | `#201e1d` / `#2a2826` | Hover, wells, selected rows |
| `--line` / `--line-strong` | `#e7e5e4` / `#d6d3d1` | `#292624` / `#3a3633` | Hairlines, input borders |
| `--ink` / `-2` / `-3` | `#1c1917` / `#57534e` / `#736b66` | `#f5f5f4` / `#c4bfbb` / `#958e89` | Text, secondary text, metadata |
| `--accent` | `#0d6b69` | `#5cbcb5` | The only brand colour: primary actions, current location, citations, the mark |
| `--accent-soft` | `#e8f3f2` | `#15302e` | Citation chips, selected states |
| `--green` / `--amber` / `--red` | `#15803d` / `#a14f05` / `#b42318` | lighter tints | Status only (in force, flagged, unreadable) |

**Type.** Inter (via `next/font`). The product UI uses 12/13/14/16/20/28. The landing page adds display sizes 34 (section titles), 38–58 (hero, tracking −0.035em) and 26–30 (proof figures). Money and counts always use `tabular-nums`.

**Radius.** 6px for controls (buttons, inputs, chips at 5px), 8px for rows and small cards, 12px (`rounded-xl`) for primary cards and the landing preview, and 16px for the closing call-to-action band. The mark is 8 on 32 (25%).

**Elevation.** `--shadow-card` (1px, light only) on resting cards. `--shadow-pop` only on things that float: menus, sheets, the focused composer and the hero preview.

**Motion.** Interactions take 150ms on `cubic-bezier(.23,1,.32,1)` and buttons scale to 0.97 on press. Panels enter in 250ms with a 4px rise. The landing hero rises 8px over 520ms, with the preview 90ms behind. Landing sections reveal on scroll through `animation-timeline: view()` where the browser supports it, and are simply visible elsewhere. `prefers-reduced-motion` turns all of it off.

**Voice.** Plain English, short sentences, no hype words, no emoji. The numbers are real results from this project's evaluation runs.
