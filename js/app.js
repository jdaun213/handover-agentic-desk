// The Handover desk page. It owns the page state, renders it, and gives one method per
// operation. The page's own buttons call those methods, and so does site-actions.js, so
// the assistant and the visitor share one set of rules.
import {
  CHECKLIST,
  CURRENCIES,
  DEFAULT_LEASE,
  checkLease,
  computeTimeline,
  formatMoney,
  hashEntry,
  letterText,
  noticePlan,
  parseDay,
  relativeDays,
  verifyChain,
  LANDLORD_PUBLIC,
} from "./desk.js";
import { headline, SOURCES } from "./evidence.js";
import { createRequest, describeRequest, previewJSON } from "../community/consent-kit/consent-kit.js";

/**
 * What a request to the landlord's office may carry. Anything not named here cannot leave
 * the page, whatever the visitor has saved: the deposit, the name and the account are not on
 * the list, so they are not in the request.
 */
export const PARTNER_ALLOWLIST = ["moveOutDate", "premises", "question"];

/** The question the desk asks the office, built only from the allow-listed fields. */
export function partnerRequest(lease, timeline) {
  const source = {
    moveOutDate: timeline && timeline.ok ? timeline.rows.find((row) => row.key === "handover").date : lease.end,
    premises: lease.unit,
    question: "When can we inspect, and when is the deposit returned?",
    deposit: lease.deposit,
    landlord: lease.landlord,
    currency: lease.currency,
  };
  return createRequest({
    host: LANDLORD_PUBLIC.name,
    action: "inspection_and_return_plan",
    purpose: "Book the move-out inspection and learn the deposit return date.",
    source,
    allowlist: PARTNER_ALLOWLIST,
  });
}

/** Where the visitor's own data is kept: this browser only, never sent anywhere. */
const STORE_KEY = "handover.desk.v1";

/**
 * Read and write the visitor's desk state in this browser.
 *
 * Falls back to memory where there is no localStorage, such as the test stand-in.
 */
class DeskStore {
  /** @type {object|null} */
  static memory = null;

  /**
   * Read the stored state.
   *
   * :return: The stored object, or null.
   */
  static read() {
    try {
      const raw = globalThis.localStorage?.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return DeskStore.memory;
    }
  }

  /**
   * Write the state.
   *
   * :param state: The object to keep.
   */
  static write(state) {
    DeskStore.memory = state;
    try {
      globalThis.localStorage?.setItem(STORE_KEY, JSON.stringify(state));
    } catch {
      // A browser with storage turned off still works for this visit.
    }
  }

  /**
   * Forget everything the visitor stored.
   */
  static clear() {
    DeskStore.memory = null;
    try {
      globalThis.localStorage?.removeItem(STORE_KEY);
    } catch {
      // Nothing stored, nothing to remove.
    }
  }
}

/**
 * The page object: state, rendering and one method per operation.
 */
export class DeskPage {
  /** Today's date, pinned by a test with App.today; null means read the clock. */
  static today = null;

  constructor() {
    const stored = DeskStore.read();
    this.state = {
      lease: stored?.lease || null,
      checklist: stored?.checklist || {},
      letter: readStoredLetter(stored),
      evidence: Array.isArray(stored?.evidence) ? stored.evidence : [],
      version: Number(stored?.version || 0),
    };
    this.today = null;
  }

