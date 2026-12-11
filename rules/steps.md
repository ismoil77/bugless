# How steps are written
- One step: one action and one checkable result. Short, in the user's language.
- The person only checks: starting the stand, logins, test data and files are prepared beforehand and listed in `prepared`.
- Name the prepared data in the step (`test@example.com`, "the file `bad-rows.xlsx`").
- Edge cases come from the templates, only where the change touches them.
- About 25 steps or fewer (quick: 7). Fewer, but each one meaningful.
