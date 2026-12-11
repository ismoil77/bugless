---
name: pick
description: Suggest which bugless templates and rules fit the current change, without starting a run. Use when the user asks what to check, which edge cases matter, or before writing tests by hand.
argument-hint: "[focus]"
---

# bugless pick

1. Look at the change: `git status --short`, `git diff HEAD --stat`, then the diff of the files that matter (no commits yet: `git diff` and `git diff --cached`). Use the conversation too. Narrow to `$ARGUMENTS` if given.
2. Choose templates with `${CLAUDE_SKILL_DIR}/../../rules/choose-templates.md` from `${CLAUDE_SKILL_DIR}/../../templates/` and the project's `.bugless/templates/` (project ones win).
3. Read the chosen templates, `${CLAUDE_SKILL_DIR}/../../rules/always.md` and `.bugless/rules.md` if it exists.
4. Reply with:
   - the templates you chose, one line each with the reason taken from the diff (`file`);
   - the 5–10 checks from them that matter most for this exact change, most risky first, each one line;
   - the items of `always.md` this change touches;
   - one line: "Run `/bugless` to check them on the page" (or `/bugless:quick`, `/bugless:ui`, `/bugless:api` when one fits better).
   Write in the language of the conversation. Do not start servers or write files.
