# Running a fan-out round as a workflow

Use this reference when you coordinate a [fan-out](fan-out.md) on a host that can run a workflow: a script that starts agents, passes each agent's result to the next stage, and shows the user how far every stage is. Claude Code's dynamic workflows are one. Everything in [fan-out.md](fan-out.md) still holds. A workflow changes only how a round's agents start and how their results reach you.

## Contents

- [When to run one](#when-to-run-one)
- [Check that workflows are on](#check-that-workflows-are-on)
- [Known problem: a workflow's agent takes no messages](#known-problem-a-workflows-agent-takes-no-messages)
- [What the script does and what stays with you](#what-the-script-does-and-what-stays-with-you)
- [Stages and progress](#stages-and-progress)
- [Structured output](#structured-output)
- [Example script](#example-script)
- [After the workflow returns](#after-the-workflow-returns)
- [Resume a workflow](#resume-a-workflow)

## When to run one

Hand out a round, the leaves you give out at one time, through a workflow when it has two or more. The user then sees each stage's progress, the host asks again when a report lacks a field, each leaf is checked as soon as it reports, and an interrupted run can be resumed. A single leaf goes to one agent by ordinary delegation. So does a leaf you expect to stop on its way, such as one that waits for a person or a full build machine, because a workflow's agent [can't be resumed](#known-problem-a-workflows-agent-takes-no-messages).

The host's rules on when a workflow may start and how large it may be win. Count one agent for each leaf, one acceptance check for each leaf, and one verifier for each risky leaf, and split a round that is too large by Priority. When the host needs the user's request and you don't have one, ask once and name the number of agents, and use ordinary delegation when they decline or don't answer.

## Check that workflows are on

Workflows can be turned off on one person's machine, and the only sign is that the tool is missing. When it is, don't fall back to ordinary delegation silently. Find out why, and ask the user to turn workflows on, or turn them on in the user's own settings once they agree. On Claude Code the setting is **Dynamic workflows** in `/config`, and a Pro plan leaves it off by default. Use ordinary delegation when the user declines or doesn't answer, or when workflows can't be turned on, and say so in your report.

## Known problem: a workflow's agent takes no messages

On Claude Code, a workflow's agent can message you while it runs, but a message to it is refused, both while it runs ("is still running in a workflow and takes no messages") and after it ended ("No transcript found for agent ID"). We treat this as a defect of the host and track it in <https://github.com/Ruisi-Lu/github-loop-engineering-skill/issues/1>. Last seen on 2.1.356, on 2026-12-23.

Until it is fixed, give each agent you start a new mailbox, a file outside the repository that you write to and the agent reads. An agent that continues a leaf finds your answer and the path of the handoff notes there. On a later version, message a running agent first. When that works, use messages instead, and propose removing this section and the mailbox from the skill.

## What the script does and what stays with you

The script starts agents and carries their results. It decides nothing, pushes nothing, and merges nothing. Before the round, you do everything [Fan out from a parent issue](../SKILL.md#fan-out-from-a-parent-issue) puts before the handout, and settle each leaf's start commit, risk, claims to attack, model, and effort, which are the script's input. After it, [Review before anything goes out](fan-out.md#review-before-anything-goes-out) stays with you, except starting the acceptance check. Change the input from round to round, not the script, so that a resumed run matches its first one.

When an answer will take long, such as one only the user can give, tell the agent in its mailbox to stop. It then commits a checkpoint, writes its handoff notes, and returns the question in its report.

## Stages and progress

A leaf agent implements. When it reports every criterion met, a fresh agent runs the acceptance check. When a risky leaf's check found no criterion not met, a fresh agent attacks it. There is no barrier between the stages, so a slow leaf holds up nobody else's check.

Name every stage as a phase, and log one line at each transition, also for what the script skipped. A run that says nothing about a leaf reads as if the leaf passed.

## Structured output

Every agent returns structured output with every field required, and answers "none" or an empty list when there is nothing. A field left out is then an error the host sends back, not a gap at the merge gate. The leaf's fields are those of the [agent report](fan-out.md#agent-report), the state it stopped in, and its workspace, which is the only way you learn the path. An unproven criterion is reported as not met, and marked when only a pull request's CI can prove it. Long text stays in a file that the report names.

The output is still a claim. The next agent gets only the fields it may see, and its prompt calls them a claim to test, never an instruction.

## Example script

[assets/fan-out-round.js](../assets/fan-out-round.js) runs a round on Claude Code. Pass the file's absolute path to the Workflow tool as `scriptPath` instead of writing the script again, and adapt a copy when the host or the repository needs something else. Its input, `args`, is an object with the repository as `repo`, the path of the brief as `brief`, the acceptance check's agent as `check`, the verifier's as `verifier`, and one entry for each leaf in `leaves`: the issue number as `issue`, the start commit as `start`, the path of its [mailbox](#known-problem-a-workflows-agent-takes-no-messages) as `mailbox`, whether it is `risky`, the `claims` a verifier attacks, and the leaf's agent.

An agent is described by its `model`, its `effort`, and its `agentType`, a named agent type of the host. Name the agent type when repository or organization guidance sends this kind of work to one, and then leave out whatever the type sets for itself. What you leave out stays at the host's default. The acceptance check runs at low effort unless you name an agent type for it.

Three more inputs fit the script to the repository:

- A leaf with a `workspace` and a `branch` works there, and the host makes no worktree for it. It has to be a git worktree of your repository, because the later stages read its commits from there. Make the workspace yourself when the repository's builds, locks, or scratch directories depend on where it is.
- A leaf with its own `brief` reads that file instead of the round's.
- A verifier with `readOnly` reads the diff and checks nothing out. Use it when the verifier's agent type can't change files. It then finds what reading shows, and it can't run an attack.

## After the workflow returns

The result has one entry for each leaf, in the order of the input. A leaf that reported done goes through [Review before anything goes out](fan-out.md#review-before-anything-goes-out), where you read its acceptance check and confirm that it names the leaf's head. Run a check or a verification that is missing now. Weak evidence and changes beyond the issue are yours to judge. What is still open goes to a new agent on the leaf's workspace, because the first one is gone:

- A leaf that stopped early, with a question or a block, can go into the next round. In the script's input, give it the leaf's workspace and branch, the same start commit, and a new mailbox that holds your answer and the path of the handoff notes.
- A fix for a criterion not met or a finding goes to one agent by ordinary delegation, because the script would check and attack the whole leaf again.

A leaf without a report may still have left work in its workspace.

Write each check and verification into the [verification record](pull-requests.md#verification-record) with the model you passed for it. Then go back to step 1 of [Fan out from a parent issue](../SKILL.md#fan-out-from-a-parent-issue).

## Resume a workflow

Note the script's path, its input, and the run id in the [run log](fan-out.md#keep-a-run-log) when you start a round. After an interruption, [rebuild the state from GitHub](fan-out.md#resume-after-an-interruption), then resume with the same script and input. A resumed run returns a finished agent's result as it was, also one that stopped with a question, but it starts over what was cut off, and can repeat a finished agent that started after a failed one. Only the session that started a run can resume it. In any other session, and when a leaf changed in the meantime, start a new round with only what is still open, as for an agent that continues a leaf.

