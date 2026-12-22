/**
 * Tests for the workflow script that runs a fan-out round.
 *
 * Each test runs the script as it ships, against stand-ins for the
 * functions a workflow host provides. The stand-in for pipeline() follows what Claude Code
 * 2.1.353 does: the first stage gets the item twice, and a stage that throws or returns
 * null ends that item as null and skips its later stages.
 */
import { expect, test } from "bun:test";
import { resolve } from "node:path";

const script = resolve(
  import.meta.dir,
  "..",
  "skills",
  "github-loop-engineering-skill",
  "assets",
  "fan-out-round.js",
);
const source = await Bun.file(script).text();

type Json = Record<string, unknown>;
type Call = { prompt: string; opts: Json };
type Stage = (previous: unknown, item: unknown, index: number) => unknown;
type Reply = (call: Call) => unknown;

const AsyncFunction = (async () => {}).constructor as new (...parameters: string[]) => (...values: unknown[]) => Promise<unknown>;

async function pipeline(items: unknown[], ...stages: Stage[]): Promise<unknown[]> {
  return Promise.all(
    items.map(async (item, index) => {
      let value: unknown = item;
      for (const stage of stages) {
        try {
          value = await stage(value, item, index);
        } catch {
          return null;
        }
        if (value === null || value === undefined) return null;
      }
      return value;
    }),
  );
}

async function run(args: Json, reply: Reply): Promise<{ result: Json[]; calls: Call[]; logs: string[] }> {
  const calls: Call[] = [];
  const logs: string[] = [];
  const agent = async (prompt: string, opts: Json = {}): Promise<unknown> => {
    const call = { prompt, opts };
    calls.push(call);
    return reply(call);
  };
  const body = source.replace("export const meta", "const meta");
  const script = new AsyncFunction("agent", "pipeline", "phase", "log", "args", body);
  const result = await script(agent, pipeline, () => {}, (line: string) => logs.push(line), args);
  return { result: result as Json[], calls, logs };
}

const report = (overrides: Json = {}): Json => ({
  status: "done",
  workspace: "/work/leaf",
  branch: "leaf/41",
  head: "abc1234",
  criteria: [{ criterion: "Lists are sorted", met: true, evidence: "bun test sort" }],
  ...overrides,
});
const checked = (result: string): Json => ({ head: "abc1234", criteria: [{ criterion: "Lists are sorted", result, shownBy: "sort.ts:3" }], weakEvidence: [], beyondScope: [] });
const leaf = (overrides: Json = {}): Json => ({ issue: 41, start: "base000", mailbox: "/run/mailbox-41.md", risky: false, claims: [], ...overrides });
const round = (leaves: Json[], overrides: Json = {}): Json => ({ repo: "owner/repo", brief: "/run/brief.md", check: { model: "small" }, leaves, ...overrides });
const phaseOf = (call: Call): unknown => call.opts.phase;

function replies(byPhase: Record<string, unknown>): Reply {
  return (call) => {
    const value = byPhase[String(phaseOf(call))];
    if (value instanceof Error) throw value;
    return value;
  };
}

test("the script starts with a literal meta", () => {
  expect(source.startsWith("export const meta = {")).toBe(true);
  const literal = /^export const meta = (\{[\s\S]*?^\})$/m.exec(source)?.[1] ?? "";
  // Evaluated with no scope: a variable, a call or an interpolation in it would throw.
  const meta = new Function('"use strict"; return (' + literal + ")")() as { name: string; description: string; phases: { title: string }[] };
  expect(meta.name).toBe("fan-out-round");
  expect(meta.description.length).toBeGreaterThan(0);
  expect(meta.phases.map((phase) => phase.title)).toEqual(["Implement", "Acceptance check", "Verify"]);
});

test("every agent reports in a declared phase and returns structured output", async () => {
  const { calls } = await run(
    round([leaf({ risky: true, claims: ["A tenant reads only its own lists"] })]),
    replies({ Implement: report(), "Acceptance check": checked("met"), Verify: { head: "abc1234", attacked: [], findings: [] } }),
  );
  expect(calls.map(phaseOf)).toEqual(["Implement", "Acceptance check", "Verify"]);
  const objects = (schema: unknown): Json[] => {
    if (typeof schema !== "object" || schema === null) return [];
    const node = schema as Json;
    return [...(node.type === "object" ? [node] : []), ...Object.values(node).flatMap(objects)];
  };
  for (const call of calls) {
    const schema = call.opts.schema as Json;
    expect(schema.type).toBe("object");
    for (const node of objects(schema)) {
      const properties = Object.keys(node.properties as Json);
      expect(properties.length).toBeGreaterThan(0);
      // Every field is required, so the host sends back a report that leaves one out.
      expect(node.required).toEqual(properties);
    }
  }
});

