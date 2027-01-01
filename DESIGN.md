# Design system

## Surface

- Mode: Operate.
- Working audience assumption: a YKS candidate practicing Turkish paragraph questions at a personal study desk.
- The task is the interface's organizing principle: start a focused timed set, optionally add a note, scan the ledger.

## Visual world

The page borrows the practical grammar of an exam answer sheet and a study record: cool, pale paper; ink-blue rules and labels; vermilion only for the active timer and primary action. Use thin dividers and ruled rows rather than nested cards, and let tabular numerals make measured values easy to compare. The app title “Paragraf Defteri” is an implementation label, not a confirmed product brand.

## Tokens and type

- Page ground: `#edf1f2`; paper: `#fbfcfa`.
- Ink: `#142a3b`; secondary text: `#52636d`; rules: `#c7d1d5`.
- Action/live state: `#c94327`, with `#a93620` for hover.
- UI text uses the native system sans-serif stack. Timer and measured figures use a system monospace stack with tabular numerals.

## Composition and behavior

- Keep one focused timer workbench as the primary surface; the only session input is an optional short note.
- Keep book management in a collapsible section, with the start dialog asking for a book and test number before timing begins. History owns the per-question lap details; statistics summarize time and pace from server-loaded records.
- Show recent study rhythm as a compact, accessible seven-day bar chart; on narrow screens keep its day labels and durations readable.
- Finishing a timer saves the session automatically. If persistence fails, preserve the session and note so the learner can retry or discard it.
- At 760px and below, tighten the timer workbench and keep the history ledger horizontally scrollable.
- The timer has explicit ready, running, paused, and completed states. Its one-time start motion is removed for reduced-motion users.
- Keep destructive deletion visually separate and confirm before removing a record. Surface API and persistence failures in the page.
- Use Turkish labels, semantic headings, keyboard-visible focus, and table headers associated with their columns.
