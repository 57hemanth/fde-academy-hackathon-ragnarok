# ClauseGuard console: design notes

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
