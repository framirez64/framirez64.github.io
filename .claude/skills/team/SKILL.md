---
name: team
description: Carry out a task with this repo's agent team - plan, build, review, check in the browser, fix.
argument-hint: <task>
disable-model-invocation: true
---

Task from the user: $ARGUMENTS

If the task is empty, ask what to build and stop. Running this command is the user's go-ahead to use the
agents below. You lead: you plan, brief, check and report.

1. **Plan.** Read the relevant code. Split the work into pieces with separate file lists. Work that shares files
   is one piece. If the whole thing is a few lines, do it yourself and say so.
2. **Build.** Give each piece to a `site-builder`. Run pieces together only when their file lists
   don't overlap, two builders at most, and tell each one the other is working in the same checkout. Shared
   files (see CLAUDE.md) go to one builder, or to you before the others start.
3. **Check.** When every builder has finished, run lint and build yourself. Then start together:
   - `code-reviewer`, always.
   - `ui-checker`, if the change shows on the page. Start the dev server first and pass its URL.
4. **Fix.** Confirm each finding in the code before acting on it. Send real ones back to the builder that wrote
   the piece, then check again what changed. After two rounds, stop and tell the user what is left.
5. **Report.** What changed, what was checked and how it came out, and anything open. Don't commit, push or
   deploy unless the user asked.

An agent starts without this conversation, so every brief states: the goal, the files it may edit, facts and
decisions it needs, what it must leave alone, and what done looks like.
