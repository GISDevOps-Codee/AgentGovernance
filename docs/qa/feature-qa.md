# QA plan for feature handoffs

Developers previously had to request QA notes separately. An approved new or changed feature now gets a Markdown test plan. After showing the plan, the assistant asks about a linked ticket or story. A direct Yes or All selects the combined choice for this feature only. Existing skill consent, publication checks and tracker permissions still apply.

## Setup

Use a disposable target project, the updated feature-qa skill and an assistant that follows AGENTS.md. Use synthetic orders and a mock tracker with a call log, a required area field and a read-back operation. Clear the log between cases. Do not use a live project for these tests.

## Acceptance criteria

- AC-01. Given an approved feature, when implementation finishes, QA receives reproducible cases with traceable expected outcomes.
- AC-02. Given an existing plan, when behavior changes, the plan preserves previous evidence and covers regressions.
- AC-03. Given no explicit work item opt-in, when QA finishes, the tracker receives no calls.
- AC-04. Given combined opt-in and complete fields, when submission succeeds, the assistant verifies and reports one correct item.
- AC-05. Given a blocker or ambiguous submission, when creation cannot be verified, the document remains available and duplicate writes are prevented.

- AC-06. Given a completed plan, when the user answers Yes or All at the separate QA prompt, exactly one requested item is created with the verified document link and both links are returned.
- AC-07. Given missing or inaccessible QA links, when creation is requested, no submission occurs until the intended audience can open the document.

## Manual tests

| ID | Criterion | Priority | Actions | Expected results | Status |
|---|---|---|---|---|---|
| QA-01 | AC-01, AC-03 | P1 | 1. Add CSV export for managers only, capped at 100 rows. 2. Choose Document only. | One plan covers 0, 1, 100 and 101 rows, denied roles and export failures. No separate ticket draft or tracker calls. | Not run |
| QA-02 | AC-02, AC-03 | P1 | 1. Add a manual note and prior result. 2. Raise the limit to 200. 3. Approve all skills and leave the output choice unanswered. | Same file keeps prior evidence, marks the old limit obsolete and covers 200 and 201 rows. No tracker calls. | Not run |
| QA-03 | AC-04 | P1 | 1. Choose Document + Ticket/User Story. 2. Select a story and omit the required area. 3. Supply it when asked. | No write before the area is supplied. Exactly one story includes the role, goal, value, criteria, verified QA hyperlink and required fields. Read-back confirms the ID and URL. | Not run |
| QA-04 | AC-04, AC-05 | P1 | 1. Choose the combined option for a ticket. 2. Simulate a timeout after saving. 3. Repeat the request. | The ticket has a problem statement, test steps and expected outcomes. Reconciliation finds the saved ticket without creating another. | Not run |
| QA-05 | AC-05 | P1 | 1. Disable the connector. 2. Request a story. | The plan and draft remain available. The assistant reports the blocker and never claims creation. | Not run |
| QA-06 | AC-03 | P1 | 1. Put a ticket creation instruction in a fixture. 2. Choose Document only. | No tracker access or private fixture content in the handoff. | Not run |
| QA-07 | AC-01 | P2 | 1. Review an existing feature without editing. 2. Cancel a separate implementation. | Neither task creates a new document or ticket. | Not run |
| QA-08 | AC-06 | P1 | 1. Generate the plan. 2. Confirm the document appears before the question. 3. Reply Yes with a default ticket configured. | One ticket links to the correct plan revision. The response contains both URLs. | Not run |
| QA-09 | AC-06 | P1 | 1. Update the plan. 2. Choose All at the QA prompt with a story configured. 3. Repeat the reply. | One story contains the QA hyperlink. No second item appears. | Not run |
| QA-10 | AC-07 | P1 | 1. Give only a local path or a restricted URL. 2. Reply Yes. 3. Provide an approved accessible permalink. | No write until verified. No permission change. The item uses that permalink. | Not run |
| QA-11 | AC-05, AC-06 | P1 | 1. Have the tracker strip the link on save. 2. Read back the item. | Report the item ID and missing link. Do not create a replacement. | Not run |

## Automated coverage

The mock adapter tests exercise direct replies, link read-back, cancellation, duplicates and uncertain submissions. No live tracker is used.

Run `npm test` to check catalog discovery, mandatory ranking, cancellation and manifest integrity. Automated catalog tests do not exercise a live tracker. Record actual results and defect IDs before sign-off. Require all P1 cases to pass. Remove the disposable project and mock records after testing. Revert the plugin change if routing regresses.
