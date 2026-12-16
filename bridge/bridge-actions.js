// The reads this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this site, the bridge loads it in a hidden frame on this site's origin, which has
// no page.
//
// Only the desk's public facts are shared here: the steps it explains, how it counts the
// dates, and where the landlord office is. A visitor's lease, letter and record are never
// in this file's reach: it does not import the page, which reads this browser's storage.
import { CHECKLIST, LANDLORD_PUBLIC } from "../js/desk.js";
import { statuteNoticeWindow } from "../js/desk.js";

/**
 * Shares the desk's public facts with any calling agent site.
 */
class BridgeActions {
  /**
   * Every site on the web: these reads return only what the public page shows.
   */
  static EVERY_SITE = ["*"];

  /**
   * Register the shared reads.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.computeRuleAction());
    actions.register(BridgeActions.checklistAction());
    actions.register(BridgeActions.partnerAction());
    actions.register(BridgeActions.statuteWindowAction());
  }

  /**
   * The calendar service: any site on the web may ask this desk for the notice window that
   * 주택임대차보호법 제6조① draws, for any lease end it names.
   *
   * A caller sends a date, never a visitor's lease, and gets a date back. It is the piece of
   * this site most likely to be useful to somebody else's page, so it is published here as
   * a plain read with no state attached.
   *
   * :return: The action definition.
   */
  static statuteWindowAction() {
    return {
      name: "get_statute_notice_window",
      description:
        "Give a lease end date and read the notice window 주택임대차보호법 제6조① describes: the date six months before the end when the window opens, the date two months before the end when the tenant's notice falls due, and both dates in words. Use it when a caller needs to know whether a move-out notice is still in time. The caller sends only a date; nothing about this site's visitor is read or returned.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {
          end: { type: "string", minLength: 10, maxLength: 10, description: "The lease end date, YYYY-MM-DD." },
        },
        required: ["end"],
        additionalProperties: false,
      },
      execute: (args) => {
        const window = statuteNoticeWindow(String((args && args.end) || ""));
        if (!window.ok) {
          return { ok: false, reason: window.reason };
        }
        return {
          ok: true,
          leaseEnd: window.end,
          windowOpens: window.opens,
          windowOpensText: window.opensLong,
          tenantNoticeDue: window.closes,
          tenantNoticeDueText: window.closesLong,
          monthsBeforeEnd: { opens: window.monthsOpen, closes: window.monthsClose },
          rule: "주택임대차보호법 제6조①",
          caveat: "Date arithmetic only. The contract and the housing dispute mediation office decide what applies.",
        };
      },
    };
  }

  /**
   * Describe the rule the desk counts dates with.
   *
   * :return: The action definition.
   */
  static computeRuleAction() {
    return {
      name: "get_timeline_rule",
      description:
        "Read how this desk counts a move-out: the notice deadline (lease end minus the notice days the contract sets), the inspection window (the last seven days before the end), and the deposit return date (end plus the return days). Use it to answer a caller's question about which date comes first, and to tell the caller that the notice period comes from the contract, not from this desk.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => ({
        noticeDeadline: "lease end minus the notice days in the contract",
        inspectionWindow: "the last seven days before the lease ends",
        meters: "the day before the lease ends",
        handover: "the lease end",
        depositReturn: "lease end plus the return days in the contract",
        caveat: "This desk counts days. The contract and the housing dispute mediation office decide what the rule is.",
      }),
    };
  }

  /**
   * Describe the eight move-out steps this desk explains.
   *
   * :return: The action definition.
   */
  static checklistAction() {
    return {
      name: "get_checklist",
      description:
        "Read the eight move-out steps this desk publishes, in order, each with why it matters. Use it when a caller asks what has to happen before a deposit comes back.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => ({
        steps: CHECKLIST.map((item, index) => ({ order: index + 1, id: item.id, title: item.title, why: item.why, link: item.link?.href || null })),
      }),
    };
  }

  /**
   * Describe the landlord office this desk asks.
   *
   * :return: The action definition.
   */
  static partnerAction() {
    return {
      name: "get_partner_office",
      description:
        "Read which landlord office this desk can ask, what it publishes, and its address, so a caller can name it or send its visitor there.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => ({
        partner: LANDLORD_PUBLIC.name,
        building: LANDLORD_PUBLIC.building,
        officeHours: LANDLORD_PUBLIC.officeHours,
        note: "A demo landlord on its own origin, with its own agent network.",
      }),
    };
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
