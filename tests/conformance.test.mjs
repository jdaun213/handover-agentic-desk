// Checks the conformance tool: what it accepts, what it refuses, and the discovery rules it
// uses. The network is a fake fetch, so the test runs offline and states every response.
import assert from "node:assert/strict";
import test from "node:test";
import { checkSite, discoverNetworkUrl, specMap, validateNetworkShape } from "../community/agentic-conformance/check_site.mjs";

/**
 * A fetch stand-in that answers from a fixed map of URL → { status, body, headers }.
 *
 * @param {Record<string, {status?: number, body?: string, headers?: Record<string,string>}>} routes
 */
function fakeFetch(routes) {
  return async (url) => {
    const route = routes[url];
    if (!route) {
      throw new Error(`offline: ${url}`);
    }
    const status = route.status ?? 200;
    const headers = new Map(Object.entries(route.headers || {}));
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: { get: (name) => headers.get(name.toLowerCase()) ?? null },
      text: async () => route.body ?? "",
    };
  };
}

const ORIGIN = "https://example.github.io/handover/";
const NETWORK = `${ORIGIN}handover.network.json`;

const GOOD_PAGE = `<!doctype html><html><head>
  <link rel="alternate" type="application/json" href="handover.network.json">
</head><body><form id="lease"></form><div data-ns-slot="chat"></div></body></html>`;

const GOOD_NETWORK = JSON.stringify({
  agents: [
    { name: "desk_assistant", description: "Answers move-out questions." },
    { name: "handover_planner", description: "Works out dates." },
  ],
});

function goodRoutes() {
  return {
    [ORIGIN]: { body: GOOD_PAGE, headers: { "content-type": "text/html" } },
    [NETWORK]: { body: GOOD_NETWORK, headers: { "content-type": "application/json", "access-control-allow-origin": "*" } },
    [`${ORIGIN}runtime/index.js`]: { body: "export const kernel = {};", headers: { "content-type": "text/javascript" } },
    [`${ORIGIN}agent-manifest.json`]: { body: '{"allowed_peers":["https://example.github.io"]}', headers: { "content-type": "application/json" } },
  };
}

test("a conforming site passes every required check", async () => {
  const report = await checkSite({ origin: ORIGIN, fetchImpl: fakeFetch(goodRoutes()) });
  assert.equal(report.summary.ok, true, JSON.stringify(report.summary));
  const byId = Object.fromEntries(report.checks.map((check) => [check.id, check.status]));
  assert.equal(byId.site_reachable, "pass");
  assert.equal(byId.network_url_found, "pass");
  assert.equal(byId.network_cors, "pass");
  assert.equal(byId.network_shape, "pass");
  assert.equal(byId.runtime_present, "pass");
  assert.equal(byId.interface_present, "pass");
});

test("a site that names no network file is refused", async () => {
  const routes = goodRoutes();
  routes[ORIGIN] = { body: "<!doctype html><html><body><form></form></body></html>" };
  const report = await checkSite({ origin: ORIGIN, fetchImpl: fakeFetch(routes) });
  assert.equal(report.summary.ok, false);
  assert.ok(report.summary.failedRequired.includes("network_url_found"));
});

test("a network file served without CORS is refused, because no other site could read it", async () => {
  const routes = goodRoutes();
  routes[NETWORK] = { body: GOOD_NETWORK, headers: { "content-type": "application/json" } };
  const report = await checkSite({ origin: ORIGIN, fetchImpl: fakeFetch(routes) });
  assert.equal(report.summary.ok, false);
  assert.ok(report.summary.failedRequired.includes("network_cors"));
  const cors = report.checks.find((check) => check.id === "network_cors");
  assert.match(cors.detail, /access-control-allow-origin/);
});

test("a network file that is not JSON is refused", async () => {
  const routes = goodRoutes();
  routes[NETWORK] = { body: "not json", headers: { "access-control-allow-origin": "*" } };
  const report = await checkSite({ origin: ORIGIN, fetchImpl: fakeFetch(routes) });
  assert.equal(report.summary.ok, false);
  assert.equal(report.checks.find((check) => check.id === "network_json").status, "fail");
});

test("an unreachable network is reported as a failure, not a crash", async () => {
  const routes = goodRoutes();
  delete routes[NETWORK];
  const report = await checkSite({ origin: ORIGIN, fetchImpl: fakeFetch(routes) });
  assert.equal(report.summary.ok, false);
  assert.equal(report.checks.find((check) => check.id === "network_fetchable").status, "fail");
});

test("a missing runtime fails; a missing manifest only warns", async () => {
  const routes = goodRoutes();
  delete routes[`${ORIGIN}runtime/index.js`];
  routes[`${ORIGIN}agent-manifest.json`] = { status: 404, body: "" };
  const report = await checkSite({ origin: ORIGIN, fetchImpl: fakeFetch(routes) });
  assert.equal(report.checks.find((check) => check.id === "runtime_present").status, "fail");
  assert.equal(report.checks.find((check) => check.id === "manifest_present").status, "warn");
  assert.equal(report.summary.ok, false);
});

test("an http origin is a warning, not a failure, but is still reported", async () => {
  const httpOrigin = "http://example.github.io/handover/";
  const routes = Object.fromEntries(
    Object.entries(goodRoutes()).map(([key, value]) => [key.replace(ORIGIN, httpOrigin), value])
  );
  const report = await checkSite({ origin: httpOrigin, fetchImpl: fakeFetch(routes) });
  assert.equal(report.checks.find((check) => check.id === "https").status, "warn");
  assert.equal(report.summary.ok, true);
});

test("discovery reads a link, a data attribute, or a bare file name", () => {
  assert.equal(
    discoverNetworkUrl('<link rel="alternate" href="a.network.json">', ORIGIN),
    `${ORIGIN}a.network.json`
  );
  assert.equal(discoverNetworkUrl('<div data-network="b.network.json"></div>', ORIGIN), `${ORIGIN}b.network.json`);
  assert.equal(discoverNetworkUrl("fetch('./c.network.json')", ORIGIN), `${ORIGIN}c.network.json`);
  assert.equal(discoverNetworkUrl("<html>nothing here</html>", ORIGIN), null);
});

test("shape validation accepts agents, tools or networks, and refuses lists without names", () => {
  assert.equal(validateNetworkShape({ agents: [{ name: "a", description: "b" }] }).ok, true);
  assert.equal(validateNetworkShape({ tools: [{ name: "a", function: {} }] }).ok, true);
  assert.equal(validateNetworkShape({ networks: [{ name: "a", description: "b" }] }).ok, true);
  assert.equal(validateNetworkShape({ agents: [] }).ok, false);
  assert.equal(validateNetworkShape({ agents: [{ description: "no name" }] }).ok, false);
  assert.equal(validateNetworkShape(null).ok, false);
  assert.equal(validateNetworkShape([]).ok, false);
});

test("the spec map states which checks are required", () => {
  const map = specMap();
  assert.ok(map.length >= 8);
  const required = i => map.filter((item) => item.required).map((item) => item.id);
  for (const id of ["site_reachable", "network_url_found", "network_cors", "runtime_present", "network_shape"]) {
    assert.ok(required().includes(id), `${id} should be required`);
  }
  assert.ok(!required().includes("manifest_present"));
});
