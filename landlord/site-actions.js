// Registers the landlord office's operations with the agent runtime. Only the names in
// agent-manifest.json actions.agentTools become model tools, called website_<name>.
import { App } from "./js/app.js";

/**
 * The office's three operations, each a wrapper around the page's own methods.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.policyAction());
    actions.register(SiteActions.slotsAction());
    actions.register(SiteActions.bookAction());
  }

  static policyAction() {
    return {
      name: "get_office_policy",
      description:
        "Read this office's published policy: when inspections happen, what can be deducted and on what evidence, and when and how the deposit is returned. Call it before answering any question about this office's rules. Changes nothing.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    };
  }

  static slotsAction() {
    return {
      name: "list_inspection_slots",
      description:
        "List the inspection slots for the last seven days of a lease: weekdays at 10:00 and 14:00, each marked taken or free. Give the lease end date as YYYY-MM-DD. Changes nothing. Call it before booking.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["handover"],
        properties: {
          handover: { type: "string", minLength: 10, maxLength: 10, description: "The lease end, YYYY-MM-DD." },
        },
      },
      execute: (args) => App.page.listSlots(args.handover),
    };
  }

  static bookAction() {
    return {
      name: "request_slot",
      description:
        "Book one inspection slot for a flat. The visitor confirms in the page's dialog before it runs. Give the lease end, the exact date and time of a slot from website_list_inspection_slots, and the flat. Returns a reference. This demo office has no server: the booking is kept in this browser.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["handover", "date", "time", "premises"],
        properties: {
          handover: { type: "string", minLength: 10, maxLength: 10, description: "The lease end, YYYY-MM-DD." },
          date: { type: "string", minLength: 10, maxLength: 10, description: "The slot's date, YYYY-MM-DD, from the list." },
          time: { type: "string", enum: ["10:00", "14:00"], description: "The slot's time, from the list." },
          premises: { type: "string", minLength: 1, maxLength: 80, description: "The flat, such as building and unit." },
        },
      },
      execute: (args) => App.page.book(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
