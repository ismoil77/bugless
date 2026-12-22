---
name: recheck
description: After fixes, recheck the broken steps and steps with issues of the latest finished bugless run and the passed steps a fix touched, with what was seen last time and what was fixed next to each step. Use when the user says the fixes are done and wants to check them.
argument-hint: "[run]"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../bugless/server.js":*), Bash(node "${CLAUDE_SKILL_DIR}/../bugless/facts.js":*), Bash(node "${CLAUDE_SKILL_DIR}/../bugless/touched.js":*), Bash(node "${CLAUDE_SKILL_DIR}/../bugless/preflight.js":*), Bash(node --version)
---

Read `${CLAUDE_SKILL_DIR}/../bugless/SKILL.md` and follow it exactly as if it had been called with the arguments `recheck $ARGUMENTS`. `${CLAUDE_SKILL_DIR}` in that file means `${CLAUDE_SKILL_DIR}/../bugless`.
