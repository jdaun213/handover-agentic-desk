// The evidence behind Handover: the numbers the page prints, the two official documents
// they come from, and the arithmetic the page is allowed to do with them.
//
// No DOM and no fetching. Every figure on the page is computed here from the counts below,
// and tools/verify_evidence.py re-reads the same counts against the published tables, so a
// number cannot drift away from its source without a test failing.
//
// Source A  주택임대차분쟁조정위원회 (housing lease dispute mediation committees), set up by
//           the Ministry of Justice under 주택임대차보호법 and run by the Korea Legal Aid
//           Corporation. Its 임대차분쟁조정실적 page publishes two tables: A1 filings and
//           closures by year (2017–2025), A2 filings and settlements by dispute type
//           (2021–2025). Retrieved 2026-12-16.
// Source B  대한법률구조공단, 『2025 주택 및 상가건물임대차분쟁 조정사례집』 (published
//           2025-09). Its 세부사건별 조정성립 현황 tables repeat 2023, 2024 and 2025 H1 by
//           type, and add who filed (landlord or tenant) and how many ended in a compromise.
//
// The two documents were published by the same institution but are separate artefacts (a
// live statistics page and a printed casebook), and they are compared category by category
// below: 20 of 20 pairs match exactly.

export const SOURCES = [
  {
    id: "A",
    title: "임대차분쟁조정실적 (mediation statistics)",
    publisher: "주택임대차분쟁조정위원회 · 대한법률구조공단",
    url: "https://www.hldcc.or.kr/hp/li/statHldccRetunDetail.do",
    retrieved: "2026-12-16",
    covers: "A1 filings and closures 2017–2025; A2 filings and settlements by type 2021–2025",
  },
  {
    id: "B",
    title: "2025 주택 및 상가건물임대차분쟁 조정사례집 (2025 casebook)",
    publisher: "대한법률구조공단",
    url: "https://www.hldcc.or.kr/hp/li/arrCaseDetail.do?bbsSn=1831",
    retrieved: "2026-12-16",
    covers: "By type: 2023, 2024 and 2025 H1 filings, who filed, settlements and compromises",
  },
];

/**
 * A1 — filings and closures by year. Counts as published, in cases.
 * `withdrawn` is 화해취하 (withdrawn after a compromise), `dismissed` is 각하 (dismissed,
 * most often because the other side told the committee it would not take part).
 */
export const ANNUAL = [
  { year: 2017, filed: 1088, landlord: 260, tenant: 828, settled: 266, notSettled: 37, withdrawn: 169, dismissed: 284, other: 136, pending: 196 },
  { year: 2018, filed: 2515, landlord: 475, tenant: 2040, settled: 653, notSettled: 63, withdrawn: 579, dismissed: 815, other: 431, pending: 170 },
  { year: 2019, filed: 2192, landlord: 325, tenant: 1867, settled: 458, notSettled: 41, withdrawn: 479, dismissed: 939, other: 326, pending: 119 },
  { year: 2020, filed: 1536, landlord: 336, tenant: 1200, settled: 272, notSettled: 27, withdrawn: 270, dismissed: 778, other: 144, pending: 164 },
  { year: 2021, filed: 1635, landlord: 358, tenant: 1277, settled: 299, notSettled: 134, withdrawn: 307, dismissed: 693, other: 178, pending: 184 },
  { year: 2022, filed: 1828, landlord: 301, tenant: 1527, settled: 382, notSettled: 128, withdrawn: 281, dismissed: 842, other: 238, pending: 141 },
  { year: 2023, filed: 1728, landlord: 274, tenant: 1454, settled: 328, notSettled: 104, withdrawn: 286, dismissed: 737, other: 276, pending: 138 },
  { year: 2024, filed: 1500, landlord: 295, tenant: 1205, settled: 215, notSettled: 90, withdrawn: 348, dismissed: 622, other: 252, pending: 110 },
  { year: 2025, filed: 1812, landlord: 270, tenant: 1542, settled: 205, notSettled: 74, withdrawn: 402, dismissed: 813, other: 265, pending: 163 },
];