  /**
   * Today as "YYYY-MM-DD" in the visitor's own timezone. Tests pin it with App.today.
   *
   * :return: The date string.
   */
  clock() {
    if (DeskPage.today) {
      return DeskPage.today;
    }
    const now = new Date();
    return [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
  }

  /**
   * Save the state after a change.
   */
  persist() {
    DeskStore.write(this.state);
  }

  /**
   * The timeline for the saved lease, or the reason there is none yet.
   *
   * :return: { ok, rows, ... } or { ok: false, reason }.
   */
  timeline() {
    if (!this.state.lease) {
      return { ok: false, reason: "No lease saved yet. Enter the lease dates first." };
    }
    return computeTimeline(this.state.lease, this.clock());
  }

  /**
   * Everything the assistant may read about this page, as plain JSON.
   *
   * :return: The state, with dates already written out for a reader.
   */
  getState() {
    const today = this.clock();
    const timeline = this.timeline();
    const lease = this.state.lease;
    const checklist = CHECKLIST.map((item) => ({
      id: item.id,
      title: item.title,
      why: item.why,
      done: Boolean(this.state.checklist[item.id]?.done),
      doneAt: this.state.checklist[item.id]?.at || null,
    }));
    const partnerBase = new URL("landlord/", document.baseURI || document.URL).href;
    return {
      today,
      todayLong: new Date(`${today}T00:00:00Z`).toLocaleDateString("en-GB", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }),
      version: this.state.version,
      lease: lease
        ? {
            ...lease,
            depositText: formatMoney(lease.deposit, lease.currency),
            startLong: new Date(`${lease.start}T00:00:00Z`).toLocaleDateString("en-GB", {
              day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
            }),
            endLong: new Date(`${lease.end}T00:00:00Z`).toLocaleDateString("en-GB", {
              day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
            }),
          }
        : null,
      timeline: timeline.ok
        ? {
            rows: timeline.rows.map((row) => ({
              key: row.key,
              label: row.label,
              date: row.date,
              dateLong: row.dateLong,
              when: relativeDays(row.daysAway),
              note: row.note,
            })),
            daysToEnd: timeline.daysToEnd,
            noticeDeadline: timeline.noticeDeadline,
            inspectionOpens: timeline.inspectionOpens,
            inspectionCloses: timeline.inspectionCloses,
            returnDue: timeline.returnDue,
          }
        : { error: timeline.reason },
      checklist,
      checklistDone: checklist.filter((item) => item.done).length,
      letter: this.state.letter
        ? { lang: this.state.letter.lang, kind: this.state.letter.kind, generatedAt: this.state.letter.at, text: this.state.letter.text }
        : null,
      evidence: {
        count: this.state.evidence.length,
        entries: this.state.evidence.map((entry) => ({ at: entry.at, kind: entry.kind, label: entry.label, hash: entry.hash })),
      },
      partners: [
        {
          name: LANDLORD_PUBLIC.name,
          url: partnerBase,
          what: "The landlord office's own agent. It answers from the office's published inspection and return policy; it never sees this page or the deposit amount.",
        },
      ],
      notSupported: [
        "Sending the letter for you: this desk drafts it and you send it.",
        "Reading your bank account or confirming a transfer.",
        "Deciding what a deduction should be: the desk asks for an itemised list, it does not arbitrate.",
        "Legal advice.",
      ],
    };
  }

  /**
   * Save the lease the visitor entered.
   *
   * :param input: deposit, currency, start, end, noticeDays, returnDays, unit, landlord.
   * :return: { ok: true, ...summary } or { ok: false, reason, field }.
   */
  setLease(input) {
    const check = checkLease(input || {});
    if (!check.ok) {
      return check;
    }
    this.state.lease = check.lease;
    this.state.version += 1;
    this.addEvidence("lease_saved", "Lease saved", {
      deposit: formatMoney(check.lease.deposit, check.lease.currency),
      lease: `${check.lease.start} to ${check.lease.end}`,
      noticeDays: check.lease.noticeDays,
    });
    this.persist();
    this.render();
    const timeline = this.timeline();
    return {
      ok: true,
      version: this.state.version,
      lease: { ...check.lease, depositText: formatMoney(check.lease.deposit, check.lease.currency) },
      timeline: timeline.ok
        ? timeline.rows.map((row) => ({ key: row.key, label: row.label, date: row.dateLong, when: relativeDays(row.daysAway) }))
        : null,
    };
  }

