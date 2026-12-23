# GitHub CLI reference

Use this reference with the GitHub CLI, `gh`, version 2.99.0 or later. Flags and JSON fields change between releases, so when a command or flag here is unclear or rejected, run `gh <command> <subcommand> --help` on the installed version. Its help wins over these examples.

## Contents

- [Set up gh](#set-up-gh)
- [Command boundary](#command-boundary)
- [Conventions](#conventions)
- [Canonical operations](#canonical-operations)
- [Attach images and videos](#attach-images-and-videos)
- [Command patterns](#command-patterns)
- [What gh can't do](#what-gh-cant-do)

## Set up gh

Check the client before the first GitHub operation in a session:

```sh
gh --version
gh auth status
```

1. **Version.** gh 2.99.0 or later is required. Older versions lack flags this skill relies on, such as `--attach` on `gh issue` and `gh pr`, `--blocked-by`, `--parent`, and `--type` on `gh issue`, and `--query` on `gh project item-list`. When gh is missing or older, ask the user to install or upgrade it from the official distribution, through the tool manager the repository or organization prescribes. Get the host's approval before downloading software.
2. **Authentication.** `gh auth status` names the account and the token's scopes. When it reports no login, the user runs `gh auth login` themselves, because it is interactive: in Claude Code, suggest `! gh auth login`. A headless environment can set `GH_TOKEN` instead.
3. **Scopes.** Issue and pull request work needs `repo` for a private repository, or `public_repo` for a public one. Project reads need `read:project`, and project writes need `project`: `gh auth refresh -s project` adds it, and the user runs it, because it opens a browser. A fine-grained personal access token needs the matching repository permissions, Projects permission on the owning organization, and Actions read to read CI.
4. **Smoke test.** Read the authenticated login, one issue, and the selected Project before the first write:

```sh
gh api user --jq .login
gh issue view 1 -R octo-org/widgets --json number,title
gh project view 7 --owner octo-org --format json --jq .title
```

Never print, echo, or pass the token itself. Don't run `gh auth token`, don't write a token into a file, the repository, or chat, and don't put one on a command line. gh keeps its credentials in the system keyring or its own configuration.

If gh can't be installed or authenticated, stop with the exact step the user must complete. Don't substitute `curl` or another client that needs the raw token.

## Command boundary

gh can do far more than this skill needs, including deleting repositories and changing their settings. Use a command only when the framed transition needs it:

| Allowed | Use |
|:--|:--|
| `gh issue`, `gh pr`, `gh label`, `gh project`, `gh search` | The operations in this reference |
| `gh run list`, `gh run view`, `gh pr checks`, `gh workflow view` | Reading CI. The loop never triggers, reruns, or cancels a workflow |
| `gh api` with GET, or with the writes this reference shows | Reads the porcelain commands don't cover, and the writes listed here |
| `gh repo view`, `gh repo clone` | Reading repository metadata, and a checkout for a pull request |

Never run these unless the user asks for exactly that operation: `gh repo delete`, `gh repo edit`, `gh repo archive`, `gh repo rename`, `gh secret`, `gh variable`, `gh ruleset`, `gh release`, `gh workflow run`, `gh workflow enable` or `disable`, `gh run rerun` or `cancel`, `gh issue delete`, `gh issue transfer`, `gh project delete`, `gh project field-delete`, `gh label delete`, `gh label create --force`, `gh label edit` on an existing label, `gh pr merge --admin`, `gh pr merge --auto`, and any `gh api` request with `-X DELETE`, `PUT`, or `PATCH` other than those shown here. A denial by the host's permission system for any gh command is a human gate, as [Failure handling](../SKILL.md#failure-handling) says.

## Conventions

- **Name the repository.** Pass `-R owner/repo` to every `gh issue`, `gh pr`, `gh label`, and `gh run` command unless the working directory is a checkout of that exact repository. A checkout's `origin` can be a fork.
- **Read JSON, not tables.** Pass `--json` with the fields you compare, or `--format json` for `gh project`, and filter with `--jq`. Table output changes between versions and truncates text.
- **Write text from a file.** Write every issue body, pull request body, and comment to a file in a temporary directory and pass it with `--body-file`, or `-F body=@file` for `gh api`. A body passed inline goes through the shell, which expands backticks, `$`, and quotes, and a body full of Markdown code spans is exactly what it mangles. Read what you wrote back from GitHub before you report it.
- **Paginate.** List commands return 30 items by default. Pass `--limit` above the count you expect, and treat a result that returns exactly the limit as possibly cut short: raise the limit and read again. For `gh api` lists, pass `--paginate`, and `--slurp` when you need one JSON array.
- **Identifiers.** gh resolves issues and pull requests by number or URL, labels, milestones, and Projects by name or title, and Project fields and options by name with `--field` and `--value`. Use those, and fetch an ID only when a command needs one, in the same session. An issue's number, its database ID, its node ID, and its Project item ID are four different values.
- **Exit codes.** A non-zero exit means the command failed, except `gh pr checks`, which exits 8 while checks are pending, and 1 with "no checks reported" when the head has none. An error on a write doesn't prove the write didn't happen: read before retrying, as [Failure handling](../SKILL.md#failure-handling) says.

## Canonical operations

| Goal | Command |
|:--|:--|
| Identify the current user | `gh api user --jq .login`, or `@me` where a flag accepts it |
| Read an issue | `gh issue view N --json number,title,body,state,stateReason,labels,assignees,milestone,issueType,parent,subIssues,subIssuesSummary,blockedBy,blocking,projectItems,closedByPullRequestsReferences,updatedAt` |
| Read an issue's comments | `gh issue view N --json comments`, or `gh api repos/{owner}/{repo}/issues/N/comments --paginate` for a long thread |
| Search for duplicates | `gh issue list --search "<words> in:title,body" --state all --json number,title,state --limit 50` |
| Read many issues compactly | `gh issue list --json number,labels,assignees --limit 500` with only the fields you compare |
| Create an issue | `gh issue create --title ... --body-file ... --label ... --type ... --milestone ...` |
| Create a child under a parent | `gh issue create ... --parent N` |
| Attach or detach a sub-issue | `gh issue edit CHILD --parent N`, `gh issue edit CHILD --remove-parent`, or `gh issue edit N --add-sub-issue CHILD` |
| Reorder sub-issues | `gh api -X PATCH repos/{owner}/{repo}/issues/N/sub_issues/priority -F sub_issue_id=<id> -F after_id=<id>` |
| Add or remove a prerequisite | `gh issue edit N --add-blocked-by M` or `--remove-blocked-by M` |
| Update body, title, type, or milestone | `gh issue edit N --body-file ...`, `--title`, `--type`, `--milestone` |
| Add or remove labels | `gh issue edit N --add-label ... --remove-label ...` |
| Assign or unassign | `gh issue edit N --add-assignee @me` or `--remove-assignee login` |
| Add a timeline note | `gh issue comment N --body-file ...` |
| Attach an image or video | `--attach ./screen.png` on `gh issue create`, `edit`, and `comment`, and on `gh pr create`, `edit`, and `comment`, as in [Attach images and videos](#attach-images-and-videos) |
| Look at an attachment | `gh api <attachment URL> > "$TMP/screen.png"`, then open the file |
| Close an issue | `gh issue close N --reason completed`, `--reason "not planned"`, or `--duplicate-of M` |
| Reopen an issue | `gh issue reopen N` |
| List issue types | `gh api graphql -f query='query($o:String!,$r:String!){repository(owner:$o,name:$r){issueTypes(first:50){nodes{name description}}}}' -f o=OWNER -f r=REPO` |
| Create a milestone | `gh api repos/{owner}/{repo}/milestones -f title=... -f description=...` |
| List labels | `gh label list --json name,color,description --limit 500` |
| Create a missing label | `gh label create NAME --color RRGGBB --description ...` |
| Find Projects | `gh project list --owner OWNER --format json --limit 100` |
| Read a Project | `gh project view N --owner OWNER --format json` |
| List a Project's fields and options | `gh project field-list N --owner OWNER --format json --limit 100` |
| List a Project's items | `gh project item-list N --owner OWNER --format json --limit 500` |
| Find work that can start now | `gh project item-list N --owner OWNER --query "status:Todo -is:blocked" --format json` |
| Find a parent's ready children | `--query "parent-issue:owner/repo#N status:Todo -is:blocked"` |
| Add an issue to a Project | `gh project item-add N --owner OWNER --url <issue URL> --format json` |
| Set a Project field | `gh project item-edit N --owner OWNER --url <issue URL> --field Status --value "In Progress"` |
| Clear a Project field, only when asked | `gh project item-edit --id <item ID> --project-id <project ID> --field-id <field ID> --clear` |
| Create a Project, only when asked | `gh project create --owner OWNER --title ...` |
| Link a Project to a repository | `gh project link N --owner OWNER --repo REPO` |
| Create a single-select field | `gh project field-create N --owner OWNER --name Priority --data-type SINGLE_SELECT --single-select-options "P0,P1,P2"` |
| Create a Project view | `createProjectV2View` through `gh api graphql`, as in [Add a project view](#add-a-project-view-during-initialization) |
| Read Project workflows | `gh api graphql` on `projectV2.workflows`, as in [Read project workflows](#read-project-workflows) |
| Read a pull request | `gh pr view N --json number,title,body,state,isDraft,isCrossRepository,headRefName,headRefOid,baseRefName,mergeable,labels,latestReviews,reviewDecision,closingIssuesReferences,author` |
| Read a PR's files | `gh api repos/{owner}/{repo}/pulls/N/files --paginate --jq '.[].filename'`. `gh pr view --json files` stops at 100 |
| Read a PR's commits | `gh api repos/{owner}/{repo}/pulls/N/commits --paginate --jq '.[].sha'`, which stops at 250. `gh pr view --json commits` stops at 100. For more, use `git rev-list <base>..<head>` on a local fetch |
| Read a PR's comments and reviews | `gh pr view N --json comments,reviews` |
| Read a PR's CI | `gh pr checks N --json name,state,bucket,workflow,event,link` |
| Read a commit's workflow runs | `gh run list --commit SHA --json databaseId,workflowName,event,status,conclusion,headSha --limit 100` |
| Read a run's jobs and steps | `gh run view RUN --json jobs` |
| Read failed jobs' logs | `gh run view RUN --log-failed` |
| Open a PR | `gh pr create --base ... --head ... --title ... --body-file ... --label review:ai` |
| Edit a PR | `gh pr edit N --body-file ...`, `--add-label`, `--remove-label`, `--add-reviewer`, `--add-assignee` |
| Merge a PR | `gh pr merge N --squash --match-head-commit SHA --subject ...`, or `--merge` |
| Read a file at a ref without a checkout | `gh api -H "Accept: application/vnd.github.raw" "repos/{owner}/{repo}/contents/PATH?ref=REF"` |
| Propose file changes | A branch, commits, and `gh pr create` in a checkout, as in [Propose issue templates](#propose-issue-templates-in-a-pull-request) |

Inside a checkout of the target repository, `gh api` fills in `{owner}` and `{repo}` itself. Elsewhere, write the owner and repository out.

Some reads return more than a host accepts in one result, such as the files or the diff of a large pull request, or a parent's sub-issues with full bodies. Request only the fields you compare, filter with `--jq`, use a Project query with `parent-issue:`, or read the diff from a local fetch of the pull request's head.

Create a Project only when the user explicitly asks for one. Use views, fields, and status updates only when the user or repository policy asks for them: they are project configuration or reporting, not ordinary work-item transitions.

## Attach images and videos

`--attach` uploads a local image or video, and needs push access to the repository. In the body file, write `![what it shows](./screen.png)` where it belongs, and pass the same file:

```sh
gh issue comment 12 -R octo-org/widgets --body-file "$TMP/comment.md" --attach "$TMP/screen.png"
```

gh replaces the path with the uploaded URL. A path in the body is relative to the body file, and a file the body doesn't name goes to the end. A video plays inline when its reference, `![](./flow.mp4)`, is a paragraph of its own. An image can hold 10 MB, and so can a video on a free plan.

- Say in the text what the picture shows and which commit it comes from. A search, and a reader who gets only the text, must not miss the point.
- Look at each picture and video before you attach it. In a public repository, anyone can open it without signing in.
- gh can create the issue or comment although an upload failed. Read it back.

## Command patterns

What the commands above don't tell you. The examples use `octo-org/widgets`, Project 7 of `octo-org`, and `$TMP` for a temporary directory outside the repository.

- **Create an issue** without `--project`, and add it with `gh project item-add`, which returns the existing item when an auto-add workflow was faster. `gh issue create` fails on an unknown label or type.
- **Replace a body** from the one you just read. `--body-file` overwrites all of it, so read `updatedAt` again right before the write, and merge when it moved.
- **Set a Project field** one item and one field per call. `--owner` names the Project's owner, whose login can differ from the one in `--url`. `--clear` takes IDs.
- **Attach a sub-issue** in another repository by its parent's URL. Attaching a child that already has a parent moves it.
- **Close** a duplicate with `--duplicate-of`, and use `--reason "not planned"` only for an explicit decision. `closedByPullRequestsReferences` shows linkage, not that a pull request merged.
- **Create a label** only when the list lacks it. The color has no `#`, and `--force` overwrites an existing label.

### Find work that can start now

```sh
gh project item-list 7 --owner octo-org --format json --limit 200 \
  --query "parent-issue:octo-org/widgets#40 status:Todo -is:blocked"
```

`-is:blocked` keeps the items whose prerequisites are all closed. `parent-issue:` matches direct sub-issues only, so query each container. The query doesn't read comments, so an item it returns can still be on [hold](../SKILL.md#check-that-the-work-is-still-wanted). A filter with a typo also returns nothing: before you trust an empty result, run one that must match.

### Add a project view during initialization

gh has no view command, so use GraphQL. Read the Project's node ID and the IDs of the fields to show, then create the view:

```sh
gh project view 7 --owner octo-org --format json --jq .id
gh project field-list 7 --owner octo-org --format json --jq '.fields[] | {name, id}'
gh api graphql -f query='
  mutation($project: ID!, $name: String!, $fields: [ID!]!) {
    createProjectV2View(input: {
      projectId: $project, name: $name, layout: BOARD_LAYOUT,
      configuration: { visibleFieldIds: $fields }
    }) { projectV2View { name number layout } }
  }' -f project=PVT_... -f name=Board -f 'fields[]=PVTF_...' -f 'fields[]=PVTSSF_...'
```

Use `TABLE_LAYOUT` for a table. A view's filter and its grouping are set in the GitHub UI, so hand those steps to the user, such as the `Ready` view's filter.

### Read project workflows

```sh
gh api graphql -f query='
  query($owner: String!, $number: Int!) {
    organization(login: $owner) { projectV2(number: $number) {
      workflows(first: 20) { nodes { name enabled } }
    } }
  }' -f owner=octo-org -F number=7
```

Use `user(login:)` for a Project a user owns. This reads which workflows exist and whether they are on, not their filters or the status they set. Turning a workflow on or off, and configuring it, happen in the GitHub UI.

### Propose issue templates in a pull request

Work in a checkout, from a clone in a temporary directory when there is none, on a branch from the default branch, which `gh repo view --json defaultBranchRef` names. Commit through the repository's hooks, and open the pull request with `--label review:human`. Never push to the default branch or merge it yourself. Templates apply only once they are on the default branch.

### Open and label a pull request

```sh
gh pr create -R octo-org/widgets --base main --head feat/retry-metrics \
  --title "feat(api): make upload retries observable" \
  --body-file "$TMP/pr.md" --label review:ai
gh pr edit 128 -R octo-org/widgets --add-label review:human --remove-label review:ai   # change the lane
gh pr ready 128 -R octo-org/widgets --undo   # back to draft; without --undo, ready again
```

### Read CI results

```sh
gh pr checks 128 -R octo-org/widgets --json name,state,bucket,workflow,event,link
# when checks can't be read, or for the jobs and their steps
gh run list -R octo-org/widgets --commit <sha> --json databaseId,workflowName,event,status,conclusion,headSha --limit 100
gh run view <run> -R octo-org/widgets --json jobs
gh run view <run> -R octo-org/widgets --log-failed
```

A check passed only when its `bucket` is `pass`, or `skipping` because its own conditions skipped it. Some fine-grained tokens can't read checks. Among the runs, keep those with the commit's SHA and the event `pull_request`, or `push` for the base branch's CI on a merge commit. `mergeStateStatus` is computed in the background, mixes in reviews and branch rules, and names no failing check, so it says nothing about CI.

To see which commands CI ran, read the workflow file at the head with `git show <sha>:.github/workflows/<file>`, and match its steps with the steps that succeeded.

### Merge a pull request

```sh
gh pr merge 128 -R octo-org/widgets --squash --match-head-commit <sha> \
  --subject "feat(api): make upload retries observable (#128)"
gh pr view 128 -R octo-org/widgets --json state,mergedAt,mergeCommit
```

[Merge](pull-requests.md#merge) says when, and when to use `--merge` instead. `--admin` bypasses the repository's rules, and `--auto` merges after the gate's reads are stale. With a merge queue, gh only adds the pull request to it, so read its state until it merged or left the queue.

## What gh can't do

These need the GitHub UI. Hand them to the user as exact steps during initialization, and record them as confirmed by the user:

- adding, renaming, recoloring, or describing the options of an existing single-select field, such as Status;
- setting a field's option colors and descriptions, which `gh project field-create` doesn't take;
- configuring Project workflows, and a view's filter and grouping;
- creating issue types and organization issue fields, which an organization owner does;
- repository features and settings, such as enabling issues.

Don't route these through GraphQL mutations either. Replacing a single-select field's options through the API can drop the values every item holds, and the UI handles that safely.
