# Contributing

Open a pull request against `main`. Describe the situation in which an agent goes wrong today, and what it does after your change.

## Check a change

Bun is pinned in `.prototools` and installed with [proto](https://moonrepo.dev/proto).

```sh
proto install
cd scripts
bun install --frozen-lockfile
bun run check
```

`bun run check` runs the type check, the tests of the session-start hook and of the fan-out script, and the validation of the manifests, versions, skill metadata, issue templates, and links. It ends with `claude plugin validate --strict`, which is skipped with a warning when the Claude Code CLI is missing. CI runs the same command and fails without the CLI.

Keep `package.json` and its lockfile inside `scripts/`. In the root, Claude Code would install the dependencies for everyone who installs the plugin.

## Write skill text

The text in `skills/` is what an agent reads while it works, so every sentence costs attention.

- State the principle and the hard limit, and leave the steps to the agent. Spell out a procedure only where a capable agent gets it wrong.
- Say each rule in one place and link to it.
- Section names, labels, record formats, and the numbers of the merge gate's conditions are contracts between agents. Change one only together with everything that reads it.
- Try a changed rule on an agent that hasn't seen it, with a case that tempts it to do the wrong thing.
- Describe the change under `Unreleased` in [CHANGELOG.md](CHANGELOG.md).

Commit messages follow the Angular format, such as `fix(skill): read every page of a pull request's files`.

## Release

For maintainers, with a signing key set up in git:

1. Set the version in `.claude-plugin/plugin.json`, the only place that holds it.
2. Move the `Unreleased` entries in `CHANGELOG.md` under the new version with its date, and update the compare links.
3. Run `bun run check`, commit as `chore(release): X.Y.Z`, push to `main`, and wait for CI.
4. Tag the release commit with a signed tag, and push it:

   ```sh
   git tag -s github-loop-engineering--vX.Y.Z -m "github-loop-engineering X.Y.Z"
   git push origin github-loop-engineering--vX.Y.Z
   ```

5. Save the version's changelog section as `notes.md` outside the repository, and publish a GitHub Release from the tag:

   ```sh
   gh release create github-loop-engineering--vX.Y.Z --verify-tag --latest \
     --title "github-loop-engineering X.Y.Z" --notes-file notes.md
   ```
