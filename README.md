# Handover — the move-out deposit desk

**Live:** https://jdaun213.github.io/handover-agentic-desk/ · landlord office: https://jdaun213.github.io/handover-agentic-desk/landlord/

The desk's network file: https://jdaun213.github.io/handover-agentic-desk/handover.network.json · the office's: https://jdaun213.github.io/handover-agentic-desk/landlord/hanbit_office

Deployed on GitHub Pages from this repository (`main`, root, `.nojekyll` so `.well-known/` is served). To rebuild for this address:

```shell
python3 scripts/build_site.py --origin https://jdaun213.github.io/handover-agentic-desk --landlord same
node --test tests/desk.test.mjs
```

A static, open agentic website for renters getting a deposit back. It turns a lease into
a move-out plan (dates counted from the visitor's own end date), a notice letter in Korean
and English, a hashed record of what the landlord's office said, and — through the open
agentic web — a real question to the landlord's own agent on a second origin.

This folder is the deployable site. `landlord/` is the demo landlord office, which is its
own agentic website with its own network; it can be deployed on the same origin under
`/landlord/` or on its own origin.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `styles.css` | The desk's page. It works without the assistant. |
| `js/desk.js` | Pure logic: dates, money, the eight steps, the letters, the hash chain, the office's published policy. No DOM. |
| `js/app.js` | The page object `App.page`: state in this browser, rendering, and one method per operation. |
| `site-actions.js` | The six operations the agents may call, each wrapping `App.page`. |
| `handover.hocon.tmpl` → `handover.hocon` → `handover.network.json` | The agent network: `desk_assistant` (front), `handover_planner` (dates and letters), `landlord_liaison` (asks the office). The built JSON is what the runtime loads. |
| `agent-manifest.tmpl.json` → `agent-manifest.json` | Brand, network entry, default router (hosted Otari), allowed peers, the action list. |
| `bridge/bridge-actions.js` | The three **public** reads another site may make: the date rule, the checklist, the office. No visitor data. |
| `site.js` | Mounts the runtime, greets, and focuses the consent card. |
| `runtime/` | The challenge's browser runtime, copied unchanged. |
| `scripts/build_site.py` | Fills the landlord URL in, builds the network, patches `allowed_peers`. |
| `tests/desk.test.mjs` | 11 tests: the dates, the refusals, both letters, the hash chain, the actions, and a scripted-model run through the real runtime. |
| `landlord/` | Hanbit Housing Office: its own page, network (`office_assistant`), three actions, and its own bridge. |

## Build

The landlord office is named by its full network URL, so the build depends on where the
site is served. Node 22 is needed (the challenge's `build_network.mjs`).

```shell
# Local work: desk on :8080, office on :8081 (two origins, a real cross-origin call)
python3 scripts/build_site.py

# Deployed: office under /landlord/ on the same origin
python3 scripts/build_site.py --origin https://your.site/handover --landlord same

# Deployed: office on its own origin
python3 scripts/build_site.py --origin https://your.site --landlord https://office.your.site/hanbit_office
```

`--check` on the build script's own build reports conformance problems without writing
anything:

```shell
node <skill>/scripts/build_network.mjs handover.hocon --manifest agent-manifest.json --check
```

## Run and test

```shell
node <skill>/scripts/serve_site.mjs . --port 8080          # sends CORS on the public files
node <skill>/scripts/serve_site.mjs ./landlord --port 8081
node --test "tests/*.test.mjs"
```

`python3 -m http.server` serves the page but sends no CORS header, so another site cannot
call this one; use the challenge's `serve_site.mjs` when you want the peer call to work.

## Hosting

Static hosting only. Set these headers on the public bundle files, so another origin may
read them:

```
/agent-manifest.json        Access-Control-Allow-Origin: *
/handover.network.json      Access-Control-Allow-Origin: *
/agent-mcp.json             Access-Control-Allow-Origin: *
/.well-known/*              Access-Control-Allow-Origin: *
/bridge/*                   Access-Control-Allow-Origin: *
```

The network URL is the folder that holds `agent-manifest.json`, then the network name:
`https://your.site/handover/handover`, and the office's is
`https://your.site/handover/landlord/hanbit_office`.

## What the agents can do

| Action | Effect | What it touches |
| --- | --- | --- |
| `get_desk_state` | read | today, lease, timeline, checklist, letter, record, the office's address |
| `set_lease` | write | saves the lease in this browser, adds a record entry |
| `set_checklist_item` | write | ticks or unticks one of the eight steps |
| `compute_timeline` | read | dates for a lease end and notice period, without changing the page |
| `draft_letter` | write | writes the notice or follow-up letter into the page |
| `record_evidence` | write | adds a hashed line to the record |

The front agent delegates to `handover_planner` for dates and letters, and to
`landlord_liaison` for the office. The liaison reads the desk, asks the office's network
(consent card first), and records the answer.

## What the design deliberately does not do

- **No rule of law.** The notice and return periods come from the visitor's contract. The
  desk counts days and names the public office; it never says what a law requires.
- **No visitor data over the wire to the peer.** The request to the office carries the
  handover date and the flat label. The deposit, the name and any account stay here. The
  office's bridge shares only its published policy and the public slot list, and it never
  sees a booking made in someone else's browser.
- **No server, no account.** The lease, the letter and the record live in this browser's
  storage. Clearing the browser clears them; the record can be exported first.
- **`write` actions run without a dialog.** The spec asks the runtime to show a write
  before it runs; the challenge's runtime only asks for `irreversible` actions. This site
  has none on the tenant side (the office's `request_slot` is irreversible and does ask).

## Limits worth knowing

- The landlord office is a demo: its building, phone number and policy are fictional.
- The office's booking lives in the browser that made it, because a static site has no
  server to keep it.
- The AI provider must allow CORS from this origin (hosted Otari and OpenRouter do).
- The published network, including its instructions, is public by design.
