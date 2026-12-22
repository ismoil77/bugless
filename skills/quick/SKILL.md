---
name: quick
description: Quick manual check (at most 7 steps) of the feature built in this session, on the bugless page. Use when the user wants a fast smoke check before moving on.
argument-hint: "[focus]"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../bugless/server.js":*), Bash(node "${CLAUDE_SKILL_DIR}/../bugless/facts.js":*), Bash(node "${CLAUDE_SKILL_DIR}/../bugless/preflight.js":*), Bash(node --version)
---

Read `${CLAUDE_SKILL_DIR}/../bugless/SKILL.md` and follow it exactly as if it had been called with the arguments `quick $ARGUMENTS`. `${CLAUDE_SKILL_DIR}` in that file means `${CLAUDE_SKILL_DIR}/../bugless`.
