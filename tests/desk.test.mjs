// Checks the Handover desk: its dates, its refusals, its letters, its record, and its
// actions as the agents see them. Run with Node 22:
//   node --test "tests/*.test.mjs"
// These tests use the real runtime, the real page code and a scripted model. They call no
// LLM provider.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork } from "../runtime/kernel.js";
import { buildToolTable, dispatchToolCall, runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { StubDocument } from "./stub_document.mjs";
import { StubOption } from "./stub_option.mjs";
import { ScriptedModel } from "./scripted_model.mjs";

const NETWORK_NAME = "handover";
const BASE = "http://localhost:8080/";
const CALL_BUDGET = 16000;

// The page touches the DOM when it loads, so give it a stand-in first. It knows every id
// in index.html, so a mistyped id fails here instead of passing silently.
globalThis.document = StubDocument.fromHtml(await readFile(new URL("../index.html", import.meta.url), "utf8"), BASE);
globalThis.Option = StubOption;

const { App, DeskPage } = await import("../js/app.js");
const { registerActions } = await import("../site-actions.js");
const { checkLease, computeTimeline, letterText, verifyChain } = await import("../js/desk.js");

const TODAY = "2026-12-13";
const LEASE = {
  deposit: 120000000,
  currency: "KRW",
  start: "2025-03-01",
  end: "2027-02-28",
  noticeDays: 30,
  returnDays: 7,
  unit: "204-1402, Hanbit Villa",
  landlord: "Hanbit Housing Office",
};

App.today = TODAY;

/**
 * The network and manifest as published, plus the runtime objects the browser builds.
 */
class Site {
  static async load() {
    const config = JSON.parse(await readFile(new URL(`../${NETWORK_NAME}.network.json`, import.meta.url), "utf8"));
    const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
    return { config, manifest, network: new AgentNetwork(config, NETWORK_NAME) };
  }

  static scope() {
    return { base: BASE, network: NETWORK_NAME };
  }

  static async registry() {
    const registry = new ActionRegistry();
    await registerActions({ register: registry.register.bind(registry, Site.scope()) });
    return registry;
  }

  static context(loaded, registry, model, confirm) {
    return {
      network: loaded.network,
      manifest: loaded.manifest,
      actions: registry,
      baseOrigin: BASE,
      displayOrigin: new URL(BASE).host,
      trace: new TraceBus(),
      isTop: true,
      frontMan: loaded.network.findFrontMan(),
      history: [],
      llm: model,
      confirmWebsiteActions: confirm,
    };
  }

  static async tool(loaded, ctx, name, agent) {
    const spec = loaded.network.getAgentSpec(agent || loaded.network.findFrontMan());
    const table = await buildToolTable(ctx, spec, [], null);
    return table.toolByName.get(`website_${name}`);
  }

  static ref(registry, name) {
    for (const entry of registry.catalog(Site.scope())) {
      if (entry.name === name) {
        return entry.ref;
      }
    }
    throw new Error(`Action ${name} is not registered.`);
  }

  static async approve() {
    return true;
  }
}

/** Reset the page to a saved lease before a test that needs one. */
function saveLease(page = App.page) {
  const result = page.setLease(LEASE);
  assert.equal(result.ok, true, result.reason);
  return result;
}

test("the timeline counts every date from the lease and the notice period", () => {
  const timeline = computeTimeline(LEASE, TODAY);
  assert.equal(timeline.ok, true);
  assert.equal(timeline.noticeDeadline, "2027-01-29", "30 days before the end");
  assert.equal(timeline.inspectionOpens, "2027-02-21", "the last seven days");
  assert.equal(timeline.inspectionCloses, "2027-02-27");
  assert.equal(timeline.returnDue, "2027-03-07", "seven days after handover");
  assert.equal(timeline.daysToEnd, 77);
  const handover = timeline.rows.find((row) => row.key === "handover");
  assert.equal(handover.date, "2027-02-28");
  assert.match(handover.dateLong, /Sun, 28 Feb 2027/);
});

test("a lease with impossible dates is refused, with the field to fix", () => {
  const cases = [
    [{ ...LEASE, end: "2025-02-01" }, "end"],
    [{ ...LEASE, deposit: 0 }, "deposit"],
    [{ ...LEASE, start: "2025-02-30" }, "start"],
    [{ ...LEASE, noticeDays: 181 }, "noticeDays"],
    [{ ...LEASE, returnDays: -1 }, "returnDays"],
    [{ ...LEASE, currency: "XYZ" }, "currency"],
  ];
  for (const [lease, field] of cases) {
    const check = checkLease(lease);
    assert.equal(check.ok, false, `${field} should be refused`);
    assert.equal(check.field, field);
    assert.ok(check.reason.length > 10);
  }
});

test("both letters are written from the saved lease, and neither invents a rule", async () => {
  const page = new DeskPage();
  saveLease(page);
  const korean = page.draftLetter("ko", "notice");
  assert.equal(korean.ok, true, korean.reason);
  assert.match(korean.letter, /임대차 계약 종료 통지/);
  assert.match(korean.letter, /₩120,000,000/);
  assert.match(korean.letter, /2027-02-28/);
  assert.match(korean.letter, /법률 자문이 아닙니다/);
  const english = page.draftLetter("en", "followup");
  assert.match(english.letter, /FOLLOW-UP: REQUEST FOR THE RETURN OF THE DEPOSIT/);
  assert.match(english.letter, /not legal advice/);
  assert.match(english.letter, /Hanbit Housing Office/);
});

test("a letter needs a lease, and a bad language is refused", () => {
  const page = new DeskPage();
  const noLease = page.draftLetter("ko", "notice");
  assert.equal(noLease.ok, false);
  assert.equal(noLease.field, "lease");
  saveLease(page);
  const badLang = page.draftLetter("fr", "notice");
  assert.equal(badLang.ok, false);
  assert.equal(badLang.field, "lang");
});

test("the record is a hash chain, and a changed entry breaks it", async () => {
  const page = new DeskPage();
  await page.recordEvidence("note", "First note", { text: "one" });
  await page.recordEvidence("note", "Second note", { text: "two" });
  await new Promise((resolve) => setTimeout(resolve, 50));
  const intact = await page.verify();
  assert.equal(intact.ok, true, `entry ${intact.brokenAt} broke the chain`);
  assert.equal(intact.count, 2);
  // Change one entry, as an editor of the exported file would.
  page.state.evidence[1].label = "Second note, edited";
  const broken = await verifyChain(page.state.evidence);
  assert.equal(broken.ok, false);
  assert.equal(broken.brokenAt, 2);
});

test("ticking a step is refused for an unknown id and shows on the page for a real one", () => {
  const page = new DeskPage();
  const bad = page.setChecklistItem("no-such-step", true);
  assert.equal(bad.ok, false);
  const good = page.setChecklistItem("notice", true);
  assert.equal(good.ok, true);
  assert.equal(good.doneCount, 1);
  assert.equal(page.state.checklist.notice.done, true);
  const state = page.getState();
  assert.equal(state.checklist.find((item) => item.id === "notice").done, true);
  assert.equal(state.checklistDone, 1);
});

test("every action in the manifest is registered, local-only and described", async () => {
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const registry = await Site.registry();
  const catalog = registry.catalog(Site.scope());
  const byName = new Map(catalog.map((entry) => [entry.name, entry]));
  for (const name of manifest.actions.agentTools) {
    const entry = byName.get(name);
    assert.ok(entry, `${name} is in the manifest but not registered`);
    assert.equal(entry.availability || "local-only", "local-only", `${name} is not local-only`);
    assert.ok(entry.description && entry.description.length > 80, `${name} needs a description the model can choose from`);
    assert.ok(["read", "write", "irreversible"].includes(entry.effect), `${name} has no effect`);
  }
});

test("the front agent can read the page, and every tool call fits the budget", async () => {
  const page = App.page;
  page.clearAll();
  saveLease(page);
  const loaded = await Site.load();
  const registry = await Site.registry();
  const model = new ScriptedModel([{ tool: "website_get_desk_state", arguments: {} }, { text: "Here is your plan." }]);
  const ctx = Site.context(loaded, registry, model, Site.approve);
  const result = await runAgent(ctx, ctx.frontMan, "What are my dates?", null, []);
  assert.ok(model.toolNames(0).includes("website_get_desk_state"));
  const receipt = model.toolResults(1)[0];
  assert.equal(receipt.status, "succeeded");
  assert.equal(receipt.result.lease.end, LEASE.end);
  assert.equal(receipt.result.timeline.noticeDeadline, "2027-01-29");
  assert.match(result.text, /plan/);
  const sent = model.calls[0];
  const size = sent.messages[0].content.length + JSON.stringify(sent.tools).length;
  assert.ok(size <= CALL_BUDGET, `Each model call sends ${size} characters, more than ${CALL_BUDGET}.`);
});

test("the write tool refuses a bad lease without changing the page", async () => {
  const page = App.page;
  page.clearAll();
  saveLease(page);
  const loaded = await Site.load();
  const registry = await Site.registry();
  const ctx = Site.context(loaded, registry, new ScriptedModel([]), Site.approve);
  const entry = await Site.tool(loaded, ctx, "set_lease");
  const before = JSON.stringify(page.getState().lease);
  const receipt = await dispatchToolCall(ctx, entry, { ...LEASE, end: "2024-01-01" }, null, []);
  assert.equal(receipt.status, "succeeded");
  assert.equal(receipt.result.ok, false);
  assert.equal(receipt.result.field, "end");
  assert.equal(JSON.stringify(page.getState().lease), before);
});

test("a what-if timeline leaves the saved lease alone", async () => {
  const page = App.page;
  page.clearAll();
  saveLease(page);
  const loaded = await Site.load();
  const registry = await Site.registry();
  const ctx = Site.context(loaded, registry, new ScriptedModel([]), Site.approve);
  const entry = await Site.tool(loaded, ctx, "compute_timeline", "handover_planner");
  const receipt = await dispatchToolCall(ctx, entry, { end: "2027-04-30", noticeDays: 60 }, null, []);
  assert.equal(receipt.status, "succeeded");
  assert.equal(receipt.result.ok, true, receipt.result.reason);
  assert.equal(receipt.result.depositReturnDate, "2027-05-07");
  assert.equal(page.state.lease.end, "2027-02-28", "the saved lease changed");
  assert.equal(page.state.lease.noticeDays, 30);
});

test("the record tool needs a kind and a label", async () => {
  const loaded = await Site.load();
  const registry = await Site.registry();
  const ctx = Site.context(loaded, registry, new ScriptedModel([]), Site.approve);
  const entry = await Site.tool(loaded, ctx, "record_evidence");
  const receipt = await dispatchToolCall(ctx, entry, { kind: "landlord_reply", label: "" }, null, []).catch((error) => ({ status: "refused", error }));
  // A blank label fails the schema before the site's own check runs, which is what the
  // model sees as "Invalid arguments".
  assert.ok(receipt.status === "refused" || receipt.result?.ok === false, JSON.stringify(receipt));
});

test("the timeline summary names the statutory date when the contract's deadline lands later", () => {
  const page = new DeskPage();
  // A 30-day contract clause on a lease ending 2027-02-28 falls on 2027-01-29, after the
  // statutory window closes on 2026-12-28, so the summary has to say which date binds.
  saveLease(page);
  const short = document.getElementById("timeline-summary").textContent;
  assert.match(short, /Notice is due by 2027-01-29/);
  assert.match(short, /The statute binds earlier: your notice is due by Mon, 28 Dec 2026/);

  // A 90-day clause falls before the window closes, so no correction belongs in the summary.
  page.setLease({ ...LEASE, noticeDays: 90 });
  const long = document.getElementById("timeline-summary").textContent;
  assert.match(long, /Notice is due by 2026-11-30/);
  assert.doesNotMatch(long, /The statute binds earlier/);
  page.setLease(LEASE);
});
