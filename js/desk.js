// Pure move-out logic for Handover: dates, money, the letter, and the evidence chain.
//
// No DOM here. The page (js/app.js) renders it, site-actions.js exposes it to the
// agents, and bridge-actions.js shares the public facts with other agent sites.

/** The lease fields, with the defaults a new visitor sees before entering anything. */
export const DEFAULT_LEASE = {
  deposit: 120000000,
  currency: "KRW",
  start: "",
  end: "",
  noticeDays: 30,
  returnDays: 7,
  unit: "",
  landlord: "",
};

/** Currencies the desk formats. */
export const CURRENCIES = ["KRW", "USD", "EUR", "JPY", "GBP"];

/**
 * The move-out checklist. Each step says what to do, why it matters, and where the
 * official guidance is. The site never claims a step is legally required: the wording
 * points at the contract and at the public office, not at this site's reading of a law.
 */
export const CHECKLIST = [
  {
    id: "contract",
    title: "Read the notice clause in your contract",
    why: "The date you must tell the other side you are leaving comes from your own contract, not from a rule of thumb. Find the clause, note the number of days, and keep the page.",
    link: { label: "주택임대차분쟁조정위원회 (housing dispute mediation, Korea)", href: "https://www.adr.go.kr" },
  },
  {
    id: "notice",
    title: "Send your notice in writing before the deadline",
    why: "A message that leaves a record beats a phone call. This desk drafts the letter from your own dates; send it the way your contract allows and keep the sent copy.",
    link: { label: "정부24 (Korean government services)", href: "https://www.gov.kr" },
  },
  {
    id: "inspection",
    title: "Agree who inspects, and when",
    why: "Deductions get argued about when nobody looked together. Ask the other side for a slot in the last week and put the agreed time in the record below.",
    link: null,
  },
  {
    id: "condition",
    title: "Photograph the place and read the meters on the handover day",
    why: "Dated photos of walls, appliances and meter readings answer most deduction questions later. Keep them with the record you export from this page.",
    link: null,
  },
  {
    id: "breakdown",
    title: "Ask for the deduction breakdown in writing",
    why: "A single number is hard to answer. Ask what each deduction is for, with the amount and the reason, before you hand over the keys.",
    link: null,
  },
  {
    id: "account",
    title: "Agree the return date and the account, in writing",
    why: "Who pays, by when, to which account. Write the answer down while both sides are still talking.",
    link: null,
  },
  {
    id: "received",
    title: "Confirm the deposit arrived and keep the bank record",
    why: "The statement line is the proof. Save it beside the record of what the other side said.",
    link: null,
  },
  {
    id: "late",
    title: "If the date passes, send the follow-up letter",
    why: "A dated follow-up changes a conversation into a record. This desk generates that letter too, and the mediation office above answers questions for free.",
    link: { label: "대한법률구조공단 (free legal aid, Korea, 132)", href: "https://www.klac.or.kr" },
  },
];

/**
 * Convert a date the site accepts, "YYYY-MM-DD", into a UTC day number.
 *
 * :param value: A date string.
 * :return: { ok: true, day } with the day number, or { ok: false, reason }.
 */
export function parseDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || "").trim());
  if (!match) {
    return { ok: false, reason: "Enter the date as YYYY-MM-DD." };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = Number(match[3]);
  const stamp = Date.UTC(year, month - 1, date);
  const back = new Date(stamp);
  if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1 || back.getUTCDate() !== date) {
    return { ok: false, reason: "That date does not exist in the calendar." };
  }
  return { ok: true, day: Math.round(stamp / 86400000), year, month, date };
}

/**
 * Turn a day number back into "YYYY-MM-DD".
 *
 * :param day: Days since 1970-01-01, UTC.
 * :return: The date string.
 */
export function dayToISO(day) {
  return new Date(day * 86400000).toISOString().slice(0, 10);
}

/**
 * Move a date back by whole calendar months, keeping its day where the month allows.
 *
 * August 31 minus six months is the end of February, not March 3.
 *
 * :param iso: A date string.
 * :param months: Whole months to subtract.
 * :return: { ok: true, iso } or { ok: false, reason }.
 */
