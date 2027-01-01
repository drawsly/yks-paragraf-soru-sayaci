# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Working assumption, inferred from the request because no interview response was available: YKS candidates practicing Turkish paragraph questions independently on a local computer.

## Product Purpose

Help a learner time paragraph-question practice, add a short note, and review session history and pace.

## Positioning

The requested MVP keeps the learner's records on their own machine in a server-side file or SQLite database, rather than in browser storage or a hosted account.

## Operating Context

The learner chooses a book and test, times a practice session with optional question laps and a short note, finishes to save it automatically, and reviews or deletes past records.

## Capabilities and Constraints

- Confirmed: a `Date.now()`-based timer, automatic session recording on finish, optional notes, history with average seconds per question, and record deletion.
- Confirmed: Space/N/R timer shortcuts, per-question lap times, persistent book management with book/test session context, and a statistics view summarizing pace, weekly activity, and book-level history.
- Confirmed: Node.js with Express and a lightweight HTML/CSS/Vanilla JS interface; Docker Compose serves the app at `localhost:3000`.
- Confirmed: question counts are derived from recorded laps; statistics summarize total practice time, pace, the last seven days of activity, and book-level sessions.
- Confirmed: records and the book list are persisted in server-side JSON files under `data/` and mounted from the host; browser storage must not hold application records.
- Working assumption, inferred from the MVP scope: this is a practice-tracking tool, not a question authoring or answer-grading system.
- Working assumption, inferred from the requested file-based option: JSON file persistence is suitable for this single-user local deployment.

## Brand Commitments

No name, logo, or existing brand direction was provided.

## Evidence on Hand

The feature list and deployment/data constraints in the user's request. No real learner records or external performance claims were provided.

## Product Principles

- Keep practice progress under the learner's local control.
- Make the timer's running, paused, and completed states clear.
- Make saved results quick to scan and easy to remove.
- Keep setup lightweight and reproducible with Docker Compose.
