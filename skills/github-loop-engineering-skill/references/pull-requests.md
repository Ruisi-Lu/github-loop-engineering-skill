# Pull requests

Use this reference when opening, classifying, reviewing, or merging a pull request. Repository guidance wins over it.

Code is reviewed locally, before the PR opens: each commit by the pre-commit review gate, the change as a whole by the [acceptance check](#acceptance-check), and a high-risk change by one security review. Reviewing a PR checks only that its content is complete: its [record](#verification-record), label, CI, commits, and issues. Nobody reviews code, runs a check, or collects evidence at the PR.

**A gap goes back to the author's side.** Return the PR to draft with `gh pr ready <number> --undo`, and name the gap in a comment and in each closing issue's `State`. The author's side fills it locally, records it in the body, and marks the PR ready. Then the review or the gate starts again.

An agent merges a `review:ai` PR after the [merge gate](#merge-gate). A `review:human` PR waits for a person, who judges what a user can do and how it looks and feels, never technical choices.

## Contents

- [Verification record](#verification-record)
- [Acceptance check](#acceptance-check)
- [Open](#open)
- [An open PR takes fixes only](#an-open-pr-takes-fixes-only)
- [Classify](#classify)
- [Merge gate](#merge-gate)
- [Human review](#human-review)
- [Review interview](#review-interview)
- [Merge](#merge)
- [After the merge](#after-the-merge)

## Verification record

Every PR carries a record of what was checked and on which commit, so that nobody checks the same thing twice, as in [Verify once](../SKILL.md#verify-once). The author's side writes it into the body before the PR opens, because a reviewer or a merging agent can start at any moment after that. Later, comments add only what happens at the PR: CI results, the gate's result, an approval, and the entries for a fix, written before the merge or the review is asked for again.

An entry counts only when someone with write access wrote it, whose `author_association` is `OWNER`, `MEMBER`, or `COLLABORATOR`. On a public repository, anyone can post a comment that claims a passed check. Some entries, such as a pre-commit review outcome, can't be checked against GitHub or git, and rest on the trust that lets those people push.

### What it holds

Each entry names the commit SHA it covers and who ran it: the person, or the agent and its model.

| Entry | Content | Who writes it |
|:--|:--|:--|
| Checks | Each command, such as the format check, lint, tests, and acceptance checks, where it ran, and its result | Whoever ran it |
| Pre-commit review | Each commit and its outcome: passed the first time, or what the review blocked and how that was fixed | Whoever can read how the commits were made: the author's agent from its own transcript, or a coordinator from the host's record of a delegated agent's tool calls |
| Acceptance check | The [acceptance check](#acceptance-check): the agent and model that ran it, each criterion's result, and each finding with the commit that fixed it | Whoever ran or coordinated it |
| Security review | Only when one ran: its scope, meaning the areas it covered and the claims it attacked, and each finding with the commit that fixed it and how the fix was checked, or "no findings" | Whoever ran or coordinated it |
| Acceptance evidence | Each acceptance criterion with its evidence, or a pointer to the issue comment or test report that holds it | The author's side |
| Gate result or approval | The [merge gate](#merge-gate) result, or a human's approval | The merging agent, in a PR comment |

A security review is, for example, an independent agent's attempt to break a risky change, as in [fan-out](fan-out.md#verify-risky-leaves-independently), or a security reviewer's audit of the diff. When a later commit changes code in its scope, such as the fix for a finding, review that change too and update the entry.

In a public repository, describe each fixed finding by its kind and its fix, never as steps to exploit it. An exploitable finding left unfixed doesn't go into a public PR at all: report it as the repository's security policy says.

### How to read it

Test an entry by reading, not by doing its work again:

1. **What it covers.** The commit it names or, when it names none, the PR's head at the time it was written. Prefer the PR's timeline to commit dates, which can be set to anything. That commit, and each fix the entry names, must be the head or its ancestor. After a rebase, an entry covers nothing.
2. **What it leaves open.** Each later commit needs its own pre-commit review entry, and a security review entry when it changes code in that review's scope or touches a high-risk area outside it. A scope that isn't stated is the whole diff at the covered commit or, in a batch, that leaf's commits.
3. **Merge commits.** A merge of the base, or of a leaf's branch into a [batch](fan-out.md#batch-leaves-into-one-pull-request), brings in code that is covered elsewhere. Check that its other parent is a commit on the base or a recorded leaf's head. Then only what the merge itself changed needs a pre-commit review entry, as `git show --remerge-diff <merge commit>` shows. Any other merge counts as an ordinary commit.

Add your own result in a PR comment, with its commit. The exceptions in [Verify once](../SKILL.md#verify-once) apply, and a review that can't be reused goes back to the author's side like any gap. For a PR from a fork, a person with write access reviews the commits locally and records the result.

## Acceptance check

The pre-commit review judges each commit's code, and the implementing agent tests what it thought of. Neither notices a criterion that was missed or misread. So once every criterion has its evidence, and before the first push, another agent compares the change with its issues.

- **Who:** a fresh agent on a smaller, faster model than the implementing agent's, at low effort, both named when you start it. Guidance on model choice wins. Never a copy of your conversation, which some hosts call a fork: it has read the reasoning and runs on your model. When the host can't run another agent, do it yourself in a separate pass, and say so in the record.
- **Gets:** the closing issues, the diff at the head, and the claimed evidence, but not the implementing agent's reasoning or summary.
- **Answers:** for each criterion, met, not met, or unclear, and what shows it. Which evidence doesn't exercise its criterion. What the change does that the issue doesn't ask for or excludes.
- **Doesn't** run the checks again, judge code quality, or attack the change.

"Not met" goes back to the implementing agent. An "unclear" that only the user can settle is a [pending decision](../SKILL.md#mark-or-clear-a-blocker). Extra scope is removed or becomes a follow-up proposal. After a fix, only the criteria it touches are checked again. Write the result, with each finding and the commit that fixed it, into the record.

## Open

A PR opens only once it could merge as soon as CI is green. One that opens earlier waits, green but unmergeable, while the base moves on and each piece of evidence reruns its CI. Don't open one, or a draft, to park the work or to see whether it works.

Before the first push:

- Every criterion has evidence from the head you push, and the [acceptance check](#acceptance-check) found nothing left. The one exception is a criterion that only a CI job on a pull request can prove: name it in the body, and once CI ran, have that criterion checked and add it to the record. A criterion that only the merge can prove is a [pending decision](../SKILL.md#mark-or-clear-a-blocker), settled before you open.
- The repository's checks passed. CI is the merge gate, not a debugger.
- If the repository uses a secret scanner, both the commits and the head's tree are clean. A squash puts the tree into a new commit that an allowlist entry for an old commit doesn't cover.
- In a public repository, you read the commits, the body, and the evidence files for what must not be published. A push stays readable after it is deleted.

While it is open:

- Bring in the base only at the PR's turn to [merge](#merge) or when a reviewer asks, and with a merge, never a rebase. A rebase rewrites commits without the pre-commit hook, so nobody reviewed them.
- Keep a merge commit to the merge and its conflict resolutions. Other changes hide in it and are lost when it is reverted.
- Outside a [batch](fan-out.md#batch-leaves-into-one-pull-request), don't merge another open PR's branch into it.

Write a body that a reviewer or a merging agent can judge without the conversation:

```markdown
## Summary

What changed and why.

## Changes

- By file or area

## Verification

Covers commit <head SHA>. Written by <person, or agent and model> with github-loop-engineering <version>.

- Checks: `<command>` on <where it ran>: passed
- Pre-commit review: <sha> passed; <sha> blocked on <what>, fixed in <sha>
- Acceptance check: <agent and model> on <sha>; every criterion met, or <criterion> not met, fixed in <sha>
- Security review: <who ran it>, scope <areas and claims>; no findings, or <finding> fixed in <sha>, checked by <test>
- Acceptance criteria:
  - <criterion>: <evidence, or the issue comment or report that holds it>

## Review lane

`review:ai` or `review:human`, and why. For `review:human`, what the reviewer must confirm.

Closes owner/repo#N
```

Leave out the security review line when none ran. Write `Closes owner/repo#N` for every issue the PR completes. Name this skill's version, the `version` in the `.claude-plugin/plugin.json` of the plugin that installed it, so a team that compares how its work went before and after an update can tell which rules each PR followed. Leave the version out when the skill wasn't installed from a plugin.

A [batch](fan-out.md#batch-leaves-into-one-pull-request) of fan-out leaves gives each leaf its own part of the record, because each leaf was reviewed and checked against its issue on its own branch, while the checks ran once on the batch's head:

```markdown
## Verification

Covers commit <batch head SHA>. Written by <person, or agent and model> with github-loop-engineering <version>.

- Checks: `<command>` on <where it ran>, on <batch head SHA>: passed
- Batch merges: <merge sha> merges owner/repo#N, no changes beyond its parents; <merge sha> resolves <conflict>, pre-commit review passed

### owner/repo#N <title>

- Head: <leaf head SHA>
- Pre-commit review: <sha> passed
- Acceptance check: <agent and model> on <leaf head SHA>; every criterion met, or <criterion> checked again on <batch head SHA> after <resolution>
- Security review: <who ran it>, scope this leaf's commits up to <leaf head SHA>, <areas and claims>; no findings, or <finding> fixed in <sha>
- Acceptance criteria:
  - <criterion>: <evidence>
```

## An open PR takes fixes only

What a PR holds is settled when it opens. Every push reruns its CI, and added work starts its gate and its review over, so a PR that keeps growing never merges and holds up the others. Push to it only to fix what it holds: a CI failure, what the gate or a reviewer sent it back for, a change a reviewer asked for in it, a defect in its own change, or a conflict at its turn to [merge](#merge). Push the fixes together.

The test is its closing issues: after the push it closes the same ones, and each still asks for the same thing. Another issue, a follow-up, or a fix for code it doesn't change is new work, however small or related. It goes out in a PR of its own, from its own branch. Work built on this PR stays local until this PR merged, and its issue's `State` names the PR it waits for, its branch, and its head.

Only the user or repository guidance can decide otherwise, for one named PR. Then return it to draft, push everything at once, bring the record and the `Closes` lines up to date, and mark it ready.

## Classify

| Label | Color | Purpose |
|:--|:--|:--|
| `review:ai` | `0E8A16` | An agent merges it after the merge gate passes |
| `review:human` | `D93F0B` | A person has to see or try the result before it merges, as for every interface change. An agent merges it only after a human approves it |

Every open PR carries exactly one of them, set as it opens. `review:ai` is the default. Use `review:human` only when:

- **It changes what a user sees or how they interact with it,** including user-facing copy. An approved design, a screenshot, or a passing test shows that the result matches a specification, not that it is good. Frontend code without a visible effect stays `review:ai`. When you can't tell, run it and look.
- **It sets up this skill:** an [initialization](initialization.md) or [issue template update](issue-templates.md) PR, which a person also merges.
- **Repository guidance reserves the change for a person.**
- **It comes from a fork,** which can carry anyone's code.

Nothing else is a reason: not an open decision, an unmet criterion, a failed check, a high-risk change, a change to agent guidance, CI, or the pre-commit gate, or doubt. Fix the failure, or ask the user the one question that decides it, as a [pending decision](../SKILL.md#mark-or-clear-a-blocker), and keep the PR `review:ai`. One question costs a person far less than a review.

Always ask that question when a change loosens a rule that later changes rely on, such as removing a check, adding a bypass, letting a failing step pass, or widening what CI's token or secrets reach. Say in plain words what protection goes away and what the change gains, and record the answer in the issue.

Keep the person's part small. Interface changes get their own PR where the work allows, and finished interface leaves for one reviewer share one [batch](fan-out.md#batch-leaves-into-one-pull-request).

When a fix moves the PR to the other lane, swap the label first. Never relabel a `review:human` PR to get around the person: it becomes `review:ai` only when its reason is gone.

If the repository lacks these labels and its guidance doesn't define how PRs are reviewed, pull request review is uninitialized (see [initialization](initialization.md#when-to-initialize)). Propose initializing it. Until then, open PRs and request review, but don't merge.

## Merge gate

An agent merges a PR, in either lane, only when every condition holds on its current head. The gate only reads: the [verification record](#verification-record), GitHub, and git settle each condition, and a gap fails it. Branch protection and required checks may not exist, and private repositories on GitHub Free have neither, so this gate is the only enforcement.

1. **The lane still fits.** A `review:ai` PR belongs there as [Classify](#classify) defines it, and its head branch is in the repository itself, not a fork. A `review:human` PR has a person's approval of this head for merging, as in [Human review](#human-review). In both lanes, the PR isn't a draft, doesn't conflict with the base, and no reviewer's latest review requests changes. Reviews you can't read fail this condition. Note the head SHA. Everything below refers to it. A conflict alone doesn't send the PR back: it is resolved at the PR's turn to [merge](#merge).
2. **CI is green.** Every check on the head finished and succeeded, or its own conditions skipped it. A head without checks fails, unless the repository has no CI for pull requests, and so does CI you can't read, by either way in [Read CI results](gh-cli.md#read-ci-results). `mergeStateStatus` is not evidence.
3. **Every commit has a local review on record.** The pre-commit review entry names it as passed, or a transcript or tool-call record you can read shows that it passed the gate. A passing gate leaves no trace in git. A merge commit needs an entry only for what it changed itself, as in [How to read it](#how-to-read-it). A commit made without a gate, rewritten by a rebase, or made around the gate, through `--no-verify`, `-n`, a variable such as `CODEX_GATE_BYPASS`, or a `core.hooksPath` override, is not covered. Report a bypassed gate to the user as well.
4. **A high-risk change had a security review** that covers it. High risk is access control or authentication, secrets, data migration or deletion, an external API or protocol contract, deployment or infrastructure configuration, a release, and what repository guidance adds. Decide it from the changed files and the description. In a batch, decide it for each leaf: one leaf's review never covers another.
5. **Every criterion has evidence and an acceptance check,** on the head, or on an earlier commit when no later one changes what was exercised. A checked box or a linked PR is not evidence.
6. **The checks passed on the head.** Each command repository guidance names succeeded there in a CI step, or in a clean checkout on record, meaning a fresh clone or a new worktree without uncommitted or untracked files. Read the workflow file to see what CI ran. A step that can't fail, through `continue-on-error` or `|| true`, doesn't count, and neither does one you can't match with the command. When the PR changes how the checks run, CI tested it with its own changed pipeline, so only the clean-checkout entry counts. A fork's code runs only after a person with write access read the diff and allowed it, in an isolated environment without secrets. That allows the run, not the merge. They then record the commands CI didn't run.
7. **Each issue reads as final, and no hold stands on it.** The `State` section of every closing issue describes the final state, and the body passes the [cold-start check](work-item-format.md#cold-start-check). Read the comments on the PR, on each closing issue, and on its parents: a [hold](../SKILL.md#check-that-the-work-is-still-wanted) fails this condition unless the user or someone with write access, named by login, lifted it for the work this PR does.
8. **The PR closes its issues,** with `Closes owner/repo#N` in that full form for each one it completes. The one exception is a revert of a merge that broke the base. It holds only `git revert` commits and names the PR it reverts and the issues it reopens. Its evidence is the base's failed run and its own green CI, and condition 5 and the final `State` in condition 7 don't apply. A hold still does.

A head that is behind the base but doesn't conflict passes. Two PRs that break only together are caught by the base's CI, as in [After the merge](#after-the-merge).

Before merging, record the gate in a PR comment: the head SHA, each condition's result, and the entries you relied on. After a fix, check again only what it could change. A failed condition doesn't make the PR `review:human`. When you can't get it to pass, leave it open, write what it waits for into the issue's `State`, and report it, or ask when it is a [pending decision](../SKILL.md#mark-or-clear-a-blocker).

## Human review

An agent merges a `review:human` PR only after a person approved its current head for merging.

- **Say what to judge.** The PR body and the issue's `State` give the reason from [Classify](#classify) and each point the reviewer must confirm. The label alone doesn't.
- **Ask the right person:** the one repository guidance names, or the one the user names. When you work with the reviewer's own token, GitHub counts them as the author and takes no approval from them, so assign the PR to them instead.
- **In a conversation, hold a [review interview](#review-interview).** Don't hand over the PR to read, and don't take an approval that skipped the interview. A reviewer on GitHub judges from the PR body.
- **Show the screen.** Before an interface change is confirmed, [attach](gh-cli.md#attach-images-and-videos) screenshots of each affected screen, in the states the change is about, and a video of each flow, to the PR body, the issue, or a comment there, by the time the PR opens, and name the commit they show. The reviewer confirms from those and doesn't have to open anything. Only an interaction they have to try to judge, such as dragging, a gesture, or how an animation responds, is opened for them on the PR's head, or, when they review on GitHub, they get the link or the steps. When you can't show a change in the way it needs, say why, and take no approval of it until they have seen it. For a fork, someone with write access allows running it first, as in condition 6 of the [merge gate](#merge-gate).
- **Answer feedback with new commits,** in a batch on the leaf's branch, and record their reviews, checks, and evidence before the reviewer looks again.
- **Record the approval** in a PR comment before merging: who, when, the head SHA, and what they were shown: the screenshots and videos, or the screens opened and where. It can be given outside GitHub. When the head changed since, ask again about what changed.
- **Check the rest of the [merge gate](#merge-gate)** on that head. The approval covers what a person can see, not the tests or the reviews.

## Review interview

A reviewer who can't follow a diff approves it anyway, and the human gate then checks nothing. So assume they haven't read the PR: teach them what they need, then ask what they can answer from it. Their answers are the approval.

- **Settle the facts first.** Read the PR, its issues, CI, and the record, and don't check or review anything again. A gap in the record goes back to the author's side before you ask anything, or, for a fork, to a person with write access. What is left to ask is the points to confirm, and each choice about what a user sees or does that the issue didn't settle. A technical choice is never a question for the reviewer.
- **Brief them** in plain language and without code: the problem, what changes for a user, what you will ask and why it needs a person, and what was and wasn't tested.
- **Teach a point, then ask it** as a multiple-choice question about behavior a user would see. Each option says what it leads to, your recommendation comes first, and one option asks for another explanation. Show the screen before you ask about it. A question answered with nothing selected settles nothing. An answer against your recommendation is review feedback: change the PR, then ask again about what that affects.
- **Check that the feature landed.** When the PR changes what a user can do or see, ask one or two questions about what it does or deliberately leaves out, with one correct option and no recommendation. Don't ask about rare situations or how it is built, because recalling those doesn't show an understanding of the feature. A wrong answer means the teaching failed: explain it another way and ask again. Ask for approval only after a right one.
- **Ask for approval last,** naming the head SHA. When the head changes before the merge, hold the interview again for what changed.
- **Record it** in one PR comment before merging: the head SHA, the reviewer, the date, each point's question, options, recommendation, answer, and what changed because of it, whether the first answer to each comprehension question was right, and what they were shown, on which SHA. This is the approval record. Add the decisions to the issues they affect.

## Merge

Read the PR and its CI again right before merging, because labels, reviews, comments, checks, and conflicts can change while the gate runs or the PR waits in line. Stop unless its lane still allows the merge, it isn't a draft, its head is the SHA you checked, it doesn't conflict, no latest review requests changes, no new hold stands in the comments on it or its issues, its CI is green, and the base's CI isn't red, unless this PR is the fix.

**Merge in line.** Ready PRs merge one at a time: dependencies first, one feature's PRs next to each other, and then the PR that touches the most widely shared files. Only the PR at the front brings in the base, and only when it conflicts, when it takes the same sequence number as the base, such as a migration's, which git doesn't report, or when a reviewer asked. The others wait as they are, however far behind, so each resolves its conflicts once, with one CI run. Nothing else merges while the front PR resolves conflicts, runs CI, or holds its review.

To resolve, merge the base into the branch, regenerate generated files, let CI run, check the gate for what changed, and merge right away. A colliding number is taken again in an ordinary commit, with every reference to it.

A `review:human` PR lets the others go first until its reviewer is ready. Then resolve its conflicts before the review, so that the approval covers the head that merges. When a conflict appears after the approval, interview the reviewer again about what the resolution changed.

**The call.** Use `gh pr merge` with `--match-head-commit` and the SHA you checked, so that a late push fails the merge. Never pass `--admin` or `--auto`. Squash a PR that completes one issue. Use a merge commit for a [batch](fan-out.md#batch-leaves-into-one-pull-request), and for a PR whose head another open leaf was started from, because a squash makes that leaf conflict with its own commits. Write the message in the repository's convention.

## After the merge

The merge closes the issues, so their evidence and final `State` are written before it. Afterwards:

1. **It landed.** The PR is merged, and after a fetch `git diff --name-only <merge commit>^1 <merge commit>` lists the same files as the PR. Find out what a difference is before you report the merge as verified.
2. **The base still works.** Read its CI on the merge commit, as in [Read CI results](gh-cli.md#read-ci-results), without holding the next merge for it. When it fails, every open PR is broken: stop merging, and fix forward or revert at the highest priority, through a PR and the [merge gate](#merge-gate). Reopen each issue whose change broke it or is taken out, with what is left in its `State`. In a batch, revert only [the leaf behind it](fan-out.md#batch-leaves-into-one-pull-request). When CI doesn't run on the base, say so in the completion comment, because nothing then catches two PRs that break only together.
3. **The issues closed.** Each closing issue is closed as completed and its Status is the completed option. Close it or set it when no automation did. Closing keywords work only for the default branch.
4. **The record is complete.** Add the [completion comment](work-item-format.md#completion-comment) to each issue, and see what it unblocks.
