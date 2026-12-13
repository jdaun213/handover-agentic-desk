// The reads this office shares with other agent sites, through its action bridge.
// A tenant desk's assistant asks the office's agent; the office's agent may read these
// from a hidden frame on this origin. Only the published policy and the public slot list
// travel: never a booking, a tenant, or anything a visitor typed.
import { POLICY, inspectionSlots } from "../js/office.js";

class BridgeActions {
  /** Every site on the web: these reads return only what the public page shows. */
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.policyAction());
    actions.register(BridgeActions.slotsAction());
  }

  static policyAction() {
    return {
      name: "get_office_policy",
      description:
        "Read this office's published policy: inspection times, what can be deducted and on what evidence, and when the deposit is returned. Call it before answering a question about this office's rules.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => ({
        office: POLICY.name,
        building: POLICY.building,
        officeHours: POLICY.officeHours,
        phone: POLICY.phone,
        inspections: POLICY.inspections,
        deductions: POLICY.deductions,
        depositReturn: POLICY.depositReturn,
        note: POLICY.note,
      }),
    };
  }

  static slotsAction() {
    return {
      name: "list_inspection_slots",
      description:
        "List the inspection slots in the last seven days of a lease, weekdays at 10:00 and 14:00, computed from the lease end date. Changes nothing, and shares no booking.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["handover"],
        properties: {
          handover: { type: "string", minLength: 10, maxLength: 10, description: "The lease end, YYYY-MM-DD." },
        },
      },
      execute: (args) => inspectionSlots(args.handover),
    };
  }
}

export const registerActions = BridgeActions.registerActions;