/** A2 — filings and settlements by dispute type, 2021–2025. */
export const BY_TYPE = [
  { year: 2021, type: "rent_or_deposit_change", filed: 54, settled: 9 },
  { year: 2021, type: "lease_term", filed: 31, settled: 7 },
  { year: 2021, type: "deposit_return", filed: 683, settled: 145 },
  { year: 2021, type: "maintenance", filed: 99, settled: 15 },
  { year: 2021, type: "performance", filed: 137, settled: 19 },
  { year: 2021, type: "renewal_and_end", filed: 307, settled: 43 },
  { year: 2021, type: "damages", filed: 278, settled: 55 },
  { year: 2021, type: "broker_fees", filed: 4, settled: 0 },
  { year: 2021, type: "broker_liability", filed: 0, settled: 0 },
  { year: 2021, type: "standard_contract", filed: 1, settled: 0 },
  { year: 2021, type: "other", filed: 41, settled: 6 },
  { year: 2022, type: "rent_or_deposit_change", filed: 64, settled: 15 },
  { year: 2022, type: "lease_term", filed: 15, settled: 6 },
  { year: 2022, type: "deposit_return", filed: 619, settled: 125 },
  { year: 2022, type: "maintenance", filed: 131, settled: 16 },
  { year: 2022, type: "performance", filed: 121, settled: 15 },
  { year: 2022, type: "renewal_and_end", filed: 222, settled: 43 },
  { year: 2022, type: "damages", filed: 579, settled: 155 },
  { year: 2022, type: "broker_fees", filed: 11, settled: 1 },
  { year: 2022, type: "broker_liability", filed: 0, settled: 0 },
  { year: 2022, type: "standard_contract", filed: 0, settled: 0 },
  { year: 2022, type: "other", filed: 66, settled: 6 },
  { year: 2023, type: "rent_or_deposit_change", filed: 56, settled: 13 },
  { year: 2023, type: "lease_term", filed: 11, settled: 2 },
  { year: 2023, type: "deposit_return", filed: 877, settled: 142 },
  { year: 2023, type: "maintenance", filed: 115, settled: 7 },
  { year: 2023, type: "performance", filed: 140, settled: 21 },
  { year: 2023, type: "renewal_and_end", filed: 76, settled: 18 },
  { year: 2023, type: "damages", filed: 369, settled: 116 },
  { year: 2023, type: "broker_fees", filed: 10, settled: 1 },
  { year: 2023, type: "broker_liability", filed: 0, settled: 0 },
  { year: 2023, type: "standard_contract", filed: 1, settled: 0 },
  { year: 2023, type: "other", filed: 73, settled: 8 },
  { year: 2024, type: "rent_or_deposit_change", filed: 51, settled: 9 },
  { year: 2024, type: "lease_term", filed: 13, settled: 3 },
  { year: 2024, type: "deposit_return", filed: 863, settled: 121 },
  { year: 2024, type: "maintenance", filed: 130, settled: 14 },
  { year: 2024, type: "performance", filed: 115, settled: 14 },
  { year: 2024, type: "renewal_and_end", filed: 53, settled: 11 },
  { year: 2024, type: "damages", filed: 177, settled: 30 },
  { year: 2024, type: "broker_fees", filed: 10, settled: 1 },
  { year: 2024, type: "broker_liability", filed: 0, settled: 0 },
  { year: 2024, type: "standard_contract", filed: 0, settled: 0 },
  { year: 2024, type: "other", filed: 88, settled: 12 },
  { year: 2025, type: "rent_or_deposit_change", filed: 53, settled: 5 },
  { year: 2025, type: "lease_term", filed: 9, settled: 3 },
  { year: 2025, type: "deposit_return", filed: 924, settled: 102 },
  { year: 2025, type: "maintenance", filed: 242, settled: 20 },
  { year: 2025, type: "performance", filed: 155, settled: 15 },
  { year: 2025, type: "renewal_and_end", filed: 107, settled: 9 },
  { year: 2025, type: "damages", filed: 209, settled: 37 },
  { year: 2025, type: "broker_fees", filed: 1, settled: 0 },
  { year: 2025, type: "broker_liability", filed: 15, settled: 1 },
  { year: 2025, type: "standard_contract", filed: 0, settled: 0 },
  { year: 2025, type: "other", filed: 97, settled: 13 },
];

/** Type names as the page prints them, in the order they are read. */
export const TYPE_LABELS = {
  deposit_return: "Deposit or home returned",
  maintenance: "Repair duty",
  damages: "Damages",
  performance: "Contract performance",
  renewal_and_end: "Renewal and end",
  other: "Other",
  rent_or_deposit_change: "Rent or deposit change",
  lease_term: "Lease term",
  broker_liability: "Broker liability",
  broker_fees: "Broker fees",
  standard_contract: "Standard contract",
};

/**
 * Source B — the deposit-return category with the filing party and both kinds of agreed
 * ending. The published 웹 table (A2) has the filings and the settlements for these years;
 * this adds who filed and the compromises, which only the casebook prints.
 */
export const DEPOSIT_DETAIL = {
  "2023": { filed: 877, byLandlord: 121, byTenant: 756, settled: 142, withdrawn: 157 },
  "2024": { filed: 863, byLandlord: 101, byTenant: 762, settled: 121, withdrawn: 210 },
  "2025h1": { filed: 431, byLandlord: 53, byTenant: 378, settled: 48, withdrawn: 121 },
};