export function shiftMonthsBack(iso, months) {
  const parsed = parseDay(iso);
  if (!parsed.ok) {
    return { ok: false, reason: parsed.reason };
  }
  const fromStart = parsed.year * 12 + (parsed.month - 1) - Number(months);
  const year = Math.floor(fromStart / 12);
  const month = fromStart - year * 12 + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(parsed.date, lastDay);
  return { ok: true, iso: dayToISO(Math.round(Date.UTC(year, month - 1, day) / 86400000)) };
}

/**
 * The notice window 주택임대차보호법 제6조① describes, counted back from the lease end.
 *
 * The article reprinted in the Legal Aid Corporation's 2025 casebook (p.51) says the
 * landlord's refusal has to come "임대차기간이 끝나기 6개월 전부터 2개월 전까지", and that
 * the same deemed-renewal follows if the tenant "임대차기간이 끝나기 2개월 전까지" does not
 * give notice. The desk shows both ends of that window and never decides for the visitor.
 *
 * :param endISO: The lease end date.
 * :return: { ok, opens, closes, opensLong, closesLong } or a refusal.
 */
export function statuteNoticeWindow(endISO) {
  const opens = shiftMonthsBack(endISO, 6);
  const closes = shiftMonthsBack(endISO, 2);
  if (!opens.ok || !closes.ok) {
    return { ok: false, reason: opens.ok ? closes.reason : opens.reason };
  }
  return {
    ok: true,
    end: endISO,
    opens: opens.iso,
    closes: closes.iso,
    opensLong: longDate(opens.iso),
    closesLong: longDate(closes.iso),
    monthsOpen: 6,
    monthsClose: 2,
  };
}

/**
 * Put the visitor's own notice period next to the statutory window.
 *
 * A contract that says "30 days" produces a deadline later than the statutory close, and a
 * later deadline is not a safer one: by then the lease may already have renewed itself.
 *
 * :param lease: A lease that passed checkLease.
 * :param todayISO: Today as "YYYY-MM-DD".
 * :return: { ok, contractDeadline, statutoryCloses, binding, daysLeft, contractIsLater, ... }.
 */
export function noticePlan(lease, todayISO) {
  const today = parseDay(todayISO);
  const end = parseDay(lease.end);
  if (!today.ok || !end.ok) {
    return { ok: false, reason: "Save your lease first: the notice window is counted from its end date." };
  }
  const window = statuteNoticeWindow(lease.end);
  if (!window.ok) {
    return window;
  }
  const contractDeadline = dayToISO(end.day - lease.noticeDays);
  const contractDay = parseDay(contractDeadline).day;
  const closesDay = parseDay(window.closes).day;
  const binding = contractDay <= closesDay ? contractDeadline : window.closes;
  const bindingDay = Math.min(contractDay, closesDay);
  // A lease shorter than six months has a window that opens before it began, so the two
  // deadlines cannot be read the same way. Say so instead of printing a date outside the term.
  const start = lease.start ? parseDay(lease.start) : { ok: false };
  const shortLease = start.ok ? end.day - start.day < 183 : false;
  return {
    ok: true,
    contractDeadline,
    contractDeadlineLong: longDate(contractDeadline),
    statutoryOpens: window.opens,
    statutoryOpenedLong: window.opensLong,
    statutoryCloses: window.closes,
    statutoryClosesLong: window.closesLong,
    binding,
    bindingLong: longDate(binding),
    daysLeft: bindingDay - today.day,
    contractIsLater: contractDay > closesDay,
    shortLease,
    gapDays: contractDay - closesDay,
    endLong: longDate(lease.end),
  };
}

/**
 * Give a date the way a person reads it, with its weekday.
 *
 * :param iso: A date string.
 * :return: Text such as "Sat, Feb 28, 2027".
 */
export function longDate(iso) {
  const parsed = parseDay(iso);
  if (!parsed.ok) {
    return iso;
  }
  return new Date(parsed.day * 86400000).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Give a date the way a Korean letter writes it.
 *
 * :param iso: A date string.
 * :return: Text such as "2027년 2월 28일 (일)".
 */
export function koreanDate(iso) {
  const parsed = parseDay(iso);
  if (!parsed.ok) {
    return iso;
  }
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  const day = new Date(parsed.day * 86400000);
  return `${parsed.year}년 ${parsed.month}월 ${parsed.date}일 (${weekdays[day.getUTCDay()]})`;
}

/**
 * Format an amount the way the visitor entered its currency.
 *
 * :param amount: A number of whole currency units.
 * :param currency: An ISO currency code from CURRENCIES.
 * :return: Text such as "₩120,000,000".
 */
export function formatMoney(amount, currency) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "KRW",
      maximumFractionDigits: 0,
    }).format(Number(amount));
  } catch {
    return `${Number(amount).toLocaleString("en-US")} ${currency || ""}`.trim();
  }
}

