---
name: stand
description: Pack the project's test stand with a ready test database so a reviewer takes it to their own computer with one file (Windows take-stand.cmd), in containers or as a portable stand with nothing installed and no reboot. Use when the developer's computer is busy, or a tester wants the stand locally.
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../bugless/stand.js":*), Bash(node --version)
---

Read `${CLAUDE_SKILL_DIR}/../bugless/SKILL.md` and follow it exactly as if it had been called with the arguments `stand $ARGUMENTS`. `${CLAUDE_SKILL_DIR}` in that file means `${CLAUDE_SKILL_DIR}/../bugless`.
