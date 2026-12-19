# Design notes

Principles applied in the ClauseGuard front end:

1. **Persona-first density.** Staff get a dense desk with an evidence and trace side panel at 1024 px and wider. Customers get a single narrow column, larger text and tap targets of at least 40–56 px, and friendly source names ("Policy wording v4 · clause C8").
2. **Every number has a source.** The value pill sits above the answer. Source chips open the exact evidence text in place, and for staff they also highlight it in the side panel. The worksheet shows the clause for each line.
3. **Colour means something.** Deep teal and navy are the brand colours. Amber is used only for data-quality flags and stale or excluded documents. Red is used only for the Declined tag, live recording and unreadable files. The declined explanation is set in a neutral panel so the tone stays calm.
4. **Honest waiting.** Loading shows staged hints, elapsed seconds and a progress bar, with shimmer skeletons that fade into the content. Requests time out after 90 s and show a retry card. Nothing is fabricated: an error never shows a partial answer.
5. **Motion with intent.** The named properties are opacity, transform, grid-template-rows and colours. `transition: all` is never used. Shared duration and easing tokens (`--duration-*`, `--ease-out`) drive the motion. Entries come in with a fade and small rise, evidence expands through grid rows with a rotating chevron, and buttons give press feedback. Everything is disabled under `prefers-reduced-motion`.
6. **Accessible by default.** There are labelled controls, `:focus-visible` rings and a skip link. Enter sends and Shift+Enter adds a line. `aria-live` announces answers, stages and voice status. Toggle buttons use `aria-pressed`, the speech toggle uses `role="switch"`, and tables have captions and scroll regions.
7. **Voice as a full path.** The mic fills the composer live and sends when speech ends. Asking by voice turns on "Speak answers". Speech prefers an en-IN voice and reads ₹ as "rupees". The answer card stays highlighted with its sources visible while it is read. Unsupported browsers get a clear message instead of a broken control.
8. **Responsive checks.** Layouts were checked at 390, 1280 and 1440 px with 16 px gutters and no horizontal page scroll. The persona chips scroll inside their own row on phones, the side panel becomes a bottom sheet, and the documents table becomes cards.
9. **Light and dark from one token set.** All colours are CSS variables, switched by `prefers-color-scheme`.
10. **Data room transparency.** Document health leads with a one-line summary and counts, then filters by status and reading method. Each row shows a reason for its status and a legibility meter.
