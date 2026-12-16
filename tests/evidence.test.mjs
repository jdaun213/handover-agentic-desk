// Checks the evidence module: the counts add up the way the published tables do, the
// headline numbers are the ones the page prints, and the two official documents agree.
import assert from "node:assert/strict";
import test from "node:test";
import {
  ANNUAL,
  BY_TYPE,
  DEPOSIT_DETAIL,
  SOURCES,
  STATUTE,
  crossCheck,
  depositDetail,
  depositShare,
  filingsByType,
  headline,
  outcomeMix,
  share,
  yearRow,
} from "../js/evidence.js";

test("every year the type table covers adds up to the published annual total", () => {
  // The by-type table (A2) starts in 2021; A1 runs from 2017.
  for (const year of [2021, 2022, 2023, 2024, 2025]) {
    const summed = BY_TYPE.filter((item) => item.year === year).reduce((total, item) => total + item.filed, 0);
    assert.equal(summed, yearRow(year).filed, `${year}: types sum to ${summed}, annual table says ${yearRow(year).filed}`);
  }
});

test("every year's published filings split into landlord and tenant filings", () => {
  for (const row of ANNUAL) {
    assert.equal(row.landlord + row.tenant, row.filed, `${row.year}: ${row.landlord}+${row.tenant} != ${row.filed}`);
  }
});

test("2025 closures split into settled, unsettled, withdrawn, dismissed and other", () => {
  const mix = outcomeMix(2025);
  const row = yearRow(2025);
  assert.equal(mix.closed, row.settled + row.notSettled + row.withdrawn + row.dismissed + row.other);
  assert.equal(mix.closed, 1759);
  assert.equal(mix.pending, 163);
  // Closure counts include cases carried over from 2024, so they need not equal 1,812.
  assert.equal(mix.closed + mix.pending, 1922);
});

test("the deposit-return share of 2025 is 924 of 1,812", () => {
  const result = depositShare(2025);
  assert.equal(result.filed, 924);
  assert.equal(result.total, 1812);
  assert.ok(Math.abs(result.share - 0.509933) < 1e-6, `share was ${result.share}`);
});

test("the deposit-return share rose from 41.8% in 2021 to 51.0% in 2025", () => {
  const old = depositShare(2021).share;
  const now = depositShare(2025).share;
  assert.ok(Math.abs(old - 0.417737) < 1e-6, `2021 share was ${old}`);
  assert.ok(now > old + 0.09, "the share grew by less than nine points, so the page's claim would be wrong");
});

test("tenants filed 88.3% of the 2024 deposit cases", () => {
  const detail = depositDetail("2024");
  assert.equal(detail.filed, 863);
  assert.equal(detail.byTenant, 762);
  assert.ok(Math.abs(detail.tenantShare - 0.883) < 0.0006, `tenant share was ${detail.tenantShare}`);
  assert.equal(detail.byLandlord + detail.byTenant, detail.filed);
});

test("a third of the 2024 deposit cases ended in a settlement or a compromise", () => {
  const detail = depositDetail("2024");
  assert.equal(detail.agreement, 121 + 210);
  assert.ok(detail.agreementShare > 0.38 && detail.agreementShare < 0.39, `was ${detail.agreementShare}`);
});

test("the live table and the printed casebook agree on the deposit rows", () => {
  const check = crossCheck();
  assert.equal(check.pairs.length, 2);
  for (const pair of check.pairs) {
    assert.ok(pair.match, `${pair.year}: table says ${pair.publishedFiled}/${pair.publishedSettled}, casebook ${pair.bookFiled}/${pair.bookSettled}`);
  }
  assert.equal(check.allPairs, 20);
});

test("the 2025 first-half casebook figure sits under the full-year figure", () => {
  const half = DEPOSIT_DETAIL["2025h1"].filed;
  const full = yearRow(2025).filed;
  assert.ok(half > 0 && half < full, `${half} should be less than ${full}`);
  assert.equal(DEPOSIT_DETAIL["2025h1"].byLandlord + DEPOSIT_DETAIL["2025h1"].byTenant, half);
});

test("the type list is sorted by size and the deposit category leads 2025", () => {
  const list = filingsByType(2025);
  assert.equal(list[0].type, "deposit_return");
  for (let index = 1; index < list.length; index += 1) {
    assert.ok(list[index - 1].filed >= list[index].filed, "list is not sorted");
  }
  assert.ok(list[0].filed > list[1].filed + list[2].filed + list[3].filed);
});

test("the headline object is what the page prints", () => {
  const numbers = headline();
  assert.equal(numbers.filed2025, 1812);
  assert.equal(numbers.deposit2025, 924);
  assert.ok(Math.abs(numbers.tenantShareDeposit2024 - 0.883) < 0.0006);
  assert.ok(numbers.dismissalShare2025 > 0.46 && numbers.dismissalShare2025 < 0.47);
  assert.ok(numbers.agreementShare2025 > 0.34 && numbers.agreementShare2025 < 0.35);
});

test("share returns null instead of dividing by zero", () => {
  assert.equal(share(1, 0), null);
  assert.equal(share(1, 4), 0.25);
});

test("both sources and the quoted article are recorded with a date and a link", () => {
  assert.equal(SOURCES.length, 2);
  for (const source of SOURCES) {
    assert.match(source.url, /^https:\/\//);
    assert.match(source.retrieved, /^\d{4}-\d{2}-\d{2}$/);
  }
  assert.equal(STATUTE.article, "주택임대차보호법 제6조①");
  assert.equal(STATUTE.windowMonths.opens, 6);
  assert.equal(STATUTE.windowMonths.closes, 2);
  assert.match(STATUTE.quote, /2개월 전까지/);
});
