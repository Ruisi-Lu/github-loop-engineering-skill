---
name: project-quiz
description: Build a multiple-choice quiz from a repository's merged pull requests and their issues, then run it with the user, teaching after every answer, so a newcomer learns why the project works the way it does. Read-only through the GitHub CLI (gh). Use only when the user explicitly invokes this skill or asks for a project quiz.
argument-hint: "[owner/repo] [number of questions] [area, label, or date range]"
disable-model-invocation: true
---

# Project quiz

Turn a repository's pull request history into a short quiz that teaches the project. Merged pull requests record what changed, why, which alternatives were rejected, and which bugs shaped the current design. Reading them all is slow, so you read them, pick what a collaborator most needs to know, and ask about it. Every answer, right or wrong, is followed by a short explanation with the pull request it came from.

The quiz is for learning, not for grading. A wrong answer means the next explanation matters, never that the user failed.

## Rules

1. Start only when the user invokes this skill or explicitly asks for a project quiz. Never start one as a side effect of other work.
2. Read GitHub only through the GitHub CLI, `gh`, and only with commands that read: `gh pr list`, `gh pr view`, `gh issue view`, `gh search`, and `gh api` GET requests. Pass `-R owner/repo` and `--json` with the fields you need, and paginate past the default 30 items. Never run a gh command that writes. If gh is missing or not authenticated, or its token can't read the repository's pull requests and issues, stop and say which step or permission is missing.
3. Write nothing to GitHub: no comments, labels, issues, or reviews. The quiz stays in the conversation. Save it to a local file only when the user asks, at a path they choose.
4. Ground every question in evidence you read: a pull request, its closing issues, its review discussion, or the current code. Never invent a reason a pull request doesn't state. When the history doesn't say why, ask about what changed, not why.
5. Leave people out. Don't ask who wrote, reviewed, or merged something, and don't judge anyone's work.
6. Never put a secret, credential, internal hostname, or personal data from a diff or discussion into a question or an explanation, even in a private repository.

## 1. Settle the scope

Take the scope from the invocation's arguments and the conversation. Use these defaults for anything not given, and don't ask about them:

- **Repository:** the current repository, from the git remote or the conversation. When more than one is plausible, ask one question.
- **Questions:** 8.
- **Range:** the most recently merged pull requests, as many as you need to find enough material. Go back further when recent history is mostly routine.
- **Area:** the whole project, unless the user names a directory, component, label, or date range.
- **Language:** the user's language. Keep code, commands, and identifiers as they are.

## 2. Read the history

Read the repository guidance first, so you can tell which changes matter. Then list the merged pull requests with only the fields you need, and pick the ones that teach the most, across several areas: design decisions whose discussion weighs alternatives, bug fixes that explain a non-obvious rule, reverts, new conventions, and breaking changes. Skip what teaches nothing, such as version bumps, release chores, and formatting. For each pick, read the body, its closing issues, and the discussion, and the diff only where the explanation needs it.

Check that each fact still holds. A later change may have replaced it. Ask about the current behavior, or say plainly that it changed.

## 3. Write the questions

Write them all before you ask the first, so that they cover the project and don't give each other away. Keep the answer key, with its source, to yourself.

- Ask why, not trivia: why a choice was made, what a rule prevents, what the rejected alternative would have cost. Someone who knows the reason can apply it to a new change. Never ask for a number, a date, an author, or a file name.
- Don't ask about rare or extreme situations unless handling one is why the pull request exists.
- Use plain words and a situation the user can reason about, and explain any term the question needs.
- Give three or four options in random order, one of them correct, with wrong ones taken from the rejected alternatives or the earlier behavior, and an option such as "I don't know yet, teach me".
- Go from the project's purpose toward the details.

## 4. Run the quiz

Say which repository and range you read and how many questions follow. Ask one at a time, with the host's question tool when it has one, without a hint or a recommendation. After every answer, say whether it was right, the correct option and why, with a link to the source, and why a wrong choice was wrong. Ask again about a missed idea later, in other words. "Teach me" gets the same explanation and no score. A question answered with nothing selected is asked again. Answer the user's own questions as they come, and stop when they want to.

## 5. Wrap up

Give the score of first attempts, as a measure of what is still worth reading and not of the user, the missed ideas with the one source that explains each best, and a short reading list. Offer another round, and offer to save the quiz with its answer key to a local file at a path they accept.

