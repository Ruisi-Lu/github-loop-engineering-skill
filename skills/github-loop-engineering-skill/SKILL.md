---
name: github-loop-engineering-skill
description: Run an evidence-gated Loop Engineering control loop for GitHub Issues and GitHub Projects through the GitHub CLI (gh), keeping every issue cold-startable for a new collaborator or a fresh agent session. Use when an agent needs to discover work state; create, triage, prioritize, assign, split, block, start, finish, close, or verify work items; plan a parent issue's sub-issues and dependencies so agents can work in parallel, or fan out a parent's ready work to parallel agents; update project fields; maintain acceptance criteria and implementation notes; classify pull requests for human or agent review, walk a human reviewer through a pull request with multiple-choice questions, and merge clearly mergeable ones after an evidence gate; persist handoff state; initialize labels and a project board on first use; install or update issue templates; or route the next bounded task without cached IDs.
---

# GitHub Loop Engineering

Use GitHub Issues and Projects as the durable control plane and memory for Loop Engineering. Move each work item through one bounded, evidence-gated pass, using the GitHub CLI, `gh`, for every GitHub read and write.

Five ideas carry the skill:

- **The issue is the unit of handoff.** Every issue stays cold-startable: someone with no prior context, including a fresh agent session, can read it and act on it without asking anyone or reading chat history.
- **A parent issue is the unit of parallel work.** Its sub-issues and the blocked-by dependencies between them form a work graph. Any agent can take the parent, find the children that can start now, and run them in parallel, each starting cold from its own issue.
- **Evidence is recorded once and reused.** Each check, review, and decision is written to the issue or the pull request together with the commit it covers. Whoever comes next reads that record and repeats only what it doesn't cover.
- **Code is reviewed locally, pull requests for their content.** Each commit and each high-risk change is reviewed locally, under the team's AI controls, before the pull request opens. Reviewing a pull request never means reviewing its code: it checks only that the pull request's content meets what this skill requires. A pull request opens complete, every check and piece of evidence already recorded, because it asks for review and merge and is not where verification is finished. Once open, it takes only fixes for what it holds, never another issue.
- **Agents merge what evidence can settle.** An agent merges a pull request that passes the merge gate. A human confirms what evidence can't settle, above all how an interface looks and feels.

## Contents

