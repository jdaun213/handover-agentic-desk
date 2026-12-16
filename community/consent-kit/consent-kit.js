// consent-kit — a small, framework-free module for cross-site agent calls that carry the
// least data that can do the job, in the open.
//
// Why it exists: a page that asks another site's agent for something has to decide, at the
// moment of the call, what leaves the page. Most implementations decide it by passing along
// whatever object is at hand. This kit makes the allowlist the only way in: the request is
// built from field names a developer wrote down, the caller can show the visitor the exact
// JSON before it goes, and an audit refuses a request that carries anything that looks like a
// deposit, an account, a name or a contact.
//
// It is plain ES: no dependencies, no DOM, no fetch. Use it in a page, in a test, or in a
// bridge worker.

/** Field-name fragments that should never leave a page on a cross-site read. */
export const SENSITIVE_HINTS = [
  "deposit",
  "account",
  "iban",
  "card",
  "resident",
  "rrn",
  "socialsecurity",
  "passport",
  "phone",
  "mobile",
  "email",
  "address",
  "birth",
  "name",
  "token",
  "password",
  "secret",
];

/**
 * Copy only the allow-listed fields out of a source object.
 *
 * :param source: The object that holds the page's data.
 * :param allowlist: Field names that may leave the page.
 * :return: { payload, omitted } — omitted lists the keys that were dropped.
 */
export function pickAllowlisted(source, allowlist) {
  const payload = {};
  const omitted = [];
  const allowed = new Set(allowlist || []);
  for (const [key, value] of Object.entries(source || {})) {
    if (allowed.has(key) && value !== undefined && value !== null && value !== "") {
      payload[key] = value;
    } else if (!allowed.has(key)) {
      omitted.push(key);
    }
  }
  return { payload, omitted };
}

/**
 * Build the request object a partner call sends: host, action, purpose and the allow-listed
 * payload, with the allowlist kept on the request so the audit can be re-run later.
 *
 * :param options: { host, action, purpose, source, allowlist }.
 * :return: { ok, request, audit }.
 */
export function createRequest({ host, action, purpose, source, allowlist, sensitiveExceptions }) {
  const { payload, omitted } = pickAllowlisted(source, allowlist);
  const request = {
    host: String(host || ""),
    action: String(action || ""),
    purpose: String(purpose || ""),
    allowlist: [...(allowlist || [])].sort(),
    // A field whose name looks sensitive may still be intended ("siteName"); the exception
    // is recorded on the request so it is visible in the consent card and in the audit.
    exceptions: [...(sensitiveExceptions || [])].sort(),
    payload,
  };
  const audit = auditRequest(request);
  return { ok: audit.ok, request, audit, omitted };
}

/**
 * Check a request before it is sent.
 *
 * Refuses (ok: false) when the host or action is missing, when the payload carries a field
 * that is not on the allowlist, or when a field name looks like personal or financial data.
 * The last rule is deliberately blunt: a false refusal costs a developer five minutes, and a
 * leaked deposit costs the visitor the reason they came.
 *
 * :param request: A request built by createRequest, or an equivalent object.
 * :return: { ok, violations: [{ rule, detail }] }.
 */
export function auditRequest(request) {
  const violations = [];
  if (!request || typeof request !== "object") {
    return { ok: false, violations: [{ rule: "shape", detail: "not an object" }] };
  }
  if (!request.host) violations.push({ rule: "host", detail: "no host" });
  if (!request.action) violations.push({ rule: "action", detail: "no action" });
  const allowlist = new Set(request.allowlist || []);
  const exceptions = new Set(request.exceptions || []);
  for (const key of Object.keys(request.payload || {})) {
    if (!allowlist.has(key)) {
      violations.push({ rule: "not_allowlisted", detail: key });
    }
    const lowered = key.toLowerCase();
    if (!exceptions.has(key) && SENSITIVE_HINTS.some((hint) => lowered.includes(hint))) {
      violations.push({ rule: "sensitive_field", detail: key });
    }
  }
  return { ok: violations.length === 0, violations };
}

/**
 * One sentence a consent card can print: where the request goes and what it carries.
 *
 * :param request: A request built by createRequest.
 * :return: The sentence.
 */
export function describeRequest(request) {
  const fields = Object.keys(request.payload || {});
  const list = fields.length ? fields.join(", ") : "nothing";
  return `Send “${request.action}” to ${request.host}? It carries ${list}. Nothing else leaves this page.`;
}

/**
 * The payload as JSON, for a consent card's details section.
 *
 * :param payload: The request's payload.
 * :return: Pretty-printed JSON.
 */
export function previewJSON(payload) {
  return JSON.stringify(payload || {}, null, 2);
}

/**
 * A tiny, readable diff of what a page would send — used by the demo and by tests that
 * assert a field never appears.
 *
 * :param source: The page's data.
 * :param allowlist: Field names that may leave.
 * :return: { sent: string[], dropped: string[] }.
 */
export function sentAndDropped(source, allowlist) {
  const allowed = new Set(allowlist || []);
  const sent = [];
  const like = [];
  for (const key of Object.keys(source || {})) {
    (allowed.has(key) ? sent : like).push(key);
  }
  return { sent, dropped: like };
}
