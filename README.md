# Guest Identity — Alkei.Systems

Functional browser-only demonstration v0.1 for guest-profile deduplication. All sample records are synthetic. The demo includes candidate scoring, conflict detection, manual review, reversible merges, source history and audit/quality views.

## Run
Open `public/index.html` in a modern browser, or serve the `public` directory with any static web server. No dependencies or API keys are required.

## Scope and limitations
This is a demonstration, not a production integration with TapTable. Roles, tenant boundaries and persistence are simulated client-side; real data must not be entered. The similarity score is heuristic, not a calibrated probability. Server-side authorization, database transactions, secure auditing and integration are pilot work. Test results are from synthetic data only.
