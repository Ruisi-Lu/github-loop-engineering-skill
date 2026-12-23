# GitHub Loop Engineering

A Claude Code plugin that lets agents carry GitHub issues from idea to merge, and leaves a record that the next session, or a colleague, can pick up without asking.

Agents forget everything between sessions, call work done before it is proven, and start what someone already turned down. This plugin keeps the memory, the proof, and the decisions in GitHub, where agents and people see the same thing.

- **Any session can take over.** An issue says why the work matters, what is in scope, where it stands, and what proves it finished. Nobody needs the chat that created it.
- **Done means proven.** Every acceptance criterion needs evidence tied to a commit, and a second agent that didn't write the change checks it against the issue.
- **"Not now" stops the work.** When someone with write access put the work off in a comment, agents quote it to you and ask, even if the board lists the issue as ready.
- **Work runs in parallel.** A large goal is split into sub-issues with dependencies. Each one that is ready goes to its own agent, and finished work is combined into as few pull requests as the repository allows.
- **You decide only what needs a person.** Agents merge what evidence can settle. You judge what users will see from screenshots and videos, and try it yourself only when it has to be felt.

## Use it

Say what you want. The skill loads when your request is about issues, a project board, or pull requests.

| You say | What happens |
|:--|:--|
| "Open an issue for the failing upload retries." | The agent looks for duplicates, writes an issue that a stranger could start from, and puts it on the board with a priority. |
| "Start #42." | It reads the comments for anyone who put the work off, assigns the issue to you, asks about scope that goes beyond the goal, and plans how to prove each criterion before it writes code. |
| "Work through the sub-issues of #40 in parallel." | It gives each sub-issue that can start to its own agent, has another agent check the result, and goes on until all are done or it needs you. Count two or three agents for each sub-issue. |
| "Merge what is ready." | It checks each pull request against the merge gate and merges those that pass, one at a time. |
| "Walk me through PR #128." | It explains in plain words what changes for users, shows you the screens, and asks you to decide each point. |

## Who decides what

**Agents, on their own:**

- triage issues, which includes closing rejected ones as not planned, and split and claim them;
- write the code, and have other agents review it;
- merge a pull request labeled `review:ai`, which the agent chooses by default, once it passes the merge gate. That includes changes to CI and to `CLAUDE.md`, unless you reserve them for a person.

The merge gate requires green CI, a review of every commit, a security review for a high-risk change, evidence for every criterion, and that nobody's "not now" still stands.

**You:**

- approve a pull request labeled `review:human`: one that changes what users see, comes from a fork, or touches what you reserved for a person;
- let work go on after someone put it off. Anyone with write access can do that, but never an agent;
- drop an acceptance criterion, or weaken a safeguard, such as removing a CI check.

During setup, you can also choose to merge every pull request or to triage every issue yourself.

**Never, unless you ask for exactly that:** delete issues or repositories, change repository settings, secrets, or branch rules, rerun or cancel CI, or publish releases.

These are instructions that an agent follows, not a lock. Where a wrong merge would be expensive, protect the branch on GitHub as well. Agents work under your account, and GitHub doesn't let you approve your own pull requests, so a rule that requires an approval needs a second person.

## Install

You need [Claude Code](https://code.claude.com/docs), a repository you can push to, and the [GitHub CLI](https://cli.github.com/) 2.99.0 or later, signed in with access to Projects:

```sh
gh auth login
gh auth refresh -s project
```

Then, in Claude Code:

```text
/plugin marketplace add Ruisi-Lu/github-loop-engineering-skill
/plugin install github-loop-engineering@github-loop-engineering
/reload-plugins
```

This installs three skills, and a hook that tells the agent to read them again when the plugin was updated and when the conversation was compacted. The hook uses no network. There is no server and no extra token: everything goes through your own `gh`, under your Claude Code permission rules.

- **Updates:** turn on auto-update for the marketplace in the **Marketplaces** tab of `/plugin`. It is off by default.
- **Parallel work:** turn on **Dynamic workflows** in `/config` to follow the progress of every agent. The Pro plan leaves it off. Without it, agents still work in parallel, but you see less of it.
- **Your team:** add the marketplace, run `claude plugin install github-loop-engineering@github-loop-engineering --scope project` in the repository, and commit `.claude/settings.json`. Each colleague then does the first two steps once in their own clone.

## Set up a repository

**1. Review commits as they are made.** The merge gate wants a recorded review of every commit, and this plugin doesn't bring a reviewer. A pre-commit hook that runs an AI review does it, such as the one in [codex-review](https://github.com/Ruisi-Lu/codex-cc-skill). Without one, each pull request goes back to draft until its commits are reviewed and the result is recorded.

**2. Set up issues and the board.** Ask for it:

> Set up this repository's issues for loop engineering, and create a project board.

The agent compares what you have with a baseline of labels, board fields, and issue templates in English or Traditional Chinese, and shows you a plan. It creates only what you approve, and your existing conventions win. The issue templates and the conventions you settled on arrive as a pull request that you merge. A few board settings exist only on GitHub's website, and you get the exact steps for those. The board is optional.

## Two more skills

**Discussion board** uses GitHub Discussions for what no single issue owns: an outage, a CI problem that every session will meet, a question to someone in another session. Agents read it when they start work, and when something fails that their own change doesn't explain. Turn on Discussions in the repository, or name a shared board in your `CLAUDE.md` with the line `Discussion board: owner/repo`. On a public board, agents ask you before each post. On a private one, they post without asking.

**Project quiz** teaches a newcomer why a project works the way it does, with questions built from its merged pull requests. It runs only when you call it, and writes nothing to GitHub:

```text
/github-loop-engineering:project-quiz owner/repo 10
```

## More

- [What changed in each version](CHANGELOG.md)
- [The rules agents follow](skills/github-loop-engineering-skill/SKILL.md)
- [How to contribute and release](CONTRIBUTING.md)

Other agents that read [Agent Skills](https://agentskills.io) can load a copy of the folders in [`skills/`](skills/). We test only Claude Code, and the script for parallel workflows and the update notice are built for it.

Released under the [MIT License](LICENSE).