/**
 * Check a lease before anything is written. Refuses by returning, never by throwing.
 *
 * :param input: The lease fields from the form or from an agent.
 * :return: { ok: true, lease } with normalised values, or { ok: false, reason, field }.
 */
export function checkLease(input) {
  const lease = {
    deposit: Number(input.deposit),
    currency: String(input.currency || "KRW").toUpperCase(),
    start: String(input.start || "").trim(),
    end: String(input.end || "").trim(),
    noticeDays: Number(input.noticeDays === undefined || input.noticeDays === "" ? 30 : input.noticeDays),
    returnDays: Number(input.returnDays === undefined || input.returnDays === "" ? 7 : input.returnDays),
    unit: String(input.unit || "").trim().slice(0, 80),
    landlord: String(input.landlord || "").trim().slice(0, 80),
  };
  if (!Number.isFinite(lease.deposit) || lease.deposit <= 0) {
    return { ok: false, field: "deposit", reason: "The deposit must be a number greater than zero." };
  }
  if (lease.deposit > 1000000000000) {
    return { ok: false, field: "deposit", reason: "That deposit is larger than this desk accepts (1 trillion)." };
  }
  if (!CURRENCIES.includes(lease.currency)) {
    return { ok: false, field: "currency", reason: `Use one of: ${CURRENCIES.join(", ")}.` };
  }
  const start = parseDay(lease.start);
  if (!start.ok) {
    return { ok: false, field: "start", reason: `The lease start: ${start.reason}` };
  }
  const end = parseDay(lease.end);
  if (!end.ok) {
    return { ok: false, field: "end", reason: `The lease end: ${end.reason}` };
  }
  if (end.day <= start.day) {
    return { ok: false, field: "end", reason: "The lease end must be after its start." };
  }
  if (end.day - start.day < 30) {
    return { ok: false, field: "end", reason: "That lease is shorter than a month. Check the dates." };
  }
  if (!Number.isInteger(lease.noticeDays) || lease.noticeDays < 0 || lease.noticeDays > 180) {
    return { ok: false, field: "noticeDays", reason: "The notice period must be a whole number of days from 0 to 180." };
  }
  if (!Number.isInteger(lease.returnDays) || lease.returnDays < 0 || lease.returnDays > 90) {
    return { ok: false, field: "returnDays", reason: "The return period must be a whole number of days from 0 to 90." };
  }
  return { ok: true, lease };
}

/**
 * Build the dates a move-out runs on, from the lease and today's date.
 *
 * :param lease: A lease that passed checkLease.
 * :param todayISO: Today as "YYYY-MM-DD".
 * :return: { rows, noticeDeadline, inspectionOpens, returnDue, daysToEnd, moving }.
 */