  /**
   * Tick or untick one checklist step.
   *
   * :param id: The step's id, from the checklist.
   * :param done: True to tick it.
   * :return: { ok, ...summary } or a refusal.
   */
  setChecklistItem(id, done) {
    const item = CHECKLIST.find((entry) => entry.id === id);
    if (!item) {
      return { ok: false, field: "id", reason: `There is no step called "${id}". Use one of: ${CHECKLIST.map((e) => e.id).join(", ")}.` };
    }
    if (done) {
      this.state.checklist[id] = { done: true, at: this.clock() };
      this.addEvidence("check", `Step ticked: ${item.title}`, { step: id });
    } else {
      delete this.state.checklist[id];
    }
    this.state.version += 1;
    this.persist();
    this.render();
    return { ok: true, id, done: Boolean(done), doneCount: CHECKLIST.filter((e) => this.state.checklist[e.id]?.done).length, total: CHECKLIST.length };
  }

  /**
   * Write the notice or the follow-up letter from the saved lease.
   *
   * :param lang: "ko" or "en".
   * :param kind: "notice" or "followup".
   * :return: { ok, letter } or a refusal.
   */
  draftLetter(lang, kind = "notice") {
    if (!["ko", "en"].includes(lang)) {
      return { ok: false, field: "lang", reason: 'Choose "ko" for Korean or "en" for English.' };
    }
    if (!["notice", "followup"].includes(kind)) {
      return { ok: false, field: "kind", reason: 'Choose "notice" for the first letter or "followup" for the reminder.' };
    }
    const timeline = this.timeline();
    if (!timeline.ok) {
      return { ok: false, field: "lease", reason: `${timeline.reason} Ask the visitor for the lease start and end dates, the deposit and the notice period.` };
    }
    const text = letterText({ lease: this.state.lease, timeline, todayISO: this.clock(), lang, kind });
    this.state.letter = { lang, kind, text, at: this.clock() };
    this.state.version += 1;
    this.addEvidence("letter", `Letter drafted (${kind === "followup" ? "follow-up" : "notice"}, ${lang === "ko" ? "Korean" : "English"})`, {
      kind,
      lang,
    });
    this.persist();
    this.render();
    return { ok: true, version: this.state.version, lang, kind, letter: text };
  }

  /**
   * Add one line to the record, with a hash that links it to the line before it.
   *
   * :param kind: A short kind, such as "landlord_reply" or "note".
   * :param label: What happened, in one line.
   * :param detail: The detail, as plain values.
   * :return: A promise of { ok, entry, count } or a refusal.
   */
  async recordEvidence(kind, label, detail = {}) {
    const cleanKind = String(kind || "").trim().slice(0, 40);
    const cleanLabel = String(label || "").trim().slice(0, 200);
    if (!cleanKind || !cleanLabel) {
      return { ok: false, field: "label", reason: "Give the record a kind and a one-line label." };
    }
    const entry = this.addEvidence(cleanKind, cleanLabel, detail);
    this.state.version += 1;
    this.persist();
    this.render();
    return { ok: true, version: this.state.version, entry, count: this.state.evidence.length };
  }

  /**
   * Add an entry to the hash chain. Kept synchronous for the page's own calls; callers
   * that need the hash's confirmation await recordEvidence() instead.
   *
   * :param kind: The kind.
   * :param label: The one-line label.
   * :param detail: The detail object.
   * :return: The entry, whose hash is filled in when its digest resolves.
   */
  addEvidence(kind, label, detail) {
    const entry = {
      at: this.clock(),
      kind: String(kind).slice(0, 40),
      label: String(label).slice(0, 200),
      detail: detail || {},
      prev: "",
      hash: "pending",
    };
    this.state.evidence.push(entry);
    // Hash one entry at a time, and take the previous hash only once it is final: two
    // changes in a row would otherwise chain to a hash that is still being computed.
    this.hashQueue = (this.hashQueue || Promise.resolve())
      .then(async () => {
        const index = this.state.evidence.indexOf(entry);
        entry.prev = index > 0 ? this.state.evidence[index - 1].hash : "";
        entry.hash = await hashEntry(entry.prev, entry);
        this.persist();
        this.render();
      })
      .catch(() => {
        entry.hash = "unavailable";
      });
    return entry;
  }

