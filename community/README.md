# Community tools

Two pieces of this submission are built to be used by other people's agentic sites, not only
by this one. They are plain ES modules with no dependencies, they run in any current browser
and in Node, and each ships with the tests that define its behaviour.

| Folder | What it is | Why another builder would take it |
| --- | --- | --- |
| [`consent-kit/`](consent-kit/) | Builds a cross-site agent request from a field allowlist, audits it, and prints the one sentence a consent card needs. | Most cross-site calls forward whatever object is at hand. This makes the allowlist the only route in, and refuses a payload that looks like a deposit, an account, a name or a contact. |
| [`agentic-conformance/`](agentic-conformance/) | A CLI that checks a deployed agentic site from the outside: network file, its shape, CORS, runtime, manifest, interface. | A local build that passes says nothing about the deployed URL. Run it against the public address before submitting, and against any site you are about to call. |

Both are used in this repository: the desk builds its request to the landlord's office with
`consent-kit` and prints the exact payload on the page, and the deployment was checked with
`agentic-conformance` against the live address.

```shell
node community/agentic-conformance/check_site.mjs https://jdaun213.github.io/handover-agentic-desk
```