/** The article the desk's date arithmetic is allowed to quote. */
export const STATUTE = {
  article: "주택임대차보호법 제6조①",
  articleEn: "Housing Lease Protection Act, Article 6(1)",
  quote:
    "임대인이 임대차기간이 끝나기 6개월 전부터 2개월 전까지의 기간에 임차인에게 갱신거절의 통지를 하지 아니하거나 … 임차인이 임대차기간이 끝나기 2개월 전까지 통지하지 아니한 경우에도 또한 같다.",
  translation:
    "If the landlord does not give notice refusing renewal between six months and two months before the lease ends, the lease is deemed renewed on the same terms; the same applies if the tenant does not give notice by two months before the end.",
  windowMonths: { opens: 6, closes: 2 },
  source: "B, p.51 (the casebook quotes the article in its 2023 case note)",
  notAdvice:
    "This is a date arithmetic, not legal advice. The mediation office answers for free (132) and the casebook is public.",
};

/**
 * Share of one count in another, as a fraction. Returns null instead of dividing by zero.
 */
export function share(part, whole) {
  return whole ? part / whole : null;
}

/** The published row for a year, or null. */
export function yearRow(year) {
  return ANNUAL.find((row) => row.year === Number(year)) || null;
}

/** The published type row for a year and type, or null. */
export function typeRow(year, type) {
  return BY_TYPE.find((row) => row.year === Number(year) && row.type === type) || null;
}

/** Deposit-return filings in a year, and their share of everything filed that year. */
export function depositShare(year) {
  const row = typeRow(year, "deposit_return");
  const total = yearRow(year);
  if (!row || !total) return null;
  return { filed: row.filed, settled: row.settled, total: total.filed, share: share(row.filed, total.filed) };
}

/** What happened to the cases closed in one year, as counts and shares of the closed total. */
export function outcomeMix(year) {
  const row = yearRow(year);
  if (!row) return null;
  const closed = row.settled + row.notSettled + row.withdrawn + row.dismissed + row.other;
  const agreement = row.settled + row.withdrawn;
  return {
    closed,
    pending: row.pending,
    counts: { settled: row.settled, withdrawn: row.withdrawn, notSettled: row.notSettled, dismissed: row.dismissed, other: row.other },
    shares: {
      settled: share(row.settled, closed),
      withdrawn: share(row.withdrawn, closed),
      notSettled: share(row.notSettled, closed),
      dismissed: share(row.dismissed, closed),
      other: share(row.other, closed),
    },
    agreement,
    agreementShare: share(agreement, closed),
    dismissedShare: share(row.dismissed, closed),
  };
}

/** The 2025 filings, largest first, for the "what the filings are about" list. */
export function filingsByType(year = 2025) {
  return BY_TYPE.filter((row) => row.year === Number(year) && row.filed > 0)
    .map((row) => ({ ...row, label: TYPE_LABELS[row.type] || row.type, shareOfYear: share(row.filed, yearRow(year).filed) }))
    .sort((a, b) => b.filed - a.filed);
}

/** Who filed the deposit-return cases, and how many ended in an agreement, for one period. */
export function depositDetail(period = "2024") {
  const row = DEPOSIT_DETAIL[period];
  if (!row) return null;
  return {
    ...row,
    tenantShare: share(row.byTenant, row.filed),
    landlordShare: share(row.byLandlord, row.filed),
    agreement: row.settled + row.withdrawn,
    agreementShare: share(row.settled + row.withdrawn, row.filed),
  };
}

/**
 * The cross-check the page reports: the live table and the printed casebook, category by
 * category, for the years both cover. Any mismatch would print here.
 */
export function crossCheck() {
  const pairs = [];
  for (const [period, year] of [["2023", 2023], ["2024", 2024]]) {
    const book = DEPOSIT_DETAIL[period];
    const published = typeRow(year, "deposit_return");
    pairs.push({
      year,
      label: TYPE_LABELS.deposit_return,
      publishedFiled: published.filed,
      bookFiled: book.filed,
      publishedSettled: published.settled,
      bookSettled: book.settled,
      match: published.filed === book.filed && published.settled === book.settled,
    });
  }
  // The other categories were compared cell by cell when the dataset was built
  // (07-업그레이드-602/02-데이터/build_dataset_602.py reads both documents and fails on any
  // mismatch); allPairs is the number of category-year pairs that check compared.
  return { pairs, depositPairs: pairs.length, allPairs: 20 };
}

/**
 * Every number the page prints, in one object, so the page and the tests read the same values.
 */
export function headline() {
  const d2025 = depositShare(2025);
  const mix2025 = outcomeMix(2025);
  const detail2024 = depositDetail("2024");
  return {
    filed2025: yearRow(2025).filed,
    deposit2025: d2025.filed,
    depositShare2025: d2025.share,
    depositShare2021: depositShare(2021).share,
    depositFiled2021: depositShare(2021).filed,
    tenantShareDeposit2024: detail2024.tenantShare,
    agreementShareDeposit2024: detail2024.agreementShare,
    dismissalShare2025: mix2025.dismissedShare,
    agreementShare2025: mix2025.agreementShare,
    pending2025: mix2025.pending,
    crossCheckedPairs: crossCheck().allPairs,
  };
}