- [Read the references](#read-the-references)
- [Rules](#rules)
- [The loop](#the-loop)
- [Verify once](#verify-once)
- [Work-item rules](#work-item-rules)
- [Operations](#operations)
- [Failure handling](#failure-handling)

## Read the references

| Reference | Read it |
|:--|:--|
| [references/gh-cli.md](references/gh-cli.md) | Before the first GitHub operation in a session, and whenever a command, flag, or JSON field is unclear |
| [references/work-item-format.md](references/work-item-format.md) | Before creating an issue or substantially rewriting an issue body. It defines the cold-start contract and check |
| [references/pull-requests.md](references/pull-requests.md) | Before opening, pushing to, classifying, reviewing, or merging a pull request, and again once its text has left your context |
| [references/fan-out.md](references/fan-out.md) | Before handing leaves to parallel agents, when you resume a fan-out after an interruption, and again once its text has left your context |
| [references/fan-out-workflow.md](references/fan-out-workflow.md) | Before claiming a round of two or more leaves on a host that has workflows, turned on or not, and when you resume such a round |
| [references/initialization.md](references/initialization.md) | When a repository's issues or board are used for the first time |
| [references/issue-templates.md](references/issue-templates.md) | When installing issue templates, or when a repository's templates differ from this skill's in [assets/issue-templates/](assets/issue-templates/) |

A reference you read hours ago may no longer be in your context. A long session is compacted or summarized by its host, and the summary keeps what you did, not the rules you followed. When the conversation says it continues from a summary, or you can no longer find a reference's text in it, read this file and the reference again before the next operation it covers. Working from what you remember of a rule is how a long run drifts away from it. Installed as a plugin, this skill reminds you at the start of the session that follows a compaction. A standalone copy has no hook, and not every host starts a session then, so don't wait for the reminder.

## Rules

1. **GitHub through gh.** Use the GitHub CLI for every GitHub read and write: its own commands first, and `gh api` for REST or GraphQL requests they don't cover. Don't use `curl` or any client that needs the raw token, and don't use a GitHub MCP server for this skill's work, so that every agent's commands, records, and briefs stay comparable. Stay inside the [command boundary](references/gh-cli.md#command-boundary): gh can also delete repositories, change settings, and bypass branch rules, and none of that is part of a transition unless the user asks for exactly that.
2. **The installed gh wins.** Flags and JSON fields change between gh releases. When a command in this skill is unclear or rejected, read `gh <command> <subcommand> --help` on the installed version and follow it. Read JSON with `--json` or `--format json`, never the table output, and pass issue and pull request bodies with `--body-file`, never inline through the shell.
3. **Discover at runtime.** Find the repository, project, fields, options, labels, issue types, and item identifiers in the current session. Never copy IDs or option values from another repository, and never cache them in this skill.
4. **One transition at a time.** Frame one authorized state transition, with its evidence and its stop condition, and make the smallest mutation that completes it.
5. **A write's response is a claim.** Re-read the affected resource after each write. The transition is verified only when a fresh read shows the intended state.
6. **Persist for a cold start.** Write verified state, decisions, and remaining work to GitHub so that another agent or a human can resume without you. An issue that fails the cold-start check is not finished being written.
7. **Verify once.** Record each check with the commit it covers, and reuse a recorded check instead of running it again, as described in [Verify once](#verify-once).
8. **Preserve what exists.** Keep repository conventions and existing content unless the user explicitly asks to change them. Repository guidance wins over every default in this skill.
9. **Brief delegated agents.** A delegated agent doesn't inherit this skill. Put the rules in its prompt: GitHub access through gh only and inside the command boundary, the exact commands and inputs, `-R owner/repo` on every command, bodies through `--body-file`, which writes it may make itself, never writing content it hasn't read, and when to stop and report.
10. **Never merge on your own judgment.** Merge a `review:ai` pull request only when it passes the [merge gate](references/pull-requests.md#merge-gate) on its current head commit. Merge a `review:human` pull request only after a human approved its current head commit for merging and the gate's other conditions hold, as described in [Human review](references/pull-requests.md#human-review).
11. **Public means published.** In a public repository, every issue, comment, attached image or video, pull request, commit, and CI log is published the moment it is written, and edit history keeps what a later edit removes. Never write secrets, internal hostnames or addresses, customer names, or personal data there. Read what a delegated agent prepared, and look at each image and video, before it goes out.
12. **A person's "no" stands until a person lifts it.** A comment that says not to do the work, or not now, outranks the issue's Status, its priority, and a request made without knowing about it. See [Check that the work is still wanted](#check-that-the-work-is-still-wanted).

## The loop

**Discover → Frame → Act → Verify → Persist → Continue or stop**

Act and Verify stay separate steps: a successful write proves only that GitHub accepted a request, not that automations, linked state, or concurrent edits left the intended result.

### Discover

Rebuild the state from GitHub, not from memory. Settle the repository, the project's owner and number, the item, and the final state asked for. When a write could land in the wrong place, ask one question first. A project whose title resembles the repository's name proves nothing.

Check gh as in [Set up gh](references/gh-cli.md#set-up-gh). When it is missing or too old, or its token lacks a scope, stop before the mutation and name the exact step the user must take.

Before the first write, read the repository guidance, the issue templates, the labels, the project's fields and options, and, for existing work, the issue with every comment on it, because the body can lag behind. Paginate before you conclude that something is unique or absent. When guidance says the templates come from this skill, [keep them current](#keep-issue-templates-current).

**First-use gate.** When the repository's issues, board, or pull request review were never set up for this workflow, as [initialization](references/initialization.md#when-to-initialize) defines it, stop and propose initialization. Run it only after the user authorizes it. When they decline, work with the vocabulary that exists and don't invent labels or statuses.

### Frame

Name the current state, one authorized next state, the mutations, the proof, and what would stop you. Where repository guidance says nothing:

- Work is a real issue, not a draft card, in the repository's language and to the [work-item format](references/work-item-format.md).
- Project fields are the source of truth for board state. Copy them into labels only where the repository already does.
- Labels, issue types, statuses, and fields are reused, never created, outside an authorized initialization or an explicit request.
- Nobody is assigned on creation unless the user names someone. The assignee is the claim made when work starts.
- A follow-up you discover is a proposal. Create it only when the user asked for that or the repository has a standing intake policy, with the parent and the [milestone](#milestone) that apply, and keep it out of the current run unless it belongs there. A run that takes on every follow-up doesn't finish.

### Act

Change only what the transition needs, in dependency order.

### Verify

Read back every field you changed, and both sides where an automation can act, such as an issue's state and its Status. When you created an issue or changed its body or Status, run the [cold-start check](references/work-item-format.md#cold-start-check) on the body as GitHub returns it. After a partial success, redo only the missing part. Never repeat an unchanged failing call.

### Persist and route

The issue body holds the current state, comments hold the chronology, and project fields hold the lifecycle. Report what changed, the evidence, and the observed result. Take the next step only when it is authorized. Otherwise stop with a handoff that names the state, the blocker, and what would continue it.

## Verify once

Work passes through several agents and people. Each check runs once, is recorded, and is read by everyone after that.

**Record** each check, review, and audit with the commit SHA it covers, who ran it (the person, or the agent and its model), its scope, and its result. What concerns a change goes into the pull request's [verification record](references/pull-requests.md#verification-record), acceptance evidence and decisions into the issue.

**Reuse** the record before you run or delegate a check. Test it by reading, not by repeating: the commit is in the pull request, CI ran on it, the fix it names exists. Then do only what it leaves open, and add your result. At an open pull request, a gap goes back to the author's side instead. A record in any form counts, and one that names no commit covers the commits that existed when it was written.

**Don't reuse** a record written by someone without write access, one that what you observe contradicts, or when the user, a human reviewer, or repository guidance asks for an independent check. Nothing else is a reason to repeat recorded work: not a high-risk change, and not a rule that sends such work to a stronger model or a dedicated agent, which decides who runs a check, not whether it runs twice.

## Work-item rules

### Status

Map workflow intent to an existing project option. Never assume exact option names:

- unreviewed intake → `Triage`, `Inbox`, or equivalent;
- accepted but not started, including work that waits on other issues → `Todo`, `Ready`, or equivalent;
- active work → `In Progress`, `Doing`, or equivalent;
- work stopped by something outside the work graph → `Blocked` or equivalent;
- completed work → `Done`, `Complete`, or equivalent.

If no unambiguous option exists, leave the field unchanged and ask for the intended mapping.

Agents triage by best judgment: accepted work moves to the accepted option, and rejected work is closed as not planned. Leave triage to humans when repository guidance or the project's own Status descriptions reserve it, as boards initialized with earlier versions of this skill do.

Waiting on another issue is not a blocked status. Record the prerequisite as a native blocked-by dependency and keep the item in the accepted option. GitHub marks the item blocked until every prerequisite closes, so the Project filter `-is:blocked` separates work that can start now from work that waits. Use the blocked option only for blockers outside the work graph, such as a pending decision, missing hardware or access, or another team.

A parent issue moves to the active option when its first child starts, and it closes through its own completion ritual once every child is closed.

Project automations can change state on their own, so check the documented workflows before acting:

- An **Auto-close issue** workflow closes the issue as soon as Status becomes the completed option. Never set the completed option before the completion ritual. Close the issue and let the automation move Status, then verify.
- When an issue is reopened and no reopen workflow is documented as enabled, move Status back to the correct option explicitly.

### Priority

Use the project's existing priority scheme. Infer meaning only from documented option names or repository guidance. Do not invent `P0`, `P1`, or `P2`, and do not create a Priority field as part of an ordinary issue update. The baseline scheme in the initialization reference applies only after the user authorizes initialization.

Set Priority when you create an issue, by best judgment against those meanings, unless repository guidance reserves it for humans. When the current focus follows milestones, raise the next milestone's issues when it becomes current.

When the repository mirrors priority in labels, read the full current label set, remove only the superseded priority label, add the new one, and preserve every unrelated label. An organization can also define an issue field named Priority. It is separate from the Project's field, so set it only when repository guidance chose it as the mirror.

### Milestone

Where the repository plans with milestones, decide an issue's milestone when you create it, as you do its Priority, unless repository guidance reserves that for humans. The question is whether an open milestone needs the issue done:

- A sub-issue or a prerequisite of an issue in a milestone belongs to that milestone too. When several milestones need it, it takes the earliest one.
- A parent takes a milestone only when the milestone needs all of its children. Otherwise only the children it needs take it.
- An issue that no open milestone needs keeps the field empty, which says that it isn't scheduled. Never pick a milestone just to fill the field, and name these issues in your report.

Relations decide the milestone, so when you add or remove a parent or a dependency, check the milestone of both issues and of what they wait for. Repository guidance that defines a milestone's scope differently wins.

### Acceptance criteria

Write observable, testable checkbox items. Include commands, user-visible behavior, or concrete artifacts where appropriate. Mark an item complete only when evidence supports it, and record that evidence in an issue comment or in a test report in the repository's docs. Show a visible result with a [screenshot, or a flow with a video](references/gh-cli.md#attach-images-and-videos). Do not close an issue with incomplete criteria unless the user deliberately descopes them and the issue records that decision.

A short answer that skips a criterion, such as "don't test that", can mean "not now", for example because the hardware or access doesn't exist yet, rather than "never". Record the criterion as pending, with the reason and the condition for doing it, unless the user says to drop it. When the answer could mean either, ask in one line.

A claim that something didn't happen, such as a scheduled run that never started, is evidence only once it can no longer happen. Scheduled workflow runs can start hours late.

### Dates and notes

Use absolute ISO dates (`YYYY-MM-DD`) for blockers, decisions, and completion notes. Put durable current-state information in the issue body and chronological implementation notes in comments.

## Operations

### Create or update an issue

Search for duplicates before you create. Use only labels, a milestone, and a type that exist. Add the issue to the project, where an auto-add workflow may have been faster, and set its fields and its [milestone](#milestone). When you update, preserve the rest of the body and every unrelated label. Read back the issue, its milestone, and its project item, and for a set of items every one of them, because a run can stop partway.

### Start work

Starting work means checking that the issue is still wanted, claiming it, moving it to the existing active-status option, updating `State` in the body, checking the issue for overbuilding, and planning how each acceptance criterion will be proven. Add an implementation note only when it provides durable context.

#### Check that the work is still wanted

A person who decides against an issue often says so in one short comment and leaves the body and the Status as they were, so the board still lists it as ready. Before you claim an issue, or design, split, or hand out any part of it, read the comments on it and on its parents.

When someone with write access has said there not to do the work, or not now, the issue is on **hold**. Don't start any part of it. Make the board say the same with an [external blocker](#mark-or-clear-a-blocker), quote the comment to the user, and ask whether to go ahead. Close the issue only when the comment clearly rejects the work. When you find a hold after the work started, stop where you are and ask.

A person lifts a hold, never an agent, and only once they have seen the comment. The user can, and so can anyone with write access, whoever wrote it, for as much of the work as they agree to. Record who lifted it, by login, in the issue's `State` and in a comment, which notifies the person who wrote the hold, and clear the blocker.

#### Claim the issue

The assignee is the claim that keeps two agents or people off the same work. Once no hold stands on the issue, and before any other work on it, assign the authenticated user without asking and read the assignees back. Leave it unassigned only when the request or repository policy says so.

- Someone else is assigned: don't start, reassign, or add anyone. Report it and ask. When they appear in the read-back, they claimed it at the same time, so remove only your own login.
- You are already assigned: the assignee names an account, not a session. When the issue is active and shows progress that your conversation and run log don't account for, another session may hold it, so ask.

#### Check the issue for overbuilding

An agent that executes an issue faithfully also builds what its goal doesn't need, and only the user can descope a criterion. So before you write code, compare `What` and the criteria with `Why`. Look for what doesn't serve it, generality nobody asked for, what the repository already has, and verification beyond what its guidance asks for.

When you find nothing, go on without a word. Otherwise ask the user once, with every item in one question set: drop it, move it to a follow-up, or keep it, your recommendation first. Work on what the answer doesn't affect meanwhile. Record it as a dated descoping decision in `Out of scope` and an implementation note. In a fan-out, the coordinator checks each leaf before the handout, and a leaf agent only reports what it finds. While you work, build only what the criteria need.

#### Plan the verification

Before you write code, decide what will prove each criterion and where it runs, and line up the hardware, environment, or person it needs, so that the evidence is ready when the code is. The pull request opens only with all of it.

A criterion that only something after the merge can prove, such as a deployment of the base branch or a nightly build, can never pass the merge gate in this issue. Ask the user now, as a [pending decision](#mark-or-clear-a-blocker): prove it before the merge some other way, or move it into its own issue blocked by this one. In a fan-out, the coordinator does this before the handout.

### Plan a work graph

Use sub-issues when parts can be assigned, sequenced, or accepted on their own. Smaller steps stay checkboxes. Plan parts that can run in parallel as a graph:

- The parent is a container that nobody implements. Its body holds the goal, the done criteria, and the children. When the done criteria need end-to-end proof, a final exit child gives it.
- A leaf is one agent pass and one reviewable change, and can be started from its own body. Each of its criteria can be proven before its pull request merges. A proof that needs the merged result goes to a later child.
- Add a blocked-by dependency only where a leaf can't start or be accepted without another's result. Prefer many independent leaves to a long chain.
- Don't stack branches. A leaf that needs another open leaf's change starts from the base once that merged, or once from its head, as [Fan out](#fan-out-from-a-parent-issue) allows. It never merges that branch again, because each later commit on either side becomes a conflict on the other. When the prerequisite merges first, the leaf brings in the base once. Finished together, the two go out in one [batch](references/fan-out.md#batch-leaves-into-one-pull-request).
- Interface changes get leaves of their own where the work allows, because only those wait for a person. Their body holds the approved design or the exact copy, so that the review confirms a result.
- Look for [shared hotspots](#shared-hotspots) first.

#### Shared hotspots

A hotspot is a place that many changes extend: a route or permission list, a changelog section, an index, a generated API file, the next migration number. Leaves that meet there conflict at every merge. Find them in what recent merges had to resolve: `LC_ALL=C git show --remerge-diff --format= <merge commit>` marks each such file with `remerge CONFLICT`, a line git translates in other locales.

- A few leaves that add an entry or two stay parallel. Their conflicts are small and resolved once, in a batch or at their turn to merge.
- A generated file is regenerated, never merged by hand. A sequence number is taken at the leaf's turn to merge and checked then, because git doesn't report two leaves that took the same one.
- When a hotspot keeps conflicting, or its structure makes most leaves conflict, propose a restructuring to the user right away, with the counts. Once accepted, it is its own issue at the priority of the work it slows.
- Never reorganize a hotspot inside a feature leaf. Moving content conflicts with every open pull request that touches the file.

#### Create the children

Create each child with `gh issue create --parent`, name its parent and prerequisites in `Pointers`, add it to the project, and set its [milestone](#milestone) and the dependencies. Read the whole graph back. When bodies must reference issues that don't exist yet, create them one at a time in a fixed order, and stop at the first number that differs from the one the bodies assume.

### Split an issue that turns out too large

An issue that is too large blocks others, because its assignee claims all of it and whatever waits on it waits for all of it. When it won't end in one agent pass and one reviewable change, when someone else could take a part now, or when another issue needs only a part, split it without asking first, unless repository guidance reserves that for humans. In a fan-out, a leaf agent proposes the split and the coordinator makes it.

The original becomes the [parent](references/work-item-format.md#parent-issue) of a [work graph](#plan-a-work-graph). Every criterion moves into a child or into the parent's done criteria, so none is lost, and finished progress and the milestone move with it. Keep only the leaf you continue: unassign yourself from the parent, leave the other children unassigned in the accepted option, and move a dependency that needs one part to that child. Record the split on the parent.

### Fan out from a parent issue

Read [references/fan-out.md](references/fan-out.md) first. Issues of one topic that share no parent are coordinated the same way, and each one's handoff then goes into its own `State`. Without parallel agents, work through the same ready set one leaf at a time.

1. **Find the ready set:** open leaves in the accepted status that nothing blocks and nobody is assigned to, by Priority. For each container, query `parent-issue:owner/repo#40 status:Todo -is:blocked` with the project's own option names. When it is empty, a leaf whose open prerequisites end in one head may start early from it, pushed or still local, if they all passed step 4 with nothing left to fix and the repository allows merge commits. Prefer `review:ai` prerequisites, because work built on a screen the reviewer turns down is redone.
2. **Prepare it.** For two or more leaves, first see that [workflows are on](references/fan-out-workflow.md#check-that-workflows-are-on). Check the parent and each leaf for a [hold](#check-that-the-work-is-still-wanted), which the query doesn't show. [Claim](#claim-the-issue) each leaf, move it to the active option, [check it for overbuilding](#check-the-issue-for-overbuilding), and [plan its verification](#plan-the-verification). Ask the user about all of it in one question set. Move the parent to the active option with its first leaf.
3. **Hand it out.** [Start](references/fan-out.md#start-each-agent) one fresh agent for each leaf, with the [brief](references/fan-out.md#write-one-brief), in a workspace whose commits you can read. Two or more leaves go out as a [workflow](references/fan-out-workflow.md) where the host has one.
4. **Take it back.** [Check each report](references/fan-out.md#review-before-anything-goes-out) against git and the agent's record, get every leaf its acceptance check, and have [risky leaves attacked](references/fan-out.md#verify-risky-leaves-independently).
5. **Send it out.** Combine finished leaves into [batches](references/fan-out.md#batch-leaves-into-one-pull-request) and push them at the topic's stopping point, not leaf by leaf. You push and merge. Leaf agents never do.
6. **Go on or stop.** Go back to step 1 after each merge and each time a leaf passes step 4. Stop when every child is closed, a leaf failed twice, or a step needs a person. Before you wait for a person, put all finished work into open pull requests, except a batch built on one that is still open. Close the parent through its completion ritual, or leave a handoff comment on it that lists each child's state.

After an interruption, including a compacted conversation, read this skill and the references again and [rebuild the state from GitHub](references/fan-out.md#resume-after-an-interruption) before you resume an agent.

### Mark or clear a blocker

A wait on another issue, a blocker outside the work graph, and a decision only the user can make are recorded differently.

**Prerequisite issue.** Add a native blocked-by dependency from the waiting issue to its prerequisite, list the prerequisite in `Pointers`, and leave Status unchanged. The Project's `is:blocked` filter reflects the dependency, and GitHub clears it when the prerequisite closes. Write it with `gh issue edit <waiting> --add-blocked-by <prerequisite>` and read `blockedBy` back, as in [Add a prerequisite](references/gh-cli.md#canonical-operations). If the write fails, keep the prerequisite in `Pointers` and report that the native dependency relation was not changed. Never leave the task looking fully linked when it is not.

**External blocker.** When marking blocked:

1. Record the blocker, the date, and the exact unblock condition in the managed `Blocked by` section.
2. Add an existing blocked label if repository policy uses one.
3. Move the project item to the existing blocked-status option if available.
4. Verify all supported representations.

When unblocking, remove only the resolved blocker entry and the blocked label, restore the appropriate workflow status, add the resolution date, and verify that no other blocker remains.

**Pending decision.** A decision only the user can make is an external blocker on each issue that waits for it. Don't collect decisions in a parent issue's body for the user to find there, because they wait for days, and don't send a pull request to human review to get one decided. Ask the user directly, several at a time, with the host's question tool when it has one. Make each question self-contained: the issues it blocks, what each option does and costs, and your recommendation as the first option. Read a free-text answer literally, and treat a multiple-choice question answered with nothing selected as "change none of these". Record each answer in the issues it affects, with its date, then unblock them.

### Add implementation notes and links

Use `gh issue comment` with `--body-file` for decisions, gotchas, partial progress, validation results, and commit references. Keep comments concise and append-only. An image helps wherever it explains a problem, a design, or a result faster than text, in an issue as well as in a comment.

For pull requests, use an auto-closing keyword such as `Closes owner/repo#N` only when the merge should close the issue. Otherwise use a non-closing issue reference. Re-read the issue or pull request after changing linkage-sensitive text.

### Pull requests

Read [references/pull-requests.md](references/pull-requests.md) before you open, push to, classify, review, or merge a pull request. Its limits:

- A pull request opens complete: every criterion proven, the [acceptance check](references/pull-requests.md#acceptance-check) run, and the [verification record](references/pull-requests.md#verification-record) in its body. Nothing is verified and no code is reviewed at the pull request. A gap sends it back to draft for the author's side.
- Once open, it takes only fixes for what it holds, never another issue.
- It is labeled `review:ai` or `review:human`. A person confirms every change to what a user sees, this skill's setup, what the repository reserves for a person, and a pull request from a fork. Anything else only a person can decide is one question to the user, not a review.
- An agent merges only after the [merge gate](references/pull-requests.md#merge-gate) passed on the current head and while no [hold](#check-that-the-work-is-still-wanted) stands, and a `review:human` one only after a person approved that head.
- Ready pull requests merge one at a time. Only the one at the front brings in the base, and only when it conflicts or a reviewer asks. After each merge, check the base's CI, the closed issues, and their Status.

### Complete and close

An issue closes only when every criterion has evidence or a recorded descoping. A linked pull request points to evidence and isn't evidence itself. Read every comment again, write the final state into the body, run the cold-start check, add the [completion comment](references/work-item-format.md#completion-comment), and close with the right reason. When a pull request closes the issue, the merge does that last step, as in [After the merge](references/pull-requests.md#after-the-merge). Then read the project item and set the completed option if no automation did. GitHub unblocks dependents by itself.

### Change many items

- GitHub's secondary rate limits allow about 80 content-creating requests per minute and 500 per hour for each user, across the web UI and both APIs. Every create, update, comment, label, field, and dependency write counts, also those of earlier runs in the past hour.
- An agent that reads a prepared body and writes it in the same message writes text it hasn't seen. Require the read and the write in separate messages, and one write per message.
- An empty filter result, such as for `no:priority`, proves nothing until a filter that must match returns items.
- Audit every write's inputs as well as the end state. A wrong write that was corrected later still leaves an edit-history revision and cross-references that a final read-back can't show. Report them.

### Initialize issues and board

Only through the first-use gate, after the user authorizes it, and as [references/initialization.md](references/initialization.md) describes. Create only what is missing. Templates and conventions go out in a pull request that you never merge.

### Keep issue templates current

This skill's templates are the source of truth for every repository that installed them. When a repository's copy differs, finish the current transition, then propose the update as [references/issue-templates.md](references/issue-templates.md) describes, in a pull request that you never merge.

## Failure handling

- **An unclear write:** after a timeout, a dropped connection, or a partial failure, the write may have applied. Read before you retry, and redo only what is missing, because a blind retry of a create makes a duplicate.
- **The same failure again without a new approach:** stop, and record what you tried, the error, and what would unblock it.
- **Denied by the host's permission system:** a human gate. Don't retry it through another tool or another agent. Report it and ask.
- **A missing field or option:** read the fields again once. Never change project configuration in an ordinary operation.
- **Secondary rate limit:** stop writing, wait at least as long as the response asks, and go on from a fresh read.
- **A read that is too large for the host:** narrow it with `--jq` or `--query`, or read the diff from a local fetch.
- **Concurrent edits:** read again and merge. Never overwrite newer content with an older snapshot.

