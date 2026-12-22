---
name: share
description: "Let other people check the current bugless run from their own computers: a link on the same Wi-Fi, or a long-lived link through a tunnel, with an access token; each reviewer gives a name once and marks steps separately. Use when the user wants a tester or a teammate to check the feature too."
argument-hint: "[lan | <public host>]"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../bugless/server.js":*), Bash(node --version)
---

Read `${CLAUDE_SKILL_DIR}/../bugless/SKILL.md` and follow it exactly as if it had been called with the arguments `share $ARGUMENTS`. `${CLAUDE_SKILL_DIR}` in that file means `${CLAUDE_SKILL_DIR}/../bugless`.
