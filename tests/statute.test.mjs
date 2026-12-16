// Checks the statutory calendar: the date arithmetic for 주택임대차보호법 제6조① and the
// warning the desk gives when a contract's own notice period lands after the window.
import assert from "node:assert/strict";
import test from "node:test";
import { noticePlan, shiftMonthsBack, statuteNoticeWindow } from "../js/desk.js";

test("six months before 2027-02-28 is 2026-08-28", () => {
  assert.equal(shiftMonthsBack("2027-02-28", 6).iso, "2026-08-28");
});

test("two months before 2027-02-28 is 2026-12-28", () => {
  assert.equal(shiftMonthsBack("2027-02-28", 2).iso, "2026-12-28");
});

test("a month-end end date clips to the shorter month", () => {
  // 2027-08-31 minus six months would be 2027-02-31, which does not exist.
  assert.equal(shiftMonthsBack("2027-08-31", 6).iso, "2027-02-28");
  assert.equal(shiftMonthsBack("2028-04-30", 2).iso, "2028-02-29", "2028 is a leap year");
});

test("a bad date is refused, not guessed", () => {
  const result = shiftMonthsBack("2027-02-30", 2);
  assert.equal(result.ok, false);
  assert.match(result.reason, /calendar/i);
});

test("the window runs from six months before the end to two months before it", () => {
  const window = statuteNoticeWindow("2027-02-28");
  assert.equal(window.ok, true);
  assert.equal(window.opens, "2026-08-28");
  assert.equal(window.closes, "2026-12-28");
  assert.match(window.opensLong, /2026/);
  assert.equal(window.monthsOpen, 6);
  assert.equal(window.monthsClose, 2);
});

test("a 30-day contract clause lands 32 days after the statutory window closes", () => {
  const plan = noticePlan({ end: "2027-02-28", noticeDays: 30 }, "2026-12-16");
  assert.equal(plan.ok, true);
  assert.equal(plan.contractDeadline, "2027-01-29");
  assert.equal(plan.statutoryCloses, "2026-12-28");
  assert.equal(plan.gapDays, 32);
  assert.equal(plan.contractIsLater, true);
  assert.equal(plan.binding, "2026-12-28", "the earlier date binds");
  assert.equal(plan.daysLeft, 12);
});

test("a 90-day contract clause binds before the statute does", () => {
  const plan = noticePlan({ end: "2027-02-28", noticeDays: 90 }, "2026-12-16");
  assert.equal(plan.contractDeadline, "2026-11-30");
  assert.equal(plan.contractIsLater, false);
  assert.equal(plan.binding, "2026-11-30");
  assert.ok(plan.daysLeft < 0, "that deadline has already passed on 2026-12-16");
});

test("the plan refuses to invent dates without a lease end", () => {
  const plan = noticePlan({ end: "", noticeDays: 30 }, "2026-12-16");
  assert.equal(plan.ok, false);
  assert.match(plan.reason, /lease/i);
});

test("a leap-day end date still produces a window", () => {
  const window = statuteNoticeWindow("2028-02-29");
  assert.equal(window.ok, true);
  assert.equal(window.closes, "2027-12-29");
});

test("a lease shorter than six months is flagged instead of printing a window before it began", () => {
  const plan = noticePlan({ start: "2026-11-01", end: "2027-02-28", noticeDays: 30 }, "2026-12-16");
  assert.equal(plan.ok, true);
  assert.equal(plan.shortLease, true);
  const longLease = noticePlan({ start: "2025-03-01", end: "2027-02-28", noticeDays: 30 }, "2026-12-16");
  assert.equal(longLease.shortLease, false);
});
