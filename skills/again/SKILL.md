---
name: again
description: Recheck only the broken steps and steps with issues from the latest bugless run, after fixes. Use when the user says the fixes are done and wants to check them.
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../bugless/server.js":*), Bash(node --version)
---

Read `${CLAUDE_SKILL_DIR}/../bugless/SKILL.md` and follow it exactly as if it had been called with the arguments `again $ARGUMENTS`. `${CLAUDE_SKILL_DIR}` in that file means `${CLAUDE_SKILL_DIR}/../bugless`.