export function computeTimeline(lease, todayISO) {
  const today = parseDay(todayISO);
  const start = parseDay(lease.start);
  const end = parseDay(lease.end);
  if (!end.ok) {
    return { ok: false, reason: "Save your lease first: the timeline is built from its dates." };
  }
  if (!today.ok) {
    return { ok: false, reason: "Today's date could not be read." };
  }
  const endDay = end.day;
  const noticeDeadline = endDay - lease.noticeDays;
  const inspectionOpens = endDay - 7;
  const returnDue = endDay + lease.returnDays;
  const rows = [
    {
      key: "notice",
      date: dayToISO(noticeDeadline),
      label: "Last day to give notice",
      note: `${lease.noticeDays} days before the lease ends, as your contract sets it. After this date the contract may renew for another term by itself.`,
    },
    {
      key: "ask",
      date: dayToISO(endDay - 14),
      label: "Ask the other side about the inspection",
      note: "Two weeks out is early enough to agree a time and late enough that they know their schedule.",
    },
    {
      key: "inspection",
      date: dayToISO(inspectionOpens),
      label: "Inspection window opens",
      note: `The last week: ${longDate(dayToISO(inspectionOpens))} to ${longDate(dayToISO(endDay - 1))}.`,
    },
    {
      key: "meters",
      date: dayToISO(endDay - 1),
      label: "Read the meters and photograph the place",
      note: "Do it before the keys change hands, with the date visible.",
    },
    {
      key: "handover",
      date: dayToISO(endDay),
      label: "Handover day: keys back",
      note: `Lease end${lease.unit ? ` for ${lease.unit}` : ""}.`,
    },
    {
      key: "return",
      date: dayToISO(returnDue),
      label: "Deposit return date",
      note: `${lease.returnDays} days after handover, as your contract or the other side's policy sets it: ${formatMoney(lease.deposit, lease.currency)}.`,
    },
    {
      key: "followup",
      date: dayToISO(returnDue + 7),
      label: "If it has not arrived: send the follow-up",
      note: "One week after the return date, a dated letter turns the conversation into a record.",
    },
  ];
  for (const row of rows) {
    const day = parseDay(row.date);
    row.daysAway = day.ok ? day.day - today.day : 0;
    row.dateLong = longDate(row.date);
  }
  if (start.ok) {
    rows.unshift({
      key: "today",
      date: todayISO,
      label: "Today",
      note: "Every date below is counted from your lease, not from a template.",
      daysAway: 0,
      dateLong: longDate(todayISO),
    });
  }
  return {
    ok: true,
    rows,
    today: todayISO,
    noticeDeadline: dayToISO(noticeDeadline),
    inspectionOpens: dayToISO(inspectionOpens),
    inspectionCloses: dayToISO(endDay - 1),
    returnDue: dayToISO(returnDue),
    daysToEnd: endDay - today.day,
  };
}

/**
 * Describe how far away a date is, in words the page and the agent can both use.
 *
 * :param daysAway: Days from today; negative means it has passed.
 * :return: Text such as "in 42 days" or "6 days ago".
 */
export function relativeDays(daysAway) {
  if (daysAway === 0) return "today";
  if (daysAway === 1) return "tomorrow";
  if (daysAway === -1) return "yesterday";
  if (daysAway > 1) return `in ${daysAway} days`;
  return `${Math.abs(daysAway)} days ago`;
}

/**
 * Write the letter from the lease and the timeline. Every value comes from what the
 * visitor entered; nothing about the law is asserted.
 *
 * :param options: { lease, timeline, todayISO, lang, kind }.
 * :return: The letter as plain text.
 */
