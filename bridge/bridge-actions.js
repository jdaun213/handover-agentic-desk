// The reads this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this site, the bridge loads it in a hidden frame on this site's origin, which has
// no page.
//
// Only the desk's public facts are shared here: the steps it explains, how it counts the
// dates, and where the landlord office is. A visitor's lease, letter and record are never
// in this file's reach: it does not import the page, which reads this browser's storage.
import { CHECKLIST, LANDLORD_PUBLIC } from "../js/desk.js";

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
