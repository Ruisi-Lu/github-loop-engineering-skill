/**
 * Tests for the SessionStart hook that tells the agent the plugin's version changed.
 *
 * Each test runs the real script with a throwaway plugin root and data directory.
 */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const script = resolve(import.meta.dir, "..", "hooks", "update-notice.sh");

let work: string;
let root: string;
let data: string;

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), "update-notice-"));
  root = join(work, "plugin");
  data = join(work, "data");
  mkdirSync(join(root, ".claude-plugin"), { recursive: true });
});

afterEach(() => {
  rmSync(work, { recursive: true, force: true });
});

function install(version: string, pluginRoot = root): void {
  mkdirSync(join(pluginRoot, ".claude-plugin"), { recursive: true });
  writeFileSync(
    join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "github-loop-engineering", version }, null, 2),
  );
}

type Run = { exitCode: number; stdout: string; stderr: string };

function start(session: string | undefined, env: Record<string, string | undefined> = {}): Run {
  const input = session === undefined ? "" : JSON.stringify({ session_id: session, hook_event_name: "SessionStart" });
  const result = Bun.spawnSync(["sh", script], {
    stdin: Buffer.from(input),
    env: { PATH: process.env.PATH, CLAUDE_PLUGIN_ROOT: root, CLAUDE_PLUGIN_DATA: data, ...env },
  });
  return { exitCode: result.exitCode, stdout: result.stdout.toString(), stderr: result.stderr.toString() };
}

function notice(run: Run): { systemMessage: string; context: string } {
  const parsed = JSON.parse(run.stdout) as {
    systemMessage: string;
    hookSpecificOutput: { hookEventName: string; additionalContext: string };
  };
  expect(parsed.hookSpecificOutput.hookEventName).toBe("SessionStart");
  return { systemMessage: parsed.systemMessage, context: parsed.hookSpecificOutput.additionalContext };
}

function silent(run: Run): void {
  expect(run).toEqual({ exitCode: 0, stdout: "", stderr: "" });
}

test("the first run records the version and says nothing", () => {
  install("1.0.0");
  silent(start("session-a"));
  expect(readdirSync(join(data, "sessions"))).toEqual(["session-a"]);
});

test("an unchanged version says nothing", () => {
  install("1.0.0");
  silent(start("session-a"));
  silent(start("session-a"));
  silent(start("session-b"));
});

test("a new conversation is told once that the version changed", () => {
  install("1.0.0");
  silent(start("session-a"));
  install("1.1.0");
  const run = start("session-b");
  expect(run.exitCode).toBe(0);
  const { systemMessage, context } = notice(run);
  expect(systemMessage).toBe("github-loop-engineering changed from 1.0.0 to 1.1.0");
  expect(context).toContain("changed from version 1.0.0 to 1.1.0");
  expect(context).toContain("The last session on this machine ran 1.0.0");
  expect(context).toContain(join(root, "CHANGELOG.md"));
  silent(start("session-c"));
});

test("a resumed conversation is told even after another one was", () => {
  install("1.0.0");
  silent(start("session-a"));
  install("1.1.0");
  notice(start("session-b"));
  const { context } = notice(start("session-a"));
  expect(context).toContain("This conversation last started under 1.0.0");
  expect(context).toContain("read a skill and its references again");
  silent(start("session-a"));
});

test("a downgrade is reported as a change too", () => {
  install("2.0.0");
  silent(start("session-a"));
  install("1.9.0");
  expect(notice(start("session-a")).systemMessage).toBe("github-loop-engineering changed from 2.0.0 to 1.9.0");
});

test("a session without an id still compares with the last session", () => {
  install("1.0.0");
  silent(start(undefined));
  install("1.1.0");
  expect(notice(start(undefined)).context).toContain("The last session on this machine ran 1.0.0");
  expect(readdirSync(join(data, "sessions"))).toEqual([]);
});

test("a session id that is not a plain name never becomes a path", () => {
  install("1.0.0");
  silent(start("../../escape"));
  silent(start("a/b"));
  expect(readdirSync(join(data, "sessions"))).toEqual([]);
  expect(existsSync(join(work, "escape"))).toBe(false);
});

test("a plugin path with quotes and backslashes still gives valid JSON", () => {
  const odd = join(work, 'pl"ug\\in');
  install("1.0.0", odd);
  silent(start("session-a", { CLAUDE_PLUGIN_ROOT: odd }));
  install("1.1.0", odd);
  expect(notice(start("session-a", { CLAUDE_PLUGIN_ROOT: odd })).context).toContain(join(odd, "CHANGELOG.md"));
});

test("a stored version is never printed raw", () => {
  install("1.0.0");
  silent(start("session-a"));
  writeFileSync(join(data, "last-version"), '9.9.9","x":"\\\n');
  install("1.1.0");
  expect(notice(start("session-b")).systemMessage).toBe("github-loop-engineering changed from 9.9.9x to 1.1.0");
});

test("missing directories, a missing manifest, or a manifest without a version say nothing", () => {
  install("1.0.0");
  silent(start("session-a", { CLAUDE_PLUGIN_DATA: undefined }));
  silent(start("session-a", { CLAUDE_PLUGIN_ROOT: undefined }));
  silent(start("session-a", { CLAUDE_PLUGIN_ROOT: join(work, "absent") }));
  writeFileSync(join(root, ".claude-plugin", "plugin.json"), "{}");
  silent(start("session-a"));
  expect(existsSync(data)).toBe(false);
});

test("a data directory that can't be created says nothing", () => {
  install("1.0.0");
  writeFileSync(join(work, "file"), "");
  silent(start("session-a", { CLAUDE_PLUGIN_DATA: join(work, "file", "data") }));
});