  /**
   * Check the record's hash chain.
   *
   * :return: A promise of { ok, count, brokenAt }.
   */
  async verify() {
    await this.hashQueue;
    return verifyChain(this.state.evidence.filter((entry) => entry.hash !== "pending" && entry.hash !== "unavailable"));
  }

  /**
   * The record as a file the visitor can keep.
   *
   * :return: The JSON text.
   */
  exportEvidence() {
    return JSON.stringify(
      {
        desk: "Handover — move-out deposit desk",
        exported: this.clock(),
        lease: this.state.lease,
        checklist: this.state.checklist,
        letter: this.state.letter,
        record: this.state.evidence,
      },
      null,
      2,
    );
  }

  /**
   * Forget the saved lease, the checklist and the record in this browser.
   *
   * :return: { ok: true }.
   */
  clearAll() {
    this.state = { lease: null, checklist: {}, letter: null, evidence: [], version: this.state.version + 1 };
    DeskStore.clear();
    this.persist();
    this.render();
    return { ok: true, cleared: true };
  }

  /**
   * The text the "Ask the landlord's office" button puts in the chat box.
   *
   * :return: The message the visitor can send.
   */
  suggestion() {
    const timeline = this.timeline();
    const when = timeline.ok ? timeline.rows.find((row) => row.key === "handover").dateLong : "my move-out date";
    return `Ask ${LANDLORD_PUBLIC.name} when I can book the inspection for my move-out on ${when}, and how the deposit is returned.`;
  }

