# consent-kit

A cross-site agent call should carry the least data that can do the job, and the visitor should
be able to read what is going to leave the page before it leaves. `consent-kit` makes both of
those the default: a request is built from a field allowlist, audited, and described in one
sentence.

No dependencies, no DOM, no network. Plain ES modules; works in a page, a worker, a bridge and
a test.

## Use it

```js
import { createRequest, describeRequest, previewJSON } from "./consent-kit.js";

const { ok, request, audit } = createRequest({
  host: "Hanbit Housing Office",
  action: "inspection_and_return_plan",
  purpose: "Book the move-out inspection and learn the return date.",
  source: visitorLease,             // whatever the page already holds
  allowlist: ["moveOutDate", "premises", "question"],
});

if (!ok) throw new Error(audit.violations.map((v) => `${v.rule}: ${v.detail}`).join(", "));

console.log(describeRequest(request));
// Send “inspection_and_return_plan” to Hanbit Housing Office?
// It carries moveOutDate, premises, question. Nothing else leaves this page.

console.log(previewJSON(request.payload));   // exactly what the card shows
```

## What the audit refuses

| Rule | When |
| --- | --- |
| `host`, `action` | The request does not say where it goes or what it asks. |
| `not_allowlisted` | The payload carries a field the allowlist does not name. |
| `sensitive_field` | A field name contains a hint from `SENSITIVE_HINTS` — `deposit`, `account`, `card`, `resident`, `rrn`, `phone`, `email`, `address`, `birth`, `name`, `passport`, `token`, `password`, `secret`, `iban`. |
| `shape` | The request is not an object. |

The sensitive-name rule is deliberately blunt, because a false refusal costs a developer five
minutes and a leaked deposit costs the visitor the reason they came. When a name that looks
sensitive is intended — `siteName`, say — declare it and it is recorded on the request itself,
so the consent card and the audit show the exception rather than hiding it:

```js
createRequest({ ..., allowlist: ["siteName"], sensitiveExceptions: ["siteName"] });
```

## Try it

`demo.html` is a page with a fake visitor record and three allowlists. Open it directly in a
browser — nothing is loaded from anywhere — and press the buttons to see the payload, the
sentence and the refusal.

```shell
# or run its tests
node --test tests/consent-kit.test.mjs
```

## Where it is used here

`js/app.js` builds the desk's request to the landlord's office with this module
(`partnerRequest`), and the page prints the resulting payload under **What leaves this page**,
so the same code that sends the request also shows it.

MIT-licensed with the rest of this repository.
