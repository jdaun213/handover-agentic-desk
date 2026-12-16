# agentic-conformance

A local build passing tells you nothing about the address a judge will open. This checks the
deployed site from the outside, over HTTP, the way another agent site would reach it.

```shell
node community/agentic-conformance/check_site.mjs https://jdaun213.github.io/handover-agentic-desk
node community/agentic-conformance/check_site.mjs <origin> --json > report.json
```

Exit code `0` when every required check passes, `1` when one fails, `2` on a usage error, so it
drops into CI as it is. No dependencies; Node 18 or newer.

## The checks

| Check | Required | What it means |
| --- | --- | --- |
| `site_reachable` | yes | The address answers with a 2xx and reads as a page. |
| `https` | no (warn) | Served over HTTPS, so a browser on another origin may call it. |
| `network_url_found` | yes | The page names a public `*.network.json` — via `<link>`, a `data-*-network` attribute, or a plain reference. |
| `network_fetchable` | yes | That file is readable without a login. |
| `network_json` | yes | It parses as JSON. |
| `network_shape` | yes | It describes agents (`agents`, `tools` or `networks`) with names and a description or function. |
| `network_cors` | yes | It returns `access-control-allow-origin`; without it no other site can read the network, and "open" is only a word. |
| `runtime_present` | yes | A `runtime/` directory sits beside the network file. |
| `manifest_present` | no (warn) | `agent-manifest.json` exists at the root. |
| `interface_present` | yes | The page has a form, a chat slot or a textarea. |

`specMap()` in the module returns the same table as data, with the requirement each check stands
for, so a report can say *which* requirement failed rather than only which check did.

## Read a failure honestly

A check fails only on what it can see from outside. `network_cors` failing is decisive: the
file is there, but a browser on another origin will refuse to read it. `interface_present`
warning is weak — a page can have a perfectly good interface a regular expression does not
recognise.

## Fixtures and tests

The tests inject a fake `fetch` and state every response, so they run offline and prove the
tool's judgement rather than a site's availability:

```shell
node --test tests/conformance.test.mjs
```

MIT-licensed with the rest of this repository.
