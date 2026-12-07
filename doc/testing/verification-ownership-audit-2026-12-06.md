# Verification inventory ownership audit

Audit date: 2026-12-06

Inventory revision: `b3994202e006f482b6e53309047f3c708e59c4bf`

Related: [Issue #504](https://github.com/pkarlsso/FieldDay/issues/504), [parent #483](https://github.com/pkarlsso/FieldDay/issues/483)

This is an ownership **audit**, not test-execution evidence. The inventory at
the revision above contains 21 rows with `Unassigned` in the Test Owner column.
An issue assignee is not automatically the owner of an inventory test; the
team needs to confirm each assignment or approve retirement of obsolete tests.
No test below is claimed to have passed or to have been retired by this audit.

**Later inventory update:** [PR #606](https://github.com/pkarlsso/FieldDay/pull/606)
updated the inventory after this audit. The table below records the earlier
snapshot, not the current set of unassigned rows. Consult the
[verification test inventory](verification-test-inventory.md) for the latest
owners, retirement decisions, and evidence. An owner in the current inventory
does not by itself establish that a test was executed or passed.

| Inventory rows | Related work | Decision needed |
| --- | --- | --- |
| TC-FR9-01, TC-FR9-02, TC-FR9-03, TC-FR9-04 | [#550: real-device push timing](https://github.com/pkarlsso/FieldDay/issues/550) | Confirm the notification requirements, scope, and a willing owner for each row. |
| TC-NFR1-02 | [#543: physical-device discovery performance](https://github.com/pkarlsso/FieldDay/issues/543) | Confirm a test owner and access to the required devices and data. |
| TC-NFR1-03 | [#544: safe geospatial profiling](https://github.com/pkarlsso/FieldDay/issues/544), assigned to usriniva913 at audit time | Confirm whether Uma owns the inventory row and how to measure the target without profiling production. |
| TC-NFR4-01, TC-NFR4-02, TC-NFR4-03, TC-NFR4-04 | [#549: first-time-user study](https://github.com/pkarlsso/FieldDay/issues/549) | Confirm study ownership, participants, and which rows the study will cover. |
| TC-NFR3-02, TC-NFR3-03 | [#483: verification closeout](https://github.com/pkarlsso/FieldDay/issues/483) | Agree on an owner and safe staging/failover plan; do not run failure tests against production without an approved scope. |
| TC-FR6-01, TC-FR6-02, TC-FR6-03, TC-FR6-04 | [#468: inventory alignment PR](https://github.com/pkarlsso/FieldDay/pull/468) | Reconcile the legacy SheerID wording with current verification requirements; agree on replacement coverage or retirement and ownership. |
| TC-FR2-05 | [#483: verification closeout](https://github.com/pkarlsso/FieldDay/issues/483) | Confirm an owner and the expected relationship between discovery filters and recommendations. |
| TC-FR5-02, TC-FR5-03, TC-NFR1-04, TC-NFR1-05 | [#468: inventory alignment PR](https://github.com/pkarlsso/FieldDay/pull/468) | Reconcile references to Shaped with the current recommendation approach; confirm replacement criteria or retire obsolete rows with team approval. |

## Completion checklist for #504

- [ ] Recheck the current inventory and pending PRs; the row list above is a
  snapshot, not a guarantee of current status.
- [ ] Agree on a named owner for each retained test, or record an approved
  reason and replacement coverage for each retired test.
- [ ] Verify the current inventory rows and coordinate any further edits with
  the team; PR #468 has since merged.
- [ ] Review the inventory again and confirm no test remains silently ownerless.

Rows that need devices, participants, credentials, or external resources remain
unverified until their owners execute them and record real evidence separately.