  /**
   * Draw the whole page from the state.
   */
  render() {
    const today = this.clock();
    const timeline = this.timeline();
    const lease = this.state.lease;

    this.renderEvidence();
    this.renderStatute(lease, today);

    setText("today-line", `Today is ${today}. Everything here stays in this browser.`);
    setText("lease-status", lease ? `Saved: ${formatMoney(lease.deposit, lease.currency)}, ${lease.start} to ${lease.end}.` : "No lease saved yet.");

    // The lease form shows what is saved.
    fillInput("deposit", lease ? String(lease.deposit) : "");
    fillSelect("currency", lease ? lease.currency : DEFAULT_LEASE.currency);
    fillInput("start", lease ? lease.start : "");
    fillInput("end", lease ? lease.end : "");
    fillInput("notice-days", lease ? String(lease.noticeDays) : String(DEFAULT_LEASE.noticeDays));
    fillInput("return-days", lease ? String(lease.returnDays) : String(DEFAULT_LEASE.returnDays));
    fillInput("unit", lease ? lease.unit : "");
    fillInput("landlord", lease ? lease.landlord : "");

    const currency = lease ? lease.currency : DEFAULT_LEASE.currency;
    setText("deposit-hint", `Whole ${currency}, digits only. This is the number the letters use.`);

    // The timeline.
    const body = byId("timeline-body");
    const empty = byId("timeline-empty");
    if (body) {
      body.replaceChildren();
      if (timeline.ok) {
        for (const row of timeline.rows) {
          const line = document.createElement("div");
          line.className = "row";
          const when = document.createElement("span");
          when.className = `when ${row.daysAway < 0 ? "past" : row.daysAway <= 14 ? "soon" : ""}`.trim();
          when.textContent = relativeDays(row.daysAway);
          const what = document.createElement("span");
          what.className = "what";
          what.textContent = row.label;
          const date = document.createElement("span");
          date.className = "date";
          date.textContent = row.dateLong;
          const note = document.createElement("span");
          note.className = "note";
          note.textContent = row.note;
          line.append(when, what, date, note);
          body.append(line);
        }
      }
      if (empty) empty.hidden = Boolean(timeline.ok);
    }
    // The timeline summary names the date that actually binds: if the contract asks for a
    // short notice period, the statutory window closes earlier and that is the date to keep.
    const planForSummary = lease ? noticePlan(lease, today) : { ok: false };
    const statuteNote =
      planForSummary.ok && planForSummary.contractIsLater
        ? ` The statute binds earlier: your notice is due by ${planForSummary.bindingLong}.`
        : "";
    setText(
      "timeline-summary",
      timeline.ok
        ? timeline.daysToEnd >= 0
          ? `${timeline.daysToEnd} days to the end of the lease. Notice is due by ${timeline.noticeDeadline}.${statuteNote}`
          : `The lease ended ${Math.abs(timeline.daysToEnd)} days ago. The deposit was due by ${timeline.returnDue}.`
        : "Enter your lease and the dates appear here, counted from the end date you give.",
    );

    // The checklist.
    const list = byId("checklist-list");
    if (list) {
      list.replaceChildren();
      for (const item of CHECKLIST) {
        const box = document.createElement("div");
        box.className = `step ${this.state.checklist[item.id]?.done ? "done" : ""}`.trim();
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = Boolean(this.state.checklist[item.id]?.done);
        input.addEventListener("change", () => this.setChecklistItem(item.id, input.checked));
        const title = document.createElement("span");
        title.textContent = item.title;
        label.append(input, title);
        const why = document.createElement("p");
        why.textContent = item.why;
        box.append(label, why);
        if (item.link) {
          const link = document.createElement("a");
          link.href = item.link.href;
          link.rel = "noreferrer noopener";
          link.target = "_blank";
          link.textContent = item.link.label;
          box.append(link);
        }
        list.append(box);
      }
    }
    const doneCount = CHECKLIST.filter((item) => this.state.checklist[item.id]?.done).length;
    setText("checklist-count", `${doneCount} of ${CHECKLIST.length} done`);

    // The letter.
    const letterBox = byId("letter-output");
    if (letterBox) {
      letterBox.textContent = this.state.letter ? this.state.letter.text : "Your letter appears here once you generate it.";
    }
    setText(
      "letter-status",
      this.state.letter
        ? `${this.state.letter.kind === "followup" ? "Follow-up" : "Notice"} in ${this.state.letter.lang === "ko" ? "Korean" : "English"}, written from the saved lease. Send it the way your contract allows and keep the sent copy.`
        : "Drafted from your own dates and amounts. Nothing is sent for you.",
    );

    // The record.
    const record = byId("record-list");
    if (record) {
      record.replaceChildren();
      if (!this.state.evidence.length) {
        const emptyRow = document.createElement("p");
        emptyRow.textContent = "Nothing recorded yet. Saving the lease, ticking a step, generating a letter and asking the office each add a line.";
        record.append(emptyRow);
      }
      for (const entry of this.state.evidence) {
        const line = document.createElement("div");
        line.className = "evidence";
        const head = document.createElement("span");
        head.className = "evidence-head";
        head.textContent = `${entry.at} · ${entry.label}`;
        const hash = document.createElement("code");
        hash.textContent = entry.hash === "pending" ? "hashing…" : String(entry.hash).slice(0, 16);
        line.append(head, hash);
        record.append(line);
      }
    }
    setText("record-count", this.state.evidence.length ? `${this.state.evidence.length} entries, each hashed with the one before it.` : "No entries yet.");

    // The other side.
    setText(
      "other-side-note",
      `${LANDLORD_PUBLIC.name} keeps its own agentic page: ${LANDLORD_PUBLIC.building}. Ask it through the assistant and you will see a consent card naming the address and the exact request before anything leaves this page.`,
    );
    if (this.state.lease) {
      setText("other-side-ready", `Your handover date is ${timeline.ok ? timeline.rows.find((row) => row.key === "handover").dateLong : "not set"}.`);
      const request = partnerRequest(this.state.lease, timeline);
      setText("payload-preview", `${previewJSON(request.request.payload)}\n\n// ${describeRequest(request.request)}`);
    } else {
      setText("other-side-ready", "Save a lease to give the question a date.");
      setText("payload-preview", "Save a lease to see the exact request.");
    }
  }

