// Checks consent-kit: the allowlist is the only way into a request, the audit refuses what
// it should, and the sentence a consent card prints names exactly what leaves the page.
import assert from "node:assert/strict";
import test from "node:test";
import {
  SENSITIVE_HINTS,
  auditRequest,
  createRequest,
  describeRequest,
  pickAllowlisted,
  previewJSON,
  sentAndDropped,
} from "../community/consent-kit/consent-kit.js";

const LEASE_LIKE = {
  moveOutDate: "2027-02-28",
  premises: "204-1402, Hanbit Villa",
  question: "When can we inspect?",
  deposit: 120000000,
  landlord: "Hanbit Housing Office",
  account: "110-123-456789",
  email: "tenant@example.com",
};

test("only the allow-listed fields are copied into the payload", () => {
  const { payload, omitted } = pickAllowlisted(LEASE_LIKE, ["moveOutDate", "premises", "question"]);
  assert.deepEqual(Object.keys(payload).sort(), ["moveOutDate", "premises", "question"]);
  assert.ok(omitted.includes("deposit"));
  assert.ok(omitted.includes("account"));
});

test("empty values are dropped rather than sent as blanks", () => {
  const { payload } = pickAllowlisted({ moveOutDate: "2027-02-28", premises: "" }, ["moveOutDate", "premises"]);
  assert.deepEqual(payload, { moveOutDate: "2027-02-28" });
});

test("a clean request passes the audit and records its own allowlist", () => {
  const { ok, request, audit } = createRequest({
    host: "Hanbit Housing Office",
    action: "inspection_and_return_plan",
    purpose: "Book the inspection.",
    source: LEASE_LIKE,
    allowlist: ["moveOutDate", "premises", "question"],
  });
  assert.equal(ok, true);
  assert.equal(audit.violations.length, 0);
  assert.deepEqual(request.allowlist, ["moveOutDate", "premises", "question"]);
  assert.equal(request.payload.deposit, undefined);
});

test("a deposit in the payload is refused as personal or financial data", () => {
  const request = {
    host: "office.example",
    action: "ask",
    allowlist: ["moveOutDate", "deposit"],
    payload: { moveOutDate: "2027-02-28", deposit: 120000000 },
  };
  const audit = auditRequest(request);
  assert.equal(audit.ok, false);
  assert.ok(audit.violations.some((item) => item.rule === "sensitive_field" && item.detail === "deposit"));
});

test("a field smuggled in without the allowlist is refused", () => {
  const request = {
    host: "office.example",
    action: "ask",
    allowlist: ["moveOutDate"],
    payload: { moveOutDate: "2027-02-28", landlord: "Hanbit" },
  };
  const audit = auditRequest(request);
  assert.equal(audit.ok, false);
  assert.ok(audit.violations.some((item) => item.rule === "not_allowlisted" && item.detail === "landlord"));
});

test("a missing host or action is refused", () => {
  assert.equal(auditRequest({ action: "ask", allowlist: [], payload: {} }).ok, false);
  assert.equal(auditRequest({ host: "x", allowlist: [], payload: {} }).ok, false);
});

test("an exception may be declared, and it is visible on the request", () => {
  const { ok, request } = createRequest({
    host: "office.example",
    action: "ask",
    source: { siteName: "Handover" },
    allowlist: ["siteName"],
    sensitiveExceptions: ["siteName"],
  });
  assert.equal(ok, true);
  assert.deepEqual(request.exceptions, ["siteName"]);
});

test("the consent sentence names the host and every field, and promises nothing else", () => {
  const { request } = createRequest({
    host: "Hanbit Housing Office",
    action: "inspection_and_return_plan",
    source: LEASE_LIKE,
    allowlist: ["moveOutDate", "premises", "question"],
  });
  const sentence = describeRequest(request);
  assert.match(sentence, /Hanbit Housing Office/);
  assert.match(sentence, /moveOutDate, premises, question/);
  assert.match(sentence, /Nothing else leaves this page/);
  assert.doesNotMatch(sentence, /deposit/i);
});

test("the preview is the payload and nothing else", () => {
  const preview = previewJSON({ moveOutDate: "2027-02-28" });
  assert.equal(preview, '{\n  "moveOutDate": "2027-02-28"\n}');
});

test("sentAndDropped reports both sides of the allowlist", () => {
  const { sent, dropped } = sentAndDropped(LEASE_LIKE, ["moveOutDate", "premises"]);
  assert.deepEqual(sent.sort(), ["moveOutDate", "premises"]);
  assert.ok(dropped.includes("deposit"));
  assert.ok(dropped.includes("email"));
});

test("the sensitive list covers the fields this site holds", () => {
  for (const field of ["deposit", "account", "email", "name", "phone"]) {
    assert.ok(SENSITIVE_HINTS.includes(field), `${field} is not in the sensitive list`);
  }
});
