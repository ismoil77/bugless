---
name: ui
description: "Visual check of the feature built in this session: Claude takes screenshots at 360, 768 and 1280 px in light and dark themes, compares them with .bugless/references, and opens the bugless page with steps about appearance. Use when the change touches layout, styles or components."
argument-hint: "[page or focus]"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../bugless/server.js":*), Bash(node "${CLAUDE_SKILL_DIR}/../bugless/facts.js":*), Bash(node "${CLAUDE_SKILL_DIR}/../bugless/preflight.js":*), Bash(node "${CLAUDE_SKILL_DIR}/../bugless/shots.js":*), Bash(node --version)
---

Read `${CLAUDE_SKILL_DIR}/../bugless/SKILL.md` and follow it exactly as if it had been called with the arguments `ui $ARGUMENTS`. `${CLAUDE_SKILL_DIR}` in that file means `${CLAUDE_SKILL_DIR}/../bugless`.