  /**
   * Print the headline evidence, read from js/evidence.js rather than from the page.
   *
   * Every number here is computed from the published counts in that module, so the page and
   * the tests cannot drift apart.
   */
  renderEvidence() {
    const numbers = headline();
    const percent = (value) => `${(value * 100).toFixed(1)}%`;
    setText("ev-filed-2025", numbers.filed2025.toLocaleString("en-US"));
    setText("ev-deposit-2025", `${numbers.deposit2025.toLocaleString("en-US")} · ${percent(numbers.depositShare2025)}`);
    setText("ev-tenant-2024", percent(numbers.tenantShareDeposit2024));
    setText("ev-dismissed-2025", percent(numbers.dismissalShare2025));
    const sources = byId("ev-sources");
    if (sources && !sources.childElementCount) {
      for (const source of SOURCES) {
        const item = document.createElement("li");
        item.textContent = `${source.id} · ${source.publisher} — ${source.title} (retrieved ${source.retrieved})`;
        sources.append(item);
      }
    }
  }

  /**
   * Show the statutory notice window next to the deadline the contract sets.
   *
   * :param lease: The saved lease, or null.
   * :param today: Today as YYYY-MM-DD.
   */
  renderStatute(lease, today) {
    const list = byId("statute-dates");
    const warning = byId("statute-warning");
    if (!list || !warning) {
      return;
    }
    list.replaceChildren();
    warning.hidden = true;
    warning.textContent = "";

    const reference = lease || { ...DEFAULT_LEASE, end: "2027-02-28", noticeDays: 30 };
    const plan = noticePlan(reference, today);
    if (!plan.ok) {
      setText("statute-line", "Save a lease and the abstract window below becomes your own dates.");
      return;
    }
    setText(
      "statute-line",
      lease
        ? `For your lease ending ${plan.endLong}: the contract asks for ${reference.noticeDays} days, the statute draws a longer window. The earlier date binds.`
        : `An example, a lease ending ${plan.endLong} with a 30-day contract clause. Save your lease and these become your dates.`,
    );
    const rows = [
      ["Contract deadline", plan.contractDeadlineLong, `${reference.noticeDays} days before the end, as your contract sets it`],
      ["Statutory window opens", plan.statutoryOpenedLong, "six months before the end (주택임대차보호법 제6조①)"],
      ["Your notice falls due", plan.statutoryClosesLong, "two months before the end — the date that binds if the contract is shorter"],
    ];
    for (const [label, date, note] of rows) {
      const item = document.createElement("li");
      const strong = document.createElement("strong");
      strong.textContent = label;
      const when = document.createElement("span");
      when.className = "statute-date";
      when.textContent = date;
      const why = document.createElement("span");
      why.className = "muted";
      why.textContent = note;
      item.append(strong, when, why);
      if (plan.daysLeft < 0 && label.startsWith("Your notice")) {
        item.className = "past";
      }
      list.append(item);
    }
    if (plan.shortLease) {
      warning.hidden = false;
      warning.className = "warning neutral";
      warning.textContent = "This lease is shorter than six months, so the statutory window opens before the term began. Your contract's own clause is the one to read here — ask the mediation office (132) how it applies.";
    } else if (plan.contractIsLater) {
      warning.hidden = false;
      warning.textContent = `Heads up: a ${reference.noticeDays}-day contract deadline (${plan.contractDeadlineLong}) lands ${plan.gapDays} days after the statutory window closes. Later is not safer — by then the lease may already have renewed itself on the same terms. Check the clause with the mediation office before you rely on it.`;
    } else if (plan.daysLeft >= 0) {
      warning.hidden = false;
      warning.className = "warning neutral";
      warning.textContent = `${plan.daysLeft} days left before the binding date, ${plan.bindingLong}.`;
    }
  }
}

/**
 * Read a stored letter back, ignoring a partial one.
 *
 * :param stored: The stored object.
 * :return: The letter, or null.
 */
function readStoredLetter(stored) {
  const letter = stored?.letter;
  return letter && typeof letter.text === "string" ? letter : null;
}

/**
 * Find one element by id, or null.
 *
 * :param id: The element's id.
 * :return: The element or null.
 */
