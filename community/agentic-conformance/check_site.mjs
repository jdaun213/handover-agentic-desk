#!/usr/bin/env node
// agentic-conformance — check a deployed site against the parts of the open agentic web spec
// that can be checked from outside: the published network file, its shape, the runtime, the
// manifest, and the CORS header another site needs to read any of them.
//
// It is a community tool first and a demo second: any entrant in the Cognizant Open Agentic
// Web Challenge can point it at their own deployed URL and see which parts of a conforming
// agentic site are actually live, instead of trusting a local build.
//
//   node check_site.mjs https://example.github.io/my-agentic-site
//   node check_site.mjs https://example.github.io/my-agentic-site --network https://.../my.network.json --json
//
// Exit code 0 when every required check passes, 1 when one fails, 2 on a usage error.
// No dependencies. Node 18+ for fetch.

// No /g flag: a global regex keeps lastIndex between calls and would miss the next page.
import { pathToFileURL } from "node:url";

const DEFAULT_NETWORK_HINT = /[A-Za-z0-9._-]+\.network\.json/;

/**
 * Every check this tool knows about, with the requirement it stands for.
 *
 * :return: The list of checks.
 */
export function specMap() {
  return [
    { id: "site_reachable", requirement: "The Project must be publicly accessible.", required: true },
    { id: "https", requirement: "Served over HTTPS so another origin can call it.", required: false },
    { id: "network_url_found", requirement: "The page names a public conforming .json network file.", required: true },
    { id: "network_fetchable", requirement: "The network file is publicly readable.", required: true },
    { id: "network_json", requirement: "The network file is JSON.", required: true },
    { id: "network_shape", requirement: "It describes an agent network: named agents with functions.", required: true },
    { id: "network_cors", requirement: "Another origin can read the network file (CORS).", required: true },
    { id: "runtime_present", requirement: "A runtime that runs the network in the browser is present.", required: true },
    { id: "manifest_present", requirement: "An agent manifest exists next to the runtime.", required: false },
    { id: "interface_present", requirement: "The page has an interface a person or agent can use.", required: true },
  ];
}

/**
 * Ask for one URL and return a small result the checks can read, never throwing.
 *
 * :param url: Absolute URL.
 * :param fetchImpl: fetch-compatible function.
 * :return: { ok, status, contentType, cors, body }.
 */
async function get(url, fetchImpl) {
  try {
    const response = await fetchImpl(url, { redirect: "follow", headers: { accept: "*/*" } });
    const text = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      contentType: String(response.headers?.get?.("content-type") || ""),
      cors: String(response.headers?.get?.("access-control-allow-origin") || ""),
      body: text,
    };
  } catch (error) {
    return { ok: false, status: 0, contentType: "", cors: "", body: "", error: String(error?.message || error) };
  }
}

/**
 * Pick the network file a page publishes: an explicit <link>, a data attribute, or the first
 * *.network.json string in the page.
 *
 * :param html: The page's HTML.
 * :param base: The page's URL, for resolving relative paths.
 * :return: An absolute URL, or null.
 */
export function discoverNetworkUrl(html, base) {
  const text = String(html || "");
  const link = /<link[^>]+href=["']([^"']+\.network\.json)["']/i.exec(text);
  const attr = /data-[a-z-]*network=["']([^"']+\.network\.json)["']/i.exec(text);
  const bare = DEFAULT_NETWORK_HINT.exec(text);
  const found = link?.[1] || attr?.[1] || bare?.[0] || null;
  if (!found) return null;
  try {
    return new URL(found, base).href;
  } catch {
    return null;
  }
}

/**
 * Check one field of a network description without throwing on a shape this tool did not expect.
 *
 * :param network: Parsed network JSON.
 * :return: { ok, detail }.
 */
export function validateNetworkShape(network) {
  if (!network || typeof network !== "object" || Array.isArray(network)) {
    return { ok: false, detail: "not a JSON object" };
  }
  const agents = Array.isArray(network.agents)
    ? network.agents
    : Array.isArray(network.tools)
      ? network.tools
      : Array.isArray(network.networks)
        ? network.networks
        : null;
  if (!agents || agents.length === 0) {
    return { ok: false, detail: "no agent list (agents, tools or networks)" };
  }
  const named = agents.filter((agent) => agent && typeof agent.name === "string" && agent.name.trim());
  if (named.length === 0) {
    return { ok: false, detail: "agents have no name" };
  }
  const described = named.filter((agent) => typeof agent.description === "string" || agent.function);
  return {
    ok: described.length > 0,
    detail: `${named.length} named agent(s), ${described.length} with a description or function`,
  };
}

/**
 * Run every check against one site.
 *
 * :param options: { origin, fetchImpl, networkUrl }.
 * :return: { origin, checks, summary }.
 */