test("a leaf agent works in its own worktree from its start commit, on the model and effort chosen for it", async () => {
  const { calls } = await run(round([leaf({ model: "large", effort: "high" }), leaf({ issue: 42 })]), replies({ Implement: null }));
  const [first, second] = calls;
  expect(first?.opts).toMatchObject({ isolation: "worktree", model: "large", effort: "high", label: "leaf #41" });
  expect(first?.prompt).toContain("owner/repo#41");
  expect(first?.prompt).toContain("/run/brief.md");
  expect(first?.prompt).toContain("base000");
  expect(first?.prompt).toContain("stop before the first push");
  // The host refuses a message to it, so the coordinator answers in a file.
  expect(first?.prompt).toContain("/run/mailbox-41.md");
  // Its conversation ends with its stage, so what it learned has to be on disk.
  expect(first?.prompt).toContain("handoff notes");
  expect(((first?.opts.schema as Json).required as string[]).includes("handoff")).toBe(true);
  // Nothing is named for a leaf the coordinator set nothing for: the host's default applies.
  expect(second?.opts).not.toHaveProperty("model");
  expect(second?.opts).not.toHaveProperty("effort");
});

test("a leaf with a workspace of its own works there, with its own brief and agent type", async () => {
  const { calls } = await run(
    round([leaf({ workspace: "/work/leaf-41", branch: "leaf/41", brief: "/run/brief-41.md", agentType: "implementer", effort: "high" })]),
    replies({ Implement: null }),
  );
  const [first] = calls;
  expect(first?.opts).toMatchObject({ agentType: "implementer", effort: "high" });
  // The agent type sets its own model, and the host makes no worktree beside the coordinator's.
  expect(first?.opts).not.toHaveProperty("model");
  expect(first?.opts).not.toHaveProperty("isolation");
  expect(first?.prompt).toContain("/work/leaf-41");
  expect(first?.prompt).toContain("leaf/41");
  expect(first?.prompt).toContain("base000");
  expect(first?.prompt).toContain("/run/brief-41.md");
  expect(first?.prompt).not.toContain("/run/brief.md");
  expect(first?.prompt).toContain("Stop before the first push");
});

test("agent types for the check and the verifier keep their own effort, and a read-only verifier checks nothing out", async () => {
  const { calls } = await run(
    round([leaf({ risky: true, claims: ["x"] })], { check: { agentType: "checker" }, verifier: { agentType: "security-reviewer", readOnly: true } }),
    replies({ Implement: report(), "Acceptance check": checked("met"), Verify: { head: "abc1234", attacked: ["x"], findings: [] } }),
  );
  const [, check, verify] = calls;
  expect(check?.opts).toMatchObject({ agentType: "checker" });
  expect(check?.opts).not.toHaveProperty("effort");
  expect(check?.opts).not.toHaveProperty("model");
  expect(verify?.opts).toMatchObject({ agentType: "security-reviewer" });
  expect(verify?.opts).not.toHaveProperty("isolation");
  expect(verify?.prompt).toContain("git diff base000...abc1234");
  expect(verify?.prompt).not.toContain("git checkout");
});

test("the acceptance check reads at low effort on the smaller model and sees only the claimed evidence", async () => {
  const { calls, result } = await run(
    round([leaf()]),
    replies({ Implement: report({ notDone: "REASONING-THAT-MUST-NOT-LEAK" }), "Acceptance check": checked("met") }),
  );
  const check = calls[1];
  expect(check?.opts).toMatchObject({ phase: "Acceptance check", model: "small", effort: "low" });
  expect(check?.opts).not.toHaveProperty("isolation");
  expect(check?.prompt).toContain("git diff base000...abc1234");
  expect(check?.prompt).toContain("bun test sort");
  expect(check?.prompt).not.toContain("REASONING-THAT-MUST-NOT-LEAK");
  expect(result[0]).toMatchObject({ issue: 41, check: checked("met"), verification: null });
});

test("a leaf that did not report every criterion met gets no check and says so", async () => {
  for (const unfinished of [report({ status: "question" }), report({ criteria: [{ criterion: "c", met: false, evidence: "" }] })]) {
    const { calls, result, logs } = await run(round([leaf({ risky: true, claims: ["x"] })]), replies({ Implement: unfinished }));
    expect(calls.map(phaseOf)).toEqual(["Implement"]);
    expect(result[0]).toMatchObject({ issue: 41, report: unfinished, check: null, verification: null });
    expect(logs.some((line) => line.includes("#41") && line.includes("not checked"))).toBe(true);
  }
});

