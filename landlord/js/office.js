// The landlord office's own rules and slots. No DOM: the page, the actions and the
// bridge all read this module.
import { parseDay, dayToISO, longDate } from "./desk.js";

/** What this demo office publishes on its page and to any agent that asks. */
export const POLICY = {
  name: "Hanbit Housing Office",
  building: "Hanbit Villa, 12 Haebaragi-ro, Changwon",
  note: "A demo landlord for the Handover desk. The building, the phone number and the policy are fictional; the agent, the page and the protocol are real.",
  officeHours: "Mon to Fri, 10:00 to 17:00",
  phone: "+82 55 000 0000 (demo number)",
  inspections:
    "Inspections run in the last seven days of a lease, on weekdays, at 10:00 and 14:00. The office and the tenant walk the flat together and sign one sheet. Nothing is deducted at the inspection itself.",
  deductions:
    "Cleaning is a flat 80,000 KRW, charged only if the flat is not left clean. Damage is charged at the repair invoice, with the invoice attached. Normal wear is not charged.",
  depositReturn:
    "The deposit goes back by bank transfer within 7 days of the keys being handed back. The itemised deductions go to the tenant in writing first, and the tenant can answer them before the transfer.",
  contact: "Call the office in office hours, or ask this page's assistant.",
};

/**
 * The two-hour inspection slots in the last week of a lease.
 *
 * :param handoverISO: The lease end, "YYYY-MM-DD".
 * :return: { ok, window, slots } or a refusal.
 */
export function inspectionSlots(handoverISO) {
  const end = parseDay(handoverISO);
  if (!end.ok) {
    return { ok: false, field: "handover", reason: "Give the lease end as YYYY-MM-DD." };
  }
  const slots = [];
  for (let offset = 7; offset >= 1; offset -= 1) {
    const day = end.day - offset;
    const date = new Date(day * 86400000);
    const weekday = date.getUTCDay();
    if (weekday === 0 || weekday === 6) {
      continue;
    }
    for (const time of ["10:00", "14:00"]) {
      slots.push({ date: dayToISO(day), time, dateLong: longDate(dayToISO(day)) });
    }
  }
  return {
    ok: true,
    handover: handoverISO,
    window: `${longDate(dayToISO(end.day - 7))} to ${longDate(dayToISO(end.day - 1))}`,
    slots,
    policy: POLICY.inspections,
  };
}

/**
 * Check a booking before anything is written.
 *
 * :param args: { handover, date, time, premises }.
 * :param booked: The slots already taken, as "YYYY-MM-DD HH:MM".
 * :return: { ok, slot, receipt } or a refusal.
 */
export function checkBooking(args, booked) {
  const slots = inspectionSlots(args.handover);
  if (!slots.ok) {
    return slots;
  }
  const match = slots.slots.find((slot) => slot.date === args.date && slot.time === args.time);
  if (!match) {
    return {
      ok: false,
      field: "time",
      reason: `That is not an inspection slot for this lease. The slots are ${slots.window}: weekdays at 10:00 and 14:00.`,
    };
  }
  if (booked.includes(`${args.date} ${args.time}`)) {
    return { ok: false, field: "time", reason: "That slot is already taken. Pick another one." };
  }
  const premises = String(args.premises || "").trim();
  if (!premises) {
    return { ok: false, field: "premises", reason: "Say which flat the inspection is for, so the sheet matches the door." };
  }
  if (premises.length > 80) {
    return { ok: false, field: "premises", reason: "Keep the flat to 80 characters." };
  }
  return {
    ok: true,
    slot: match,
    premises,
    receipt: `HB-${match.date.replace(/-/g, "").slice(2)}-${match.time.replace(":", "")}`,
  };
}
