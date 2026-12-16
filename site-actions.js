// Registers the Handover desk's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps a method on App.page, so the assistant and the page's own buttons
// run the same code and the same checks. Refusals come back as {ok: false, reason,
// field}; a throw is reported to the agent as an unknown outcome.
import { App } from "./js/app.js";
import { CHECKLIST } from "./js/desk.js";
import { relativeDays } from "./js/desk.js";
import { noticePlan } from "./js/desk.js";

/**
 * Describes the desk's operations as actions the agents can call.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.stateAction());
    actions.register(SiteActions.setLeaseAction());
    actions.register(SiteActions.tickAction());
    actions.register(SiteActions.timelineAction());
    actions.register(SiteActions.noticeWindowAction());
    actions.register(SiteActions.letterAction());
    actions.register(SiteActions.recordAction());
  }

  /**
   * The read of everything on the page: lease, timeline, checklist, letter, record.
   *
   * :return: The action definition.
   */
  static stateAction() {
    return {
      name: "get_desk_state",
      description:
        "Read this page's actual state: today's date, the saved lease, the computed timeline, the eight checklist steps with what is ticked, the last letter, the record's entries, and the landlord office's address. Call it before answering anything about the visitor's dates, and again in each turn that needs the state: the visitor can change the page themselves. Changes nothing.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    };
  }

  /**
   * Save the lease the visitor gives.
   *
   * :return: The action definition.
   */
  static setLeaseAction() {
    return {
      name: "set_lease",
      description:
        "Save the visitor's lease on the page. Call it only when the visitor gives or corrects the lease (deposit, lease start, lease end, notice period). Dates are YYYY-MM-DD. The notice period and the return period come from the visitor's own contract: ask for them, do not assume a number. Returns the saved lease and the computed timeline, or ok false with the reason and the field to correct.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["deposit", "start", "end"],
        properties: {
          deposit: { type: "number", minimum: 1, maximum: 1000000000000, description: "The whole deposit, digits only, in the visitor's currency." },
          currency: { type: "string", enum: ["KRW", "USD", "EUR", "JPY", "GBP"], description: "Currency of the deposit. Default KRW." },
          start: { type: "string", minLength: 10, maxLength: 10, description: "Lease start, YYYY-MM-DD." },
          end: { type: "string", minLength: 10, maxLength: 10, description: "Lease end, YYYY-MM-DD." },
          noticeDays: { type: "integer", minimum: 0, maximum: 180, description: "Days of notice the contract requires. Default 30." },
          returnDays: { type: "integer", minimum: 0, maximum: 90, description: "Days after handover when the deposit is due back. Default 7." },
          unit: { type: "string", maxLength: 80, description: "The premises, such as a building and unit. Optional." },
          landlord: { type: "string", maxLength: 80, description: "The landlord or office named on the contract. Optional." },
        },
      },
      execute: (args) => App.page.setLease(args),
    };
  }

  /**
   * Tick or untick a checklist step.
   *
   * :return: The action definition.
   */
  static tickAction() {
    return {
      name: "set_checklist_item",
      description:
        "Tick or untick one move-out step on the page's checklist. Call it only when the visitor says they did a step or asks to mark one. Use an id from get_desk_state; never invent one. Returns the new count.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["id", "done"],
        properties: {
          id: { type: "string", enum: CHECKLIST.map((item) => item.id), description: "The step's id from get_desk_state." },
          done: { type: "boolean", description: "True to tick the step, false to untick it." },
        },
      },
      execute: (args) => App.page.setChecklistItem(args.id, args.done),
    };
  }

  /**
   * The timeline for a lease end and notice period, without changing the page.
   *
   * :return: The action definition.
   */
  static timelineAction() {
    return {
      name: "compute_timeline",
      description:
        "Work out the move-out dates for a lease end and a notice period without touching the page, for a question such as \"what if I leave a month later\". Give the saved lease's own dates when the visitor means their lease. Returns each step's date, how far away it is, and the deposit return date. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          end: { type: "string", minLength: 10, maxLength: 10, description: "Lease end to plan for, YYYY-MM-DD. Default: the saved lease." },
          noticeDays: { type: "integer", minimum: 0, maximum: 180, description: "Notice days to plan with. Default: the saved lease's." },
          returnDays: { type: "integer", minimum: 0, maximum: 90, description: "Days after handover the deposit is due. Default: the saved lease's." },
        },
      },
      execute: (args) => SiteActions.timeline(args),
    };
  }

  /**
   * Work out one timeline through the page's own functions.
   *
   * :param args: end, noticeDays, returnDays, all optional.
   * :return: { ok, rows, ... } or a refusal.
   */
  static timeline(args) {
    const page = App.page;
    const saved = page.state.lease;
    if (!saved) {
      return { ok: false, reason: "No lease is saved. Ask the visitor for the deposit and the lease dates, or save the lease first." };
    }
    // Plan with the arguments given, then put the saved lease back, so a question about
    // another date never changes the page.
    page.state.lease = {
      ...saved,
      end: args.end || saved.end,
      noticeDays: args.noticeDays === undefined ? saved.noticeDays : args.noticeDays,
      returnDays: args.returnDays === undefined ? saved.returnDays : args.returnDays,
    };
    try {
      const result = page.timeline();
      if (!result.ok) {
        return result;
      }
      return {
        ok: true,
        today: page.clock(),
        rows: result.rows.map((row) => ({
          key: row.key,
          label: row.label,
          date: row.date,
          dateLong: row.dateLong,
          when: relativeDays(row.daysAway),
        })),
        noticeDeadline: result.noticeDeadline,
        inspectionWindow: `${result.inspectionOpens} to ${result.inspectionCloses}`,
        depositReturnDate: result.returnDue,
        daysToEnd: result.daysToEnd,
      };
    } finally {
      page.state.lease = saved;
    }
  }

  /**
   * The statutory notice window next to the contract's own deadline.
   *
   * :return: The action definition.
   */
  static noticeWindowAction() {
    return {
      name: "get_notice_window",
      description:
        "Read the two deadlines that decide whether a lease renews by itself: the deadline the visitor's contract sets (lease end minus the notice days), and the window 주택임대차보호법 제6조① describes (six months to two months before the end, with the tenant's own notice due two months before). Give a lease end to ask about another date, or omit it for the saved lease. Returns both deadlines, which one binds, and how many days are left. Changes nothing, and gives no legal advice.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          end: { type: "string", minLength: 10, maxLength: 10, description: "Lease end to ask about, YYYY-MM-DD. Default: the saved lease." },
          noticeDays: { type: "integer", minimum: 0, maximum: 180, description: "Notice days in the contract. Default: the saved lease's." },
        },
      },
      execute: (args) => SiteActions.noticeWindow(args),
    };
  }

  /**
   * Work the notice window out through the page's own functions, without changing the page.
   *
   * :param args: end and noticeDays, both optional.
   * :return: The window, or a refusal.
   */
  static noticeWindow(args) {
    const page = App.page;
    const saved = page.state.lease;
    const end = (args && args.end) || (saved && saved.end);
    if (!end) {
      return { ok: false, reason: "No lease is saved. Ask the visitor for the lease end, or give one." };
    }
    const noticeDays = args && args.noticeDays !== undefined ? args.noticeDays : saved ? saved.noticeDays : 30;
    const plan = noticePlan({ end, noticeDays }, page.clock());
    if (!plan.ok) {
      return plan;
    }
    return {
      ok: true,
      today: page.clock(),
      leaseEnd: end,
      contractNoticeDays: noticeDays,
      contractDeadline: plan.contractDeadline,
      statuteWindow: `${plan.statutoryOpens} to ${plan.statutoryCloses}`,
      tenantNoticeDue: plan.statutoryCloses,
      bindingDeadline: plan.binding,
      daysLeft: plan.daysLeft,
      when: relativeDays(plan.daysLeft),
      contractLandsAfterStatute: plan.contractIsLater,
      gapDays: plan.gapDays,
      note: plan.contractIsLater
        ? `The contract's ${noticeDays}-day deadline (${plan.contractDeadline}) falls after the statutory window closes (${plan.statutoryCloses}). A later deadline is not a safer one: by then the lease may already have renewed.`
        : "The contract's deadline falls inside the statutory window, so it binds first.",
    };
  }

  /**
   * Draft the notice or the follow-up letter into the page's letter panel.
   *
   * :return: The action definition.
   */
  static letterAction() {
    return {
      name: "draft_letter",
      description:
        "Write the letter into the page's letter panel from the saved lease: the notice of lease end, or the follow-up after the deposit was due. Choose Korean or English, as the visitor wants. Returns the letter's text. The site never sends it: tell the visitor to read it, then send it the way their contract allows and keep the sent copy.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["lang"],
        properties: {
          lang: { type: "string", enum: ["ko", "en"], description: "ko for Korean, en for English." },
          kind: { type: "string", enum: ["notice", "followup"], description: "notice for the first letter, followup for the reminder after the return date. Default notice." },
        },
      },
      execute: (args) => App.page.draftLetter(args.lang, args.kind || "notice"),
    };
  }

  /**
   * Add a line to the hashed record.
   *
   * :return: The action definition.
   */
  static recordAction() {
    return {
      name: "record_evidence",
      description:
        "Add one line to the page's hashed record: what the landlord's office answered, or what was agreed on a call. Call it after the office replies, with its facts and not your summary of what they mean. Each line is hashed with the one before it in the visitor's browser. Returns the entry.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "label"],
        properties: {
          kind: { type: "string", minLength: 1, maxLength: 40, description: "A short kind, such as landlord_reply, note, or agreement." },
          label: { type: "string", minLength: 1, maxLength: 200, description: "One line saying what happened, such as the inspection slot the office offered." },
          detail: { type: "string", maxLength: 2000, description: "The detail in the office's own words, as far as it matters later." },
        },
      },
      execute: (args) => App.page.recordEvidence(args.kind, args.label, { text: args.detail || "" }),
    };
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
