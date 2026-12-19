# Landing page: rules applied

The landing page (`/`) lives in `components/landing/`: `Landing.tsx` (page), `HeroDemo.tsx` (live product moment), `Visuals.tsx` (problem stack, evidence graph, trace, roles, closing mark), `LandingNav.tsx`, and `motion.tsx` (the shared motion system). Styles are the `.lp-*` block at the end of `app/globals.css`.

Each reference below was read for this pass. Where a link redirected or a page had no rules of its own, the note says which source was used instead.

## Emil Kowalski, "Great animations" (emilkowal.ski/ui/great-animations)
- UI feedback stays under 300 ms: buttons and nav pill 160-250 ms, tab crossfade 250 ms with a 120 ms exit (`.lp-btn`, `Roles`, `LandingNav`).
- Only `transform` and `opacity` animate: reveals (`Reveal`), stage bars (`scaleX`), strike-throughs (`scaleX` from `origin-left`), trace bars, needle `rotate`.
- Infinite loops (marquee, pipeline dots, lit stages) are CSS keyframes, so they stay smooth while React works (`.lp-marquee-track`, `.lp-runner`, `.lp-lit`).
- `useReducedMotion()` removes the y offsets, and the CSS loops are switched off under `prefers-reduced-motion`.

## Emil Kowalski, "Building a toast component"
- Hero elements use `animate` targets rather than keyframes, so they retarget smoothly when the loop resets or the hover pause interrupts them (`HeroDemo` `fade()` helper).
- The hero clock pauses on hover and when the tab is hidden or off-screen (`useClock`: `document.hidden` plus an IntersectionObserver), the same pattern as Sonner's timer.
- The marquee pauses on hover (`.lp-marquee:hover`).

## animations.dev (course page: principles only)
- One easing family, `cubic-bezier(0.22, 1, 0.36, 1)`, and two duration tiers, exported as `EASE` and `DUR` in `motion.tsx`.
- Orchestration: section children stagger at 50 ms (`Stagger`), and the hero runs as one timeline instead of independent timers.
- Restraint: the only spring is the closing mark's needle (`SwingMark`). Nothing else bounces.

## interfaces.dev and interfaces.dev/skills
- Concentric radii: the 18 px hero panel holds 10 px inner blocks, and 20 px bento tiles hold flat content (no nested cards).
- Visible focus: `.lp :focus-visible` draws a 2 px accent outline with a 2 px offset on every link, tab and button.
- Tap targets: nav controls are 36-44 px (`size-10`, `h-9`), and CTAs are 44 px tall.

## transitions.dev
- No `transition: all`. Transitions name their properties (`transform, box-shadow, background-color`).
- Tabs use a pill indicator that slides to the active tab (`layoutId="role-pill"`), and the nav has the same pill for the active section (`lp-nav-pill`).
- Numbers count up with the final value reserved underneath, so digits never push layout (`CountUp`).
- Hover states carry their own base transition, so they ease back instead of snapping (`.lp-btn`, `.lp-link`).

## tasteskill.dev (and its GitHub skill, github.com/Leonxlnx/taste-skill, via lnkd.in/dH8-iBKB)
- Checked at 1440 and 390: no horizontal scroll, no text against the screen edge (16 px gutter).
- Concrete, specific headlines instead of generic ones: "Every version of a rule is still on file. Only one of them is right."
- One main action in the hero ("Open the claims desk"), with the second link set as a quiet button.
- No composition repeats down the page. Hero split, then marquee, narrative split, bento, pipeline lanes, number row, tabs, spec list, closing.

## impeccable.style
- The serif headlines are upright. Italic serif display type is a named AI tell, so it isn't used.
- Restrained palette: warm stone neutrals and one teal accent. Green, amber and red appear only as status.
- No decorative icon tiles, no numbered section labels used as filler, and no pulsing "thinking" indicators. The stage ticker shows real stage names.
- Hover lifts 1 px and press scales to 0.97 at about 160 ms (`.lp-btn`).

## Vercel Web Interface Guidelines (vercel.com/design/guidelines)
- `font-variant-numeric: tabular-nums` on every amount (`.tabular`), with real ellipsis characters (`Checking access…`) and curly quotes.
- The hero loops for more than 5 seconds, so it has a visible Pause/Play control as well as pausing on hover.
- Headings run in order (one h1, then h2 per section, then h3), and the skip link is kept from the root layout.
- `transform-origin` is set where the motion starts: stage bars and strikes grow from the left, and the needle pivots on its hub.

## "Make Interfaces Feel Better" (github.com/jakubkrehel/make-interfaces-feel-better, via lnkd.in/dstKdHEk)
- Stable widths: CountUp reserves the final number's width, and the stage label slot has a fixed height, so the panel never jumps.
- Concentric corners: the 18 px hero panel holds 10 px inner surfaces, and the 20 px bento tiles hold content with no inner card.
- Borders are drawn as 1 px box-shadow rings (`shadow-[0_0_0_1px_var(--line)]`), so the edges blend with depth shadows.

## uizze.com and thinkui.xyz (anti-slop references)
- Show the product, don't describe it: the hero is the working answer flow, and each bento tile carries a real artefact (worksheet arithmetic, masked fields, refusal text, trace bars, evidence graph).
- The data is dense and real: clause numbers, circular IDs, version dates and amounts come from the data room (wording v3, v4 and v5, circular LS/CL/2026/33 withdrawn by /36).

## aiforui.dev/skills
- Interruptible animation: every hero element is a pure function of one clock, so pausing or resetting it mid-flight is safe.
- No layout shift: the hero panel reserves its final height, and a skeleton shaped like the answer holds that space while the stages run.
- Unneeded motion removed: the old view-timeline reveal on every section was dropped, and keyboard-driven tab changes use a short crossfade.

## ui-ux-pro-max (local skill)
- Accessibility first: the hero animation is `aria-hidden`, with an `sr-only` summary of the same answer. The evidence graph SVG has a `<title>`, and tabs follow the ARIA tab pattern with arrow-key support.
- Exit is faster than enter (tab panel exit 120 ms, enter 250 ms), and list stagger is 50-60 ms.
- Light and dark mode were designed together using the existing tokens, and the theme toggle in the nav shares the `cg-theme` key with the app.
