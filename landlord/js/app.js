// The landlord office's page: it shows the published policy, lists inspection slots for a
// handover date, and books one. The office's own agent calls the same methods.
import { POLICY, checkBooking, inspectionSlots } from "./office.js";

const STORE_KEY = "hanbit.office.v1";

/** The office's own state: the slots it has booked in this browser. */
class OfficePage {
  static today = null;

  constructor() {
    this.state = { booked: [], version: 0, lastReceipt: null };
    this.save = this.save.bind(this);
    try {
      const stored = globalThis.localStorage?.getItem(STORE_KEY);
      if (stored) {
        this.state = JSON.parse(stored);
      }
    } catch {
      // A browser with storage off still works for this visit.
    }
  }

  clock() {
    if (OfficePage.today) return OfficePage.today;
    const now = new Date();
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  }

  save() {
    try {
      globalThis.localStorage?.setItem(STORE_KEY, JSON.stringify(this.state));
    } catch {
      // Nothing to do: the visit still works.
    }
    this.render();
  }

  /** Everything the office's agent may read. */
  getState() {
    return {
      office: POLICY.name,
      building: POLICY.building,
      officeHours: POLICY.officeHours,
      phone: POLICY.phone,
      policy: {
        inspections: POLICY.inspections,
        deductions: POLICY.deductions,
        depositReturn: POLICY.depositReturn,
      },
      booked: this.state.booked,
      lastReceipt: this.state.lastReceipt,
      version: this.state.version,
      today: this.clock(),
      note: POLICY.note,
    };
  }

  /** The free slots for a handover date. */
  listSlots(handoverISO) {
    const result = inspectionSlots(handoverISO);
    if (!result.ok) {
      return result;
    }
    return {
      ok: true,
      handover: result.handover,
      window: result.window,
      policy: result.policy,
      slots: result.slots.map((slot) => ({
        ...slot,
        taken: this.state.booked.includes(`${slot.date} ${slot.time}`),
      })),
      free: result.slots.filter((slot) => !this.state.booked.includes(`${slot.date} ${slot.time}`)).length,
    };
  }

  /** The read-only check the confirmation dialog and the operation both run. */
  check(args) {
    return checkBooking(args || {}, this.state.booked);
  }

  /** Book one inspection slot. */
  book(args) {
    const check = this.check(args);
    if (!check.ok) {
      return check;
    }
    this.state.booked.push(`${check.slot.date} ${check.slot.time}`);
    this.state.version += 1;
    this.state.lastReceipt = { receipt: check.receipt, premises: check.premises, slot: check.slot };
    this.save();
    return { ok: true, version: this.state.version, receipt: check.receipt, premises: check.premises, slot: check.slot };
  }

  /** Draw the page. */
  render() {
    setText("office-building", POLICY.building);
    setText("office-hours", `Office hours: ${POLICY.officeHours} · ${POLICY.phone}`);
    setText("policy-inspections", POLICY.inspections);
    setText("policy-deductions", POLICY.deductions);
    setText("policy-return", POLICY.depositReturn);
    setText("booked-line", this.state.booked.length ? `Booked in this browser: ${this.state.booked.join(", ")}` : "No inspection booked in this browser yet.");

    const handover = byId("handover-date")?.value || "";
    const list = byId("slot-list");
    if (!list) return;
    list.replaceChildren();
    if (!handover) {
      setText("slot-status", "Enter the lease end date to see the inspection slots for the last week.");
      return;
    }
    const result = this.listSlots(handover);
    if (!result.ok) {
      setText("slot-status", result.reason);
      return;
    }
    setText("slot-status", `${result.free} of ${result.slots.length} slots free · window ${result.window}`);
    for (const slot of result.slots) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = `slot ${slot.taken ? "taken" : ""}`.trim();
      row.disabled = slot.taken;
      row.textContent = `${slot.dateLong} · ${slot.time}${slot.taken ? " · taken" : ""}`;
      row.addEventListener("click", () => {
        page.state.chosenSlot = slot;
        setText("slot-status", `Chosen: ${slot.dateLong} at ${slot.time}. Press "Request this slot" to book it.`);
        page.render();
      });
      list.append(row);
    }
  }
}

function byId(id) {
  return document.getElementById(id);
}

function setText(id, value) {
  const element = byId(id);
  if (element) element.textContent = value;
}

export const App = { page: new OfficePage(), OfficePage, POLICY };

if (typeof window !== "undefined") {
  const start = () => {
    const page = App.page;
    page.render();
    byId("handover-date")?.addEventListener("change", () => page.render());
    byId("find-slots")?.addEventListener("click", (event) => {
      event.preventDefault();
      page.render();
    });
    byId("booking-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const handover = byId("handover-date")?.value;
      const result = inspectionSlots(handover);
      if (!result.ok) {
        setText("booking-status", result.reason);
        return;
      }
      // The slot the visitor picked from the list.
      const chosen = page.state.chosenSlot;
      if (!chosen) {
        setText("booking-status", "Pick a slot from the list first.");
        return;
      }
      const booking = page.book({ handover, date: chosen.date, time: chosen.time, premises: byId("premises")?.value });
      setText("booking-status", booking.ok ? `Booked: ${booking.slot.dateLong} at ${booking.slot.time}, reference ${booking.receipt}.` : booking.reason);
    });
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
}
