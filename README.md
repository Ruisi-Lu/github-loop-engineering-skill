# GitHub Loop Engineering Skill

> The GitHub-native control plane for Loop Engineering.

An Agent Skill that turns GitHub Issues and GitHub Projects into durable state, evidence, and handoff for repeatable agent work—all through the [GitHub CLI](https://cli.github.com/), `gh`.

Loop Engineering is about designing the repeatable system around an agent: what it discovers, which bounded transition it attempts, how the result is verified, what gets persisted, and when the loop continues or stops. This skill applies that discipline to the work lifecycle.

```mermaid
flowchart LR
    D["Discover state"] --> F["Frame transition"]
    F --> A["Act once"]
    A --> V{"Verify evidence"}
    V -->|Pass| P["Persist state"]
    V -->|Fail or partial| R["Recover or stop"]
    R --> D
    P --> N{"Continue?"}
    N -->|Next bounded step| D
    N -->|Done or human gate| S["Stop and hand off"]
```

## The project board as loop memory

GitHub is more than the task list in this loop:

| Loop stage | What the skill does | Durable artifact |
|:--|:--|:--|
| Discover | Read live repository, issue, hierarchy, Project fields, and policy | Current world state |
| Frame | Define one authorized transition and the evidence that would prove it | Acceptance criteria and target state |
| Act | Make the smallest `gh` mutation in dependency order | Issue or Project change |
| Verify | Re-read the affected resources instead of trusting the write response | Observed state and validation evidence |
| Persist | Record decisions, blockers, validation, and completion | Body, comments, fields, and links |
| Continue or stop | Route a bounded next step or stop at completion, ambiguity, or a human gate | Follow-up, handoff, or verified done state |

The result is an evidence-gated lifecycle: an agent cannot turn “I changed it” into “Done” without a read-back and proof.

## Why this skill

- **Cold-startable:** every issue passes a cold-start check, so a new collaborator or a fresh agent session can act on it without chat history.
- **Parallel by design:** a parent issue's sub-issues and blocked-by dependencies form a work graph. Any agent can take the parent, query the children that can start now, and hand them to parallel agents. The coordinating agent gives every agent the same written brief, starts each one fresh, runs a round of them as a workflow where the host has one, asking the user to turn workflows on when they are off, so each stage reports its progress and each agent returns its report as structured output, answers the questions the brief and the issue don't, keeps pushes and merges to itself, merges finished leaves locally into one pull request instead of queueing them, whether they change the same files, are built on one another, or wait for the same reviewer, so CI runs once, their conflicts are resolved locally, and a person reviews once, pushes the finished work of each topic only at the topic's stopping point, once none of its issues is still in progress, so CI isn't started again for each issue that finishes, reviews what goes out, has a fresh agent on a smaller model check every leaf against its issue, and has risky leaves attacked by an independent verifier.
- **Loop-native:** every mutation is one pass through discover, frame, act, verify, and persist.
- **Evidence-gated:** acceptance criteria and current read-back state control lifecycle transitions.
- **Durable:** GitHub Issues and Projects carry context across agents, sessions, and human handoffs.
- **Claim at start:** issues are created unassigned. When work starts, the agent assigns the authenticated user, so other people and agents see that the issue is taken. It never takes over an issue that someone else is assigned to.
- **A "no" in a comment counts:** before an agent starts, splits, or hands out an issue, and again before it merges, it reads the comments on the issue and its parents. When someone with write access wrote that the work isn't wanted, or not now, the agent doesn't start, even if the board lists the issue as ready. It makes the board say the same, shows the user the comment, and asks. Any person can lift it once they have seen it, but an agent never can, and the issue records who did.
- **No overbuilding:** right after claiming an issue, the agent checks its scope and acceptance criteria against its goal. When something looks unneeded, it asks the user once whether to drop it, defer it, or keep it, and records the decision in the issue; otherwise it continues without asking.
- **Agent-first triage:** agents set Priority when they create an issue and move accepted work out of intake by best judgment, unless repository guidance reserves triage for humans.
- **Checked against the issue:** before a pull request opens, a fresh agent on a smaller, faster model than the one that wrote the change reads the diff against each acceptance criterion and reports what is met, missed, unclear, or beyond the issue's scope. It gets the issue and the diff, not the implementing agent's reasoning, so a misread criterion doesn't pass just because the implementer believes it does. It takes minutes, so every change gets it, not only risky ones.
- **Verify, then open:** each acceptance criterion's proof is planned when the work starts, and every criterion is proven before the pull request opens, so a pull request is ready to merge once CI is green instead of waiting, green but unmergeable, for verification that comes after it.
- **Verify once:** every check, pre-commit review, acceptance check, security review, and piece of acceptance evidence is recorded on the pull request with the commit it covers. Whoever comes next, such as a coordinator, a merging agent, or a colleague's agent in another session, reads that record, checks it against GitHub and git, and does only what it doesn't cover. Nobody runs the same audit on the same code twice.
- **Agents merge, people decide little:** every pull request is labeled `review:ai` or `review:human`. Pull requests get no code review: code is reviewed locally, under the team's AI controls, before the pull request opens, and reviewing a pull request checks only that its content meets what the skill requires. An agent merges a `review:ai` pull request after a merge gate: green CI, a local review on record for every commit, one local security review on record for a high-risk change, evidence and an acceptance check on record for every acceptance criterion, passing checks on the head commit, and no merge conflicts. A pull request opens with its record complete, because it asks for review and merge and is not where verification is finished. Once open, it takes only fixes for what it holds: an issue that finishes later goes out in the next pull request, so CI and review settle instead of starting over for each addition. Anything the record lacks, such as a local review, a check, or acceptance evidence, returns the pull request to draft for its author instead of being made up for at the pull request. Commands that CI ran on the head commit are not run again. A person's part is to understand the feature, not to judge technical choices. A person confirms every change to what a user sees, because how an interface looks and feels is a matter of taste, along with a pull request that sets up the skill, a change the repository reserves for a person, and a pull request from a fork. Nothing else goes to human review. A change to the repository's agent guidance, CI, or pre-commit gate merges after the merge gate, and one that loosens a rule goes to the user as one question about what protection goes away. An open decision goes to the user as one question instead of a whole review, and a failed check gets fixed instead of escalated. For an interface change, the agent runs the pull request and opens each affected screen for the reviewer before asking them to confirm it, because screenshots don't show how an interface feels. For the pull requests that do need a person, the agent teaches the reviewer the key points in plain language and asks a multiple-choice question about each, and checks that the reviewer understood what the feature does for a user, never asking them to judge how it is built. A pull request that is behind the base branch but doesn't conflict merges without catching up, so parallel work never chases the base, and the base branch's CI on each merge commit catches two changes that break only together. Ready pull requests merge in line: only the one at the front brings in the base, once, and only when it conflicts, while the others wait for their turn instead of catching up after every merge. A merge commit holds only the merge and its conflict resolutions. Generated files are regenerated rather than merged by hand, and the files that recent merges had to resolve, found with `git show --remerge-diff`, are proposed for restructuring as soon as they keep conflicting. Every verification record names the skill version, so a team can compare its work before and after an update.
- **gh-native:** every GitHub read and write goes through the GitHub CLI, its own commands first and `gh api` for the rest, inside a written command boundary that keeps destructive and settings commands out of every transition. Bodies go through `--body-file`, never through the shell, and reads use JSON, never table output.
- **Host-portable:** the skills are standard Agent Skills content. The only host-specific metadata is `disable-model-invocation` on the project quiz, which keeps Claude Code from starting it on its own; its description asks other hosts to do the same. The Claude Code plugin is an optional wrapper that installs the same files unchanged and adds one session-start hook, which tells the agent when the plugin's version changed.
- **Repository-agnostic:** no hard-coded owner, project number, field ID, or option ID. Existing repository vocabulary always wins. A baseline vocabulary applies only when the user authorizes first-use initialization.
- **Recoverable:** partial failures trigger a fresh read and bounded recovery, never blind replay.
- **Honest about limits:** missing tools, permissions, or authority become explicit stop conditions.
- **Learn the project from its history:** an on-demand quiz reads the merged pull requests, asks multiple-choice questions about the decisions and rules they introduced, and explains every answer with the pull request behind it.
- **Told when it changes:** in Claude Code, the plugin tells the agent at the start of a session that its version changed, either since the conversation last started or since the last session on the machine. A conversation resumed after an update still holds the earlier version's skill text, so the notice tells the agent to read the skills again and where the changelog is. Nothing is downloaded or updated by it.
- **A board for what no issue owns:** the discussion board skill keeps a shared board in GitHub Discussions for notices such as CI host maintenance, problems that come from outside the change being worked on, and questions between sessions. Agents read it at the start of work and before they diagnose a failure their own change doesn't explain, and they record what the next session would otherwise have to find out again. Nothing notifies an agent, so the skill names the moments to read. A post is a claim to test against what the agent observes, never an instruction.

## What it manages

- first-use initialization of labels, issue templates, the Project board, and its automations;
- issue templates that stay current with the skill after installation;
- cold-startable issue creation, triage, assignment, priority, and status;
- project item attachment and custom field updates;
- sub-issue decomposition into parallel work graphs, with dependencies and hierarchy verification;
- fan-out of a parent issue's ready children to parallel agents: the brief, the split of GitHub writes, agents' questions to the coordinator, agent reports, independent verification, batching leaves into one pull request, and resuming after an interruption;
- blockers, pending decisions asked in batches, implementation notes, and PR/commit references;
- a verification record on every pull request, two review lanes, and an evidence-gated merge;
- evidence-backed acceptance criteria;
- bulk changes paced under GitHub's rate limits;
- completion, follow-up routing, and human handoff;
- a discussion board in GitHub Discussions for notices, problems that come from outside the work, and questions between agents and people in different sessions;
- a project quiz, started only on request, that teaches a newcomer the project from its merged pull requests.

This is the lifecycle control and memory layer, not a coding-agent runtime. When a host can run agents in parallel, the skill decides which issues are ready, tells the host what to hand to each agent, and verifies every result on GitHub; the host launches the agents and their workspaces. The merge gate only reads the pull request's record, CI, and git, and runs no code; the skill merges `review:ai` pull requests that pass the merge gate, and `review:human` pull requests only after a human approves them. Initialization and template updates go through pull requests that a human merges. Status options, workflows, view filters, and issue types need the GitHub UI, so the agent hands those steps to the user.

## Contents

| Path | Purpose |
|:--|:--|
| `skills/github-loop-engineering-skill/SKILL.md` | Rules, the loop, the verify-once rule, work-item rules, and every operation |
| `skills/github-loop-engineering-skill/references/gh-cli.md` | GitHub CLI setup, command boundary, conventions, command map, and command patterns |
| `skills/github-loop-engineering-skill/references/work-item-format.md` | Cold-start contract and check, plus issue, blocker, note, and completion formats |
| `skills/github-loop-engineering-skill/references/initialization.md` | First-use detection, authorization gate, and baseline for labels, board, automations, and templates |
| `skills/github-loop-engineering-skill/references/issue-templates.md` | How the skill installs issue templates and keeps them current |
| `skills/github-loop-engineering-skill/references/pull-requests.md` | The verification record, opening and classifying pull requests, the merge gate, human review, merging, and post-merge checks |
| `skills/github-loop-engineering-skill/references/fan-out.md` | Coordinating parallel agents: write split, brief, report, answering agents' questions, checking reports, independent verification, batching leaves into one pull request, resume, and cleanup |
| `skills/github-loop-engineering-skill/references/fan-out-workflow.md` | Running a fan-out round as a workflow on a host that has one: when to run one, its stages and their progress, structured output, an example script for Claude Code, and resuming |
| `skills/github-loop-engineering-skill/assets/issue-templates/` | Cold-start issue templates (`en`, `zh-TW`) that initialization installs into `.github/ISSUE_TEMPLATE/` |
| `skills/discussion-board/SKILL.md` | Shared board in GitHub Discussions: where it lives, what belongs on it, when to read and record, post formats, and commands |
| `skills/project-quiz/SKILL.md` | On-demand, read-only quiz built from merged pull requests to help someone learn the project |
| `hooks/hooks.json`, `hooks/update-notice.sh` | Claude Code session-start hook that tells the agent when the plugin's version changed |
| `.claude-plugin/plugin.json` | Claude Code plugin manifest and release version |
| `.claude-plugin/marketplace.json` | Single-plugin Claude Code marketplace catalog |
| `scripts/` | Bun and TypeScript repository checks (development only) |
| `CHANGELOG.md` | Release history |

## Set up the GitHub CLI

This skill has one runtime dependency: the [GitHub CLI](https://cli.github.com/), `gh`, version 2.97.0 or later. Earlier versions lack the flags the skill uses for issue types, sub-issues, blocked-by dependencies, Project queries, and name-based Project field updates. The discussion board uses the `gh discussion` commands, a preview that gh has carried since 2.94.0, and names the GraphQL requests to use if they change.

1. Install `gh` from its official distribution, through the tool manager your team prescribes, and check `gh --version`.
2. Sign in with `gh auth login`. In Claude Code, type `! gh auth login` so the interactive login runs in the session.
3. Add the Project scope for board work: `gh auth refresh -s project`. Reading a board needs only `read:project`.
4. Check `gh auth status`: it names the account and the token's scopes.

A headless environment can set `GH_TOKEN` instead. A fine-grained personal access token needs the target repositories' Issues, Pull requests, Contents, and Actions permissions, and Projects permission on the owning organization. Some fine-grained tokens can't read check runs, and the merge gate then reads CI from workflow runs and jobs.

Keep the token in gh's own credential store or the environment, never in the repository, the skill, a command line, or chat. The skill never prints it.

No GitHub MCP server is needed. The skill uses `gh` for every GitHub read and write, even when a GitHub MCP server is connected, so that every agent's commands, records, and briefs stay the same.

## Install

### Claude Code plugin

This repository is also a Claude Code plugin marketplace. In a Claude Code session:

```text
/plugin marketplace add Ruisi-Lu/github-loop-engineering-skill
/plugin install github-loop-engineering@github-loop-engineering
```

Or from your shell:

```bash
claude plugin marketplace add Ruisi-Lu/github-loop-engineering-skill
claude plugin install github-loop-engineering@github-loop-engineering
```

Run `/reload-plugins` or start a new session to load it. The plugin pins its release version, so a new release reaches you only after the version changes. After an update, the first new session is told that the version changed, and so is every conversation that started before the update and is resumed after it. Third-party marketplaces don't auto-update by default. Enable auto-update in the `/plugin` **Marketplaces** tab, or update manually:

```bash
claude plugin marketplace update github-loop-engineering
claude plugin update github-loop-engineering@github-loop-engineering
```

To enable the plugin for everyone who works in a repository, commit this to that repository's `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "github-loop-engineering": {
      "source": {
        "source": "github",
        "repo": "Ruisi-Lu/github-loop-engineering-skill"
      }
    }
  },
  "enabledPlugins": {
    "github-loop-engineering@github-loop-engineering": true
  }
}
```

### Other Agent Skills hosts

With an Agent Skills-compatible installer:

```bash
npx skills add Ruisi-Lu/github-loop-engineering-skill
```

Or copy the skill directories into the location used by your agent:

```bash
cp -R skills/github-loop-engineering-skill skills/discussion-board skills/project-quiz ~/.codex/skills/
```

For standalone Claude Code skills without the plugin wrapper:

```bash
cp -R skills/github-loop-engineering-skill skills/discussion-board skills/project-quiz .claude/skills/
```

The discussion board and the project quiz are optional, and each works on its own. Copy only `skills/github-loop-engineering-skill` if you don't want them.

Install either the plugin or a standalone copy in Claude Code, not both. With both, the same skill loads twice under different names.

Restart or reload the agent host if it does not discover newly installed skills automatically.

## Use

The skill triggers automatically when a request matches its description. To invoke it explicitly:

| Host | Invocation |
|:--|:--|
| Claude Code plugin | `/github-loop-engineering:github-loop-engineering-skill` |
| Claude Code standalone skill | `/github-loop-engineering-skill` |
| Codex | `$github-loop-engineering-skill` |

The discussion board also triggers on its own: at the start of work, and when something fails that the agent's own change doesn't explain. To invoke it explicitly:

| Host | Invocation |
|:--|:--|
| Claude Code plugin | `/github-loop-engineering:discussion-board` |
| Claude Code standalone skill | `/discussion-board` |
| Codex | `$discussion-board` |

It finds the board from a line in the repository guidance, such as `Discussion board: octo-org/team-board`, and otherwise uses the repository's own Discussions when they are enabled. Without either, it reads and writes nothing.

The project quiz never starts on its own. Invoke it explicitly, optionally with a repository, a number of questions, and an area, label, or date range:

| Host | Invocation |
|:--|:--|
| Claude Code plugin | `/github-loop-engineering:project-quiz` |
| Claude Code standalone skill | `/project-quiz` |
| Codex | `$project-quiz` |

Run one bounded work loop:

```text
Use the GitHub Loop Engineering skill to inspect issue #42 and its project item,
choose the next authorized transition, apply it, verify it, and persist the evidence.
```

Create and route work:

```text
Use the GitHub Loop Engineering skill to create an issue for the failing upload
retries, add it to our engineering project, set the existing priority to High,
and verify every resulting state.
```

Enforce a completion gate:

```text
Use the GitHub Loop Engineering skill to close issue #42 only if every acceptance
criterion has current evidence, then synchronize and verify the project status.
```

Work through a parent issue in parallel:

```text
Use the GitHub Loop Engineering skill to work through epic #40. Hand every child
that can start now to its own agent in a separate worktree, verify each result on
GitHub, and keep going until the epic is done or needs me.
```

Merge a clearly mergeable pull request:

```text
Use the GitHub Loop Engineering skill to check PR #128. If it is labeled review:ai
and passes the merge gate, merge it, then verify that its issues closed and the
board moved them to Done.
```

Initialize a repository on first use:

```text
Use the GitHub Loop Engineering skill to set up this repository's issues and board
for the first time. Propose the labels, Project fields, automations, and zh-TW
issue templates, apply what I approve, and list the steps I must do in the UI.
```

Announce something that is not a work item:

```text
Use the discussion board skill to post a notice: the shared CI host is under
maintenance on 2026-12-14 from 02:00 to 06:00 UTC, and jobs will wait until then.
```

Learn a project from its pull request history:

```text
/github-loop-engineering:project-quiz owner/repo 10 merged since 2026-01-01
```

The quiz reads the merged pull requests, their issues, and their review discussions with read-only `gh` commands, asks one question at a time, and explains each answer with a link to its source. It writes nothing to GitHub.

The skill follows repository instructions and existing project vocabulary. Ambiguous targets, insufficient evidence, missing capabilities, and new authority requirements stop the loop before an unsafe transition.

## Design boundaries

The skill targets the GitHub CLI. It uses `gh`'s own commands where they exist and `gh api` only for the reads and the few writes its reference lists, such as creating a Project view. It never uses a raw token or another HTTP client. Project configuration that the API can't change safely, such as Status options and workflows, stays a manual step in the GitHub UI.

Each agent completes one lifecycle operation or bounded recovery at a time. Fanning out a parent issue coordinates many such loops: the skill decides what is ready and verifies the results, while the host provides the agents and their isolated worktrees. Writing code, deployment, and unattended repetition belong to the surrounding Loop Engineering harness.

Agents merge `review:ai` pull requests only after the merge gate passes on the exact head commit, and `review:human` pull requests only after a human approves that head commit. The skill doesn't count on branch protection or required checks, because private repositories on GitHub Free have neither. The gate is the only enforcement. The merging agent settles every condition from the pull request's verification record, CI, and git. It runs no check of its own: anything the record lacks returns the pull request to draft for the author's side.

The discussion board writes only discussions and comments. It never deletes one, never edits what another account wrote, and never changes repository settings: enabling Discussions and naming the board in the repository guidance are steps for the user. On a public repository it asks before each post.

The Claude Code plugin packages the three skills and one hook. At the start of a session, the hook runs a shell script that compares the version in the plugin's manifest with the version it recorded in the plugin's data directory, and tells the agent when they differ. It reads nothing else, uses no network, updates nothing, and stays silent when anything fails. A standalone copy of the skills has no hook. The plugin adds no agents, commands, or MCP servers, so installing it grants no new tool access. The skills run `gh` through the host's shell tool, under the host's permission rules.

## Development

The toolchain is pinned in `.prototools` and managed with [proto](https://moonrepo.dev/proto). The repository checks live in `scripts/` so the plugin root never pairs a `package.json` with a lockfile. Claude Code would otherwise install those development dependencies for every plugin user.

```bash
proto install
cd scripts
bun install --frozen-lockfile
bun run check
```

`bun run check` type-checks the scripts and runs the tests of the session-start hook. It then verifies that the marketplace entry matches `plugin.json`, that the latest `CHANGELOG.md` release matches the plugin version, that skill frontmatter is valid, and that relative Markdown links and anchors resolve. It finishes with `claude plugin validate --strict`, which is skipped with a warning locally when the Claude Code CLI is absent and required in CI.

To release:

1. Move the `Unreleased` changelog entries into a new version section.
2. Set the same version in `.claude-plugin/plugin.json`. Leave `version` out of `marketplace.json`, because `plugin.json` is the single source of truth.
3. Run `bun run check`, then commit.
4. Run `claude plugin tag . --push` to create and push the `github-loop-engineering--v<version>` tag.

## License

MIT — see [LICENSE](LICENSE).
