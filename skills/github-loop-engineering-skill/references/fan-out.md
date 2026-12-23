# Coordinating parallel agents

Use this reference when you fan out a parent issue's ready leaves to parallel agents, as described in [Fan out from a parent issue](../SKILL.md#fan-out-from-a-parent-issue), and when you resume a fan-out after an interruption. You are the coordinator: you claim the leaves, brief the agents, check their reports, open and merge the pull requests, and keep GitHub current. Each leaf agent implements one leaf, asks you what its issue and the brief don't answer, and reports back.

These practices come from a production run in which parallel agents completed a milestone of several dozen leaves. Repository guidance wins over them.

## Contents

- [Who writes what](#who-writes-what)
- [Write one brief](#write-one-brief)
- [Start each agent](#start-each-agent)
- [Agent report](#agent-report)
- [Answer the agents' questions](#answer-the-agents-questions)
- [Review before anything goes out](#review-before-anything-goes-out)
- [Verify risky leaves independently](#verify-risky-leaves-independently)
- [Batch leaves into one pull request](#batch-leaves-into-one-pull-request)
- [Resume after an interruption](#resume-after-an-interruption)
- [Keep a run log](#keep-a-run-log)
- [Clean up](#clean-up)

## Who writes what

The coordinator keeps every push, pull request, and merge, and all labels, Status, Priority, assignees, milestones, and dependencies. A leaf agent works on its own branch and stops before the first push. On GitHub it changes only its own issue: the `State` section, the criteria it has evidence for, and implementation notes as comments, with the rest of the body byte for byte. In a public repository, it returns that text in its report instead, and you read it before you post it. It never merges and never creates issues. Follow-ups, and a [split](../SKILL.md#split-an-issue-that-turns-out-too-large) of a leaf that is too large, go into its report as proposals.

A host can deny a delegated agent a write it allows you, a push publishes what nobody has read, every push runs CI, and only you see all open pull requests and can order their merges. When the host denies an agent's action, ask the user. Nobody retries it another way, you included.

## Write one brief

Write one brief for the whole run, in a file every agent reads, so that a fix to it reaches every later agent. It says what an agent doesn't inherit from you:

- the issue body is the specification, and which repository guidance to read first;
- the [write split](#who-writes-what), and gh only, inside the [command boundary](gh-cli.md#command-boundary), with `-R owner/repo` and `--body-file`;
- commit conventions, signing, and the pre-commit review gate, which is never bypassed, not even for a checkpoint. Commit one every hour or so;
- every criterion is proven on the final head before the agent reports done, apart from one that only a pull request's CI can prove, and the repository's checks ran on that head in a clean checkout, a fresh clone or a new worktree without uncommitted or untracked files, because the pull request records that run;
- bring in the base only when the coordinator asks, with a merge and never a rebase, keep that merge to its conflict resolutions, regenerate generated files, and never merge another leaf's branch;
- where heavy builds run, the lock on each shared environment, and where evidence and scratch files go;
- in a public repository, no secrets, internal hostnames or addresses, customer names, or personal data in commits, evidence, or drafts;
- [ask the coordinator](#answer-the-agents-questions) instead of guessing, and how a question reaches it on this host;
- the [report](#agent-report), and when to stop: done, blocked, a question it can't work around, or the same failure twice without a new approach;
- before stopping for any reason but done, write handoff notes to a file: what it learned, what it tried, and its next step. A new agent may have nothing else.

Keep a brief that names your own machines or habits out of the repository's shared guidance.

## Start each agent

- **Fresh.** Never start a leaf agent, the [acceptance check](pull-requests.md#acceptance-check), or the [verifier](#verify-risky-leaves-independently) as a copy of your conversation, which some hosts call a fork. It has read everything you read and runs on your model, so it is no independent reader and doesn't show that the issue can be started cold.
- **Where you can read its commits.** Use a worktree or another local checkout, not a remote environment that hands its work over by pushing it. Name the start commit in the prompt, and have the agent confirm it before its first change, because a host that creates the workspace also picks where it starts.
- **With a model and effort chosen for the leaf's risk,** named on the start. Guidance and an agent type's own settings win. The [verification record](pull-requests.md#verification-record) needs the model, so note it in the [run log](#keep-a-run-log), with the workspace and the branch.
- **As a workflow,** for two or more leaves on a host that has one, as in [fan-out-workflow.md](fan-out-workflow.md). When workflows are off, [have them turned on](fan-out-workflow.md#check-that-workflows-are-on).

## Agent report

Ask for a short report in this shape, so you can check it item by item. On a host that takes an output schema, ask for the same fields as structured output, as in [fan-out-workflow.md](fan-out-workflow.md#structured-output):

```markdown
- Branch and head commit: <branch> <sha>
- Pull request body draft: <path>
- Issue updates draft: none, or the path of the text for the issue that the agent may not post itself
- Review lane: review:ai or review:human, and why
- Commits: each commit and its pre-commit review outcome (passed the first time, or what it blocked and how that was fixed)
- Checks: each command, where it ran, the commit it ran on, and its result
- Acceptance criteria: each criterion with its evidence (command and result, or the path of a test report, screenshot, or video), or "not met" and why
- Docs changed: paths
- Follow-up proposals: one line each
- Questions: none, or each question still open, what the agent checked, and the options it sees. You decide which ones go to the user
- Split proposal: none, or the parts the leaf should split into, which part is done, and which criteria each part proves
- Descoping proposal: none, or each criterion or scope line that looks unneeded and why. The agent still meets every criterion unless the coordinator relays the user's decision to drop it
- Side effects: anything left running or changed on shared machines or environments
- Not done: what the agent couldn't do, and why
- Handoff notes: none, or the path of the notes the agent wrote before it stopped early
```

## Answer the agents' questions

A leaf agent asks you, not the user and not another agent, and you answer it yourself: you hold what the other leaves changed and what the user decided. What only the user can decide, such as dropping a criterion, goes to the user as a [pending decision](../SKILL.md#mark-or-clear-a-blocker), together with the other agents' questions. Name the constraints that bind the leaf and leave the design to its agent.

An answer that changes what the leaf builds goes into the issue as an implementation note, because the acceptance check, the verifier, and whoever resumes the leaf read the issue and not your conversation. A question asked twice belongs in the brief.

How a question reaches you depends on the host. In a workflow, you answer in the agent's [mailbox](fan-out-workflow.md#known-problem-a-workflows-agent-takes-no-messages). An agent that can't reach you commits a checkpoint, stops, and puts the question in its report. Then resume it, or start a new one on its workspace.

## Review before anything goes out

The report is a claim. Check it by reading, and don't do the agent's work again:

1. Read the diff, the commits, and the pull request body draft against the repository's rules and, in a public repository, for what must not be published.
2. Get every leaf its [acceptance check](pull-requests.md#acceptance-check). It gets the issue, the head, and the claimed evidence, not the agent's reasoning.
3. In the agent's transcript or the host's record of its tool calls, confirm that each commit passed the pre-commit review without a bypass, and that the reported checks passed on the head in a clean checkout. Run a check yourself only when that record doesn't show it.
4. Decide the [review lane](pull-requests.md#classify) from the change, not from the report. Settle open questions now, before a pull request opens.
5. Write what you confirmed into the [verification record](pull-requests.md#verification-record). You are the one who can read the transcript, so everyone later relies on your entry.

A leaf with an unproven or unmet criterion goes back to its agent, or to the user as a pending decision. It never goes out to collect evidence later, except for a criterion that only a pull request's CI can prove. A leaf that passed is ready: [batch](#batch-leaves-into-one-pull-request) it and push at the stopping point. When CI fails, return the pull request to draft and send the failure back to the agent.

## Verify risky leaves independently

For a leaf with security or design risk, such as authentication, tenant isolation, secrets, or release signing, have a second agent try to break the change before the pull request opens. Start it fresh, as [Start each agent](#start-each-agent) describes. Give it the issue, the branch, and the claims to attack, but not the implementing agent's reasoning. In practice, such verifiers found real defects that the implementing agent's own tests passed: a way around an isolation boundary, secret material left behind, a race, and a check that accepted too much.

Hand each finding back to the implementing agent with a concrete fix, a regression test, and a mutation that undoes the fix and must make that test fail. Then review the fix yourself for variants of the same finding. A fix often closes the reported case and leaves a sibling open.

Write the verification into the pull request's [verification record](pull-requests.md#verification-record) as its security review: the commit it covered, the verifier's model, the claims it attacked, and each finding with its fix. This is the one independent attack on the change. Whoever reviews or merges the pull request later reads that entry instead of attacking the same code again.

## Batch leaves into one pull request

Every push runs CI, and every pull request meets the conflicts of the ones merged before it. So finished leaves are combined locally and go out together: CI runs once, their conflicts are resolved once, and a person reviews once.

**Combine without being asked.** Each time a leaf passes [review](#review-before-anything-goes-out), merge it locally with the finished leaves it belongs with: the ones built on one another, the ones that change the same files, and the `review:human` ones of one parent for the same reviewer. A plan to open one pull request after another for work that is already finished means a batch is missing.

- One `review:human` leaf makes the batch `review:human`. Keep an independent `review:ai` leaf out of it, so that it doesn't wait for a person. A leaf in a chain with a `review:human` leaf goes in.
- A batch has no size limit. Splitting one for its size only brings back pull requests that wait for each other.
- At the stopping point, a topic's other finished leaves can share a batch too, when CI time is what limits the run.
- A high-risk leaf can join. Its security review covers only its own commits.
- In a repository that allows only squash merges or a linear history, don't batch, don't hold finished leaves for the next round, and don't start a leaf from another leaf's head. Each leaf waits for its prerequisite to merge.

**Push at a stopping point.** A topic is the work that belongs together, such as a parent's children or separate issues of one feature, whenever you handed it out. Push its finished work once: when none of its issues is in progress and you have no other one to start, or when you are about to stop or wait for a person. The end of a round is no stopping point while another leaf can start, also [early](../SKILL.md#fan-out-from-a-parent-issue) from finished work that is still local. An issue that isn't part of this run, that waits for something else, or that went back for a long fix doesn't hold the push, and topics don't wait for each other.

**An open pull request takes no more leaves,** as in [An open PR takes fixes only](pull-requests.md#an-open-pr-takes-fixes-only). A leaf that finishes later goes into the topic's next batch. When it is built on the open pull request, that batch stays local until the pull request merged. Name what it waits for in each leaf's `State` and in the run log, and tell the person you ask for a review what waits behind it.

**Build it** from the base branch's tip with `git merge --no-ff`, one leaf at a time, a prerequisite before the leaf built on it. Never squash or rebase a leaf: the merge keeps its signed commits and their review records, and lets you revert that leaf alone. A conflict resolution is new code. It goes through the pre-commit review gate, and a criterion or a security review whose code it changes is checked again. At the stopping point, run the repository's checks, and the evidence that depends on the leaves together, once on the batch's head in a clean checkout.

**When a leaf breaks the batch or the reviewer turns it down,** fix it on its own branch and merge that in again. When the fix isn't quick, rebuild the batch without the leaf and the leaves built on it, whose branches would bring its commits back, so the rest doesn't wait. If the batch was already open, the rebuilt one goes out as a new branch and pull request, and the old one is closed with a link to it, because a force-push would remove commits its record names. Update the `State` of every leaf this moves.

**Open and merge it** with the batch layout in [Open](pull-requests.md#open), `Closes owner/repo#N` for every leaf, and a merge commit. Name the pull request in each leaf's `State`. A human batch gets one preview of its head, one [review interview](pull-requests.md#review-interview), and one approval. When one leaf alone breaks the base, revert its merge with `git revert -m 1 <leaf merge commit>`. When that doesn't apply cleanly, or several leaves are behind it, fix forward or revert the whole merge. To land a reverted leaf again, revert the revert first, because the base's history already holds its commits.

## Resume after an interruption

A usage limit, a crash, and a compacted conversation are all interruptions. A summary keeps the state of the work, not these rules, so read this reference and [pull-requests.md](pull-requests.md) again first. Then rebuild the state from GitHub, comments included, because a hold may have arrived meanwhile, and read the [run log](#keep-a-run-log) for what GitHub doesn't hold. Finished leaves that exist only as local branches come before new work: put them into their batch. A [workflow](fan-out-workflow.md#resume-a-workflow) can be resumed only in the session that started it. An agent that resumes or takes over a leaf first checks its branch, uncommitted changes, pushes, locks, and jobs.

## Keep a run log

Keep what only you know in a local file outside the repository, and update it at each transition: which agent has which leaf, with its model, workspace, and branch; a workflow's script, input, and run id; jobs and locks; each topic's open issues; each batch's branch, its leaves with their heads and merge order, and the pull request it waits for; and the next step. Begin it with this skill's path and version and the references to read again, because after a compacted conversation the log is what you open first. What another person needs goes to GitHub.

## Clean up

After a leaf's pull request, or the batch that holds it, merged and its issue closed, remove the leaf's workspace and local branch, and release any lock or job it left behind. A host can keep the workspace of an agent that might still be resumed locked. Leave that workspace until the agent is done.