function byId(id) {
  return document.getElementById(id);
}

/**
 * Write text into an element if the page has it.
 *
 * :param id: The element's id.
 * :param value: The text.
 */
function setText(id, value) {
  const element = byId(id);
  if (element) {
    element.textContent = value;
  }
}

/**
 * Put a value in a text input, without moving the visitor's caret out of it.
 *
 * :param id: The input's id.
 * :param value: The text.
 */
function fillInput(id, value) {
  const input = byId(id);
  if (input && document.activeElement !== input) {
    input.value = value;
  }
}

/**
 * Select one option in a select element.
 *
 * :param id: The select's id.
 * :param value: The option value.
 */
function fillSelect(id, value) {
  const select = byId(id);
  if (select) {
    select.value = value;
  }
}

/** The page object the assistant, the actions and the tests all use. */
export const App = {
  page: new DeskPage(),
  DeskPage,
  CHECKLIST,
  CURRENCIES,
  get today() {
    return DeskPage.today;
  },
  set today(value) {
    DeskPage.today = value;
  },
};

// Boot in the browser only: render, and wire the page's own buttons to the same methods.
if (typeof window !== "undefined") {
  const start = () => {
    const page = App.page;
    page.render();
    byId("lease-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const result = page.setLease({
        deposit: byId("deposit")?.value,
        currency: byId("currency")?.value,
        start: byId("start")?.value,
        end: byId("end")?.value,
        noticeDays: byId("notice-days")?.value,
        returnDays: byId("return-days")?.value,
        unit: byId("unit")?.value,
        landlord: byId("landlord")?.value,
      });
      setText("lease-status", result.ok ? `Saved: ${result.lease.depositText}, ${result.lease.start} to ${result.lease.end}.` : result.reason);
    });
    byId("clear-all")?.addEventListener("click", () => {
      page.clearAll();
      setText("lease-status", "No lease saved yet.");
    });
    byId("letter-notice")?.addEventListener("click", () => runLetter(page, "notice"));
    byId("letter-followup")?.addEventListener("click", () => runLetter(page, "followup"));
    byId("letter-copy")?.addEventListener("click", async () => {
      const text = page.state.letter?.text || "";
      try {
        await navigator.clipboard.writeText(text);
        setText("letter-status", "Copied. Paste it into a message or a document and send it yourself.");
      } catch {
        setText("letter-status", "Copy did not work in this browser. Select the letter and copy it.");
      }
    });
    byId("letter-download")?.addEventListener("click", () => {
      const letter = page.state.letter;
      if (!letter) {
        setText("letter-status", "Generate the letter first.");
        return;
      }
      download(`handover-${letter.kind}-${letter.lang}.txt`, letter.text);
    });
    byId("verify-chain")?.addEventListener("click", async () => {
      const result = await page.verify();
      setText(
        "record-count",
        result.ok
          ? `Chain intact: ${result.count} entries, each matching the one before it.`
          : `Entry ${result.brokenAt} no longer matches the chain, so something in this record was changed outside the page.`,
      );
    });
    byId("export-record")?.addEventListener("click", () => download(`handover-record-${page.clock()}.json`, page.exportEvidence()));
    byId("ask-office")?.addEventListener("click", () => {
      const input = byId("ns-input");
      if (!input) {
        byId("other-side-ready")?.scrollIntoView?.({ behavior: "smooth" });
        setText("other-side-ready", "Open the assistant below, then paste the question it offers.");
        return;
      }
      input.value = page.suggestion();
      input.focus();
    });
  };
  const runLetter = (page, kind) => {
    const lang = byId("letter-lang-ko")?.checked ? "ko" : "en";
    const result = page.draftLetter(lang, kind);
    if (!result.ok) {
      setText("letter-status", result.reason);
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
}

/**
 * Save a text file on the visitor's device.
 *
 * :param name: The file name.
 * :param text: The file's text.
 */
function download(name, text) {
  try {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  } catch {
    setText("letter-status", "This browser would not save the file. Select the text and copy it instead.");
  }
}