export function letterText({ lease, timeline, todayISO, lang = "ko", kind = "notice" }) {
  const deposit = formatMoney(lease.deposit, lease.currency);
  const unit = lease.unit || (lang === "ko" ? "임차 목적물" : "the rented premises");
  const landlord = lease.landlord || (lang === "ko" ? "임대인" : "the landlord");
  const followup = kind === "followup";
  if (lang === "en") {
    const lines = [
      followup ? "FOLLOW-UP: REQUEST FOR THE RETURN OF THE DEPOSIT" : "NOTICE OF LEASE END AND REQUEST FOR THE DEPOSIT",
      "",
      `To: ${landlord}`,
      `Premises: ${unit}`,
      `Deposit: ${deposit}`,
      `Lease period: ${lease.start} to ${lease.end}`,
      "",
      followup
        ? `1. The lease ended on ${timeline.rows.find((r) => r.key === "handover").dateLong} and the keys were handed back.`
        : `1. This letter gives notice that I will not renew the lease and that it ends on ${timeline.rows.find((r) => r.key === "handover").dateLong}.`,
      followup
        ? `2. The deposit of ${deposit} was due back by ${timeline.rows.find((r) => r.key === "return").dateLong} and has not arrived.`
        : `2. I would like to agree an inspection between ${timeline.rows.find((r) => r.key === "inspection").dateLong} and ${longDate(timeline.inspectionCloses)}.`,
      followup
        ? "3. Please return the deposit, or send the itemised deductions with the amount and the reason for each, in writing."
        : `3. Please return the deposit of ${deposit} by ${timeline.rows.find((r) => r.key === "return").dateLong}.`,
      followup
        ? "4. If part of the deposit is kept, please send the itemised deductions with the amount and the reason for each."
        : "4. If anything is deducted, please send the itemised deductions with the amount and the reason for each, before the keys are handed over.",
      "",
      `Date: ${longDate(todayISO)}`,
      "",
      "This letter is a template filled in from the details entered on the Handover desk. It is not legal advice.",
    ];
    return lines.join("\n");
  }
  const lines = [
    followup ? "임대차 보증금 반환 촉구서" : "임대차 계약 종료 통지 및 보증금 반환 요청서",
    "",
    `수신: ${landlord}`,
    `목적물: ${unit}`,
    `보증금: ${deposit}`,
    `임대차 기간: ${lease.start} ~ ${lease.end}`,
    "",
    followup
      ? `1. 위 임대차계약은 ${koreanDate(timeline.rows.find((r) => r.key === "handover").date)}에 기간이 만료되었고, 열쇠는 같은 날 인도되었습니다.`
      : `1. 본 서면으로 계약을 갱신하지 아니하고 ${koreanDate(timeline.rows.find((r) => r.key === "handover").date)}에 기간이 만료됨을 통지합니다.`,
    followup
      ? `2. 보증금 ${deposit}의 반환기일은 ${koreanDate(timeline.rows.find((r) => r.key === "return").date)}이었으나 아직 반환받지 못하였습니다.`
      : `2. 점검 일정은 ${koreanDate(timeline.rows.find((r) => r.key === "inspection").date)}부터 ${koreanDate(timeline.inspectionCloses)} 사이에서 협의하고자 합니다.`,
    followup
      ? "3. 보증금을 반환하여 주시고, 일부를 공제하는 경우에는 항목별 금액과 사유를 서면으로 함께 보내주시기 바랍니다."
      : `3. 보증금 ${deposit}은 ${koreanDate(timeline.rows.find((r) => r.key === "return").date)}까지 반환하여 주시기 바랍니다.`,
    followup
      ? "4. 연락은 아래 작성자에게 주시기 바랍니다."
      : "4. 공제할 항목이 있는 경우에는 열쇠 인도 전에 항목별 금액과 사유를 서면으로 알려 주시기 바랍니다.",
    "",
    `작성일: ${koreanDate(todayISO)}`,
    "",
    "이 문서는 Handover 데스크에 입력한 내용으로 자동 작성된 서식입니다. 법률 자문이 아닙니다.",
  ];
  return lines.join("\n");
}

/**
 * Hash one evidence entry, so a later change to the record shows up.
 *
 * :param previous: The previous entry's hash, or "" for the first entry.
 * :param entry: { at, kind, label, detail }.
 * :return: A promise of the hex SHA-256 digest.
 */
export async function hashEntry(previous, entry) {
  const body = JSON.stringify([previous, entry.at, entry.kind, entry.label, entry.detail]);
  const bytes = new TextEncoder().encode(body);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Recompute the chain and find the first entry that no longer matches.
 *
 * :param entries: The stored entries, in order.
 * :return: { ok, count, brokenAt }.
 */
export async function verifyChain(entries) {
  let previous = "";
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const expected = await hashEntry(previous, entry);
    if (expected !== entry.hash || entry.prev !== previous) {
      return { ok: false, count: entries.length, brokenAt: index + 1 };
    }
    previous = entry.hash;
  }
  return { ok: true, count: entries.length, brokenAt: 0 };
}

/**
 * The public facts the landlord's office publishes. Its own page and its own agent read
 * these; nothing here is personal.
 */
export const LANDLORD_PUBLIC = {
  name: "Hanbit Housing Office",
  building: "Hanbit Villa, 12 Haebaragi-ro, Changwon (demo building)",
  officeHours: "Mon to Fri, 10:00 to 17:00",
  phone: "+82 55 000 0000 (demo number)",
  inspectionPolicy:
    "Inspections are held in the last seven days of the lease, in two-hour slots on weekdays. The office and the tenant attend together; nothing is deducted at the inspection itself.",
  deductionPolicy:
    "Cleaning is a flat 80,000 KRW, charged only if the flat is not left clean. Damage is charged at the repair invoice, with the invoice attached. Normal wear is not charged.",
  returnPolicy:
    "The deposit is returned by bank transfer within 7 days of the keys being handed back, with the itemised deductions sent in writing first.",
};