export async function checkSite({ origin, fetchImpl = globalThis.fetch, networkUrl = null }) {
  const base = String(origin || "").replace(/\/+$/, "") + "/";
  const checks = [];
  const add = (id, status, detail) => checks.push({ id, status, detail });

  const page = await get(base, fetchImpl);
  add("site_reachable", page.ok ? "pass" : "fail", page.error || `HTTP ${page.status} ${page.contentType}`);
  if (page.ok) {
    add("https", base.startsWith("https://") ? "pass" : "warn", base.startsWith("https://") ? base : `${base} is not HTTPS`);
  }

  const declared = networkUrl || discoverNetworkUrl(page.body, base);
  add("network_url_found", declared ? "pass" : "fail", declared || "no *.network.json named by the page");

  const network = declared ? await get(declared, fetchImpl) : { ok: false, status: 0, body: "" };
  add("network_fetchable", network.ok ? "pass" : "fail", network.error || `HTTP ${network.status}`);
  if (network.ok) {
    add("network_cors", network.cors ? "pass" : "fail", network.cors || "no access-control-allow-origin header");
    let parsed = null;
    try {
      parsed = JSON.parse(network.body);
      add("network_json", "pass", `${network.contentType || "no content-type"}, ${network.body.length} bytes`);
    } catch {
      add("network_json", "fail", "not JSON");
    }
    if (parsed) {
      const shape = validateNetworkShape(parsed);
      add("network_shape", shape.ok ? "pass" : "fail", shape.detail);
    }
  }

  // A static host rarely serves a directory listing, so ask for the files a runtime is made of
  // rather than for "runtime/" itself.
  const runtimeCandidates = ["runtime/index.js", "runtime/kernel.js", "runtime/runner.js", "runtime/engine.js"]
    .map((path) => new URL(path, declared || base).href);
  let runtimeHit = null;
  let runtimeTried = [];
  for (const candidate of runtimeCandidates) {
    const attempt = await get(candidate, fetchImpl);
    runtimeTried.push(`${candidate} (${attempt.error || attempt.status})`);
    if (attempt.ok) {
      runtimeHit = { url: candidate, bytes: attempt.body.length };
      break;
    }
  }
  add("runtime_present", runtimeHit ? "pass" : "fail",
    runtimeHit ? `${runtimeHit.bytes} bytes at ${runtimeHit.url}` : `none of ${runtimeTried.join(", ")}`);

  const manifestUrl = new URL("agent-manifest.json", base).href;
  const manifest = await get(manifestUrl, fetchImpl);
  add("manifest_present", manifest.ok ? "pass" : "warn", manifest.error || `HTTP ${manifest.status} at ${manifestUrl}`);

  const hasInterface =
    /<form[\s>]/i.test(page.body) || /data-ns-slot=["']chat["']/i.test(page.body) || /<textarea[\s>]/i.test(page.body);
  add("interface_present", hasInterface ? "pass" : "warn",
    hasInterface ? "a form, a chat slot or a textarea is in the page" : "no form, chat slot or textarea found");

  const required = new Set(specMap().filter((item) => item.required).map((item) => item.id));
  const failedRequired = checks.filter((check) => required.has(check.id) && check.status === "fail");
  const warnings = checks.filter((check) => check.status === "warn");
  return {
    origin: base,
    checks,
    summary: {
      pass: checks.filter((check) => check.status === "pass").length,
      warn: warnings.length,
      fail: checks.filter((check) => check.status === "fail").length,
      ok: failedRequired.length === 0,
      failedRequired: failedRequired.map((check) => check.id),
    },
  };
}

/**
 * Print a report for a terminal.
 *
 * :param report: The object checkSite returned.
 * :param asJson: Print the report as JSON instead of lines.
 */
export function printReport(report, asJson = false) {
  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  console.log(`agentic-conformance · ${report.origin}`);
  for (const check of report.checks) {
    const mark = check.status === "pass" ? "PASS" : check.status === "warn" ? "WARN" : "FAIL";
    console.log(`  ${mark}  ${check.id.padEnd(18)} ${check.detail}`);
  }
  const { pass, warn, fail, ok } = report.summary;
  console.log(`\n${pass} pass · ${warn} warn · ${fail} fail — ${ok ? "conforming" : "not conforming"}`);
}

// Run as a command: node check_site.mjs <origin> [--network URL] [--json]
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const origin = args.find((arg) => !arg.startsWith("--"));
  const json = args.includes("--json");
  const networkIndex = args.indexOf("--network");
  const networkUrl = networkIndex >= 0 ? args[networkIndex + 1] : null;
  if (!origin) {
    console.error("usage: node check_site.mjs <origin> [--network URL] [--json]");
    process.exit(2);
  }
  const report = await checkSite({ origin, networkUrl });
  printReport(report, json);
  process.exit(report.summary.ok ? 0 : 1);
}
