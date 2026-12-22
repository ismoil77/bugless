---
name: api
description: "Check the API endpoints built in this session on the bugless page: every step carries its request, the user presses Run and sees the status and body, then marks the result. Use when the change adds or changes endpoints, controllers or webhooks."
argument-hint: "[endpoint or focus]"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../bugless/server.js":*), Bash(node "${CLAUDE_SKILL_DIR}/../bugless/facts.js":*), Bash(node "${CLAUDE_SKILL_DIR}/../bugless/preflight.js":*), Bash(node --version)
---

Read `${CLAUDE_SKILL_DIR}/../bugless/SKILL.md` and follow it exactly as if it had been called with the arguments `api $ARGUMENTS`. `${CLAUDE_SKILL_DIR}` in that file means `${CLAUDE_SKILL_DIR}/../bugless`.