test("a mistake in the input stops the round before the first agent starts", async () => {
  for (const [broken, reason] of [
    [leaf({ mailbox: undefined }), "no mailbox"],
    [leaf({ risky: true, claims: [] }), "no claims"],
  ] as const) {
    let started = 0;
    const attempt = run(round([leaf({ issue: 40 }), broken]), () => {
      started += 1;
      return null;
    });
    expect(attempt).rejects.toThrow(reason);
    await attempt.catch(() => {});
    expect(started).toBe(0);
  }
});

test("a check that found weak evidence doesn't read as a clean pass", async () => {
  const { logs } = await run(round([leaf()]), replies({ Implement: report(), "Acceptance check": { ...checked("met"), weakEvidence: ["asserts nothing"] } }));
  expect(logs.some((line) => line.includes("#41") && line.includes("1 remarks to judge"))).toBe(true);
});

test("a criterion that only the pull request's CI can prove doesn't keep the others from being checked", async () => {
  const pending = report({ criteria: [{ criterion: "c", met: false, onlyPrCi: true, evidence: "none" }] });
  const { calls } = await run(round([leaf()]), replies({ Implement: pending, "Acceptance check": checked("unclear") }));
  expect(calls.map(phaseOf)).toEqual(["Implement", "Acceptance check"]);
});

test("only a risky leaf is attacked, in its own checkout of the head", async () => {
  const byPhase = { Implement: report(), "Acceptance check": checked("met"), Verify: { head: "abc1234", attacked: ["x"], findings: [] } };
  const plain = await run(round([leaf()]), replies(byPhase));
  expect(plain.calls.map(phaseOf)).toEqual(["Implement", "Acceptance check"]);

  const risky = await run(round([leaf({ risky: true, claims: ["A tenant reads only its own lists"] })], { verifier: { model: "large", effort: "high" } }), replies(byPhase));
  const verify = risky.calls[2];
  expect(verify?.opts).toMatchObject({ phase: "Verify", isolation: "worktree", model: "large", effort: "high" });
  expect(verify?.prompt).toContain("git checkout --detach abc1234");
  expect(verify?.prompt).toContain("A tenant reads only its own lists");
  expect(risky.result[0]).toMatchObject({ verification: byPhase.Verify });
});

test("a risky leaf with a criterion not met is not attacked until the fix, and says so", async () => {
  const { calls, logs, result } = await run(
    round([leaf({ risky: true, claims: ["x"] })]),
    replies({ Implement: report(), "Acceptance check": checked("not met") }),
  );
  expect(calls.map(phaseOf)).toEqual(["Implement", "Acceptance check"]);
  expect(result[0]).toMatchObject({ check: checked("not met"), verification: null });
  expect(logs.some((line) => line.includes("#41") && line.includes("not attacked"))).toBe(true);
});

test("a failed later stage keeps the leaf's report", async () => {
  const { result, logs } = await run(round([leaf()]), replies({ Implement: report(), "Acceptance check": new Error("usage limit") }));
  expect(result[0]).toMatchObject({ issue: 41, report: report(), check: null });
  expect(logs.some((line) => line.includes("#41: acceptance check failed") && line.includes("usage limit"))).toBe(true);
});

test("a check or a verification that returns nothing is logged as still to run", async () => {
  const noCheck = await run(round([leaf({ risky: true, claims: ["x"] })]), replies({ Implement: report(), "Acceptance check": null }));
  expect(noCheck.result[0]).toMatchObject({ report: report(), check: null, verification: null });
  expect(noCheck.logs).toContain("#41: acceptance check returned nothing, so it still has to run");
  expect(noCheck.logs.some((line) => line.includes("not attacked yet"))).toBe(true);

  const noVerification = await run(
    round([leaf({ risky: true, claims: ["x"] })]),
    replies({ Implement: report(), "Acceptance check": checked("met"), Verify: null }),
  );
  expect(noVerification.result[0]).toMatchObject({ check: checked("met"), verification: null });
  expect(noVerification.logs).toContain("#41: verification returned nothing, so it still has to run");

  const failed = await run(
    round([leaf({ risky: true, claims: ["x"] })]),
    replies({ Implement: report(), "Acceptance check": checked("met"), Verify: new Error("stalled") }),
  );
  expect(failed.result[0]).toMatchObject({ check: checked("met"), verification: null });
  expect(failed.logs.some((line) => line.includes("#41: verification failed") && line.includes("stalled"))).toBe(true);
});

test("every leaf is reported in input order, also one whose agent returned nothing", async () => {
  const { result, logs } = await run(round([leaf(), leaf({ issue: 42 })]), (call) =>
    call.prompt.includes("#42,") ? null : phaseOf(call) === "Implement" ? report() : checked("met"),
  );
  expect(result.map((entry) => entry.issue)).toEqual([41, 42]);
  expect(result[1]).toEqual({ issue: 42, report: null, check: null, verification: null });
  expect(logs).toContain("#42: no report");
});
