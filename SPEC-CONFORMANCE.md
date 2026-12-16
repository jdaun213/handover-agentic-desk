# Spec conformance — requirement by requirement

The challenge asks for a working open agentic website that conforms to the worldwide agentic
web MVP spec (`https://github.com/cognizant-ai-labs/agentic-web`, as of the start of the
submission period). This file maps each requirement to where it is implemented and how it can be
checked from outside — the last part is what `community/agentic-conformance/check_site.mjs`
automates.

| Requirement (challenge text) | Where | How to check it |
| --- | --- | --- |
| Publicly accessible site | GitHub Pages, `main`, root | `check_site.mjs` → `site_reachable` |
| A publicly accessible conforming `.json` describing an agent network and its capabilities | `handover.network.json` (built from `handover.hocon.tmpl`; 3 agents, 7 site actions) | `check_site.mjs` → `network_url_found`, `network_fetchable`, `network_json`, `network_shape` |
| Another origin may read it | GitHub Pages sends `Access-Control-Allow-Origin: *`; verified on the live URL | `check_site.mjs` → `network_cors` |
| A runtime that can run the network in the browser | `runtime/` (the challenge's runtime, unmodified) | `check_site.mjs` → `runtime_present` |
| An interface for users or agents to interact with the network | `index.html` (lease form, timeline, checklist, letter, record, assistant), `landlord/` | `check_site.mjs` → `interface_present` |
| Optional interface to configure LLMs and keys | `data-ns-slot="settings"` in the assistant panel (runtime settings) | open the page → ⚙ settings |
| The network can interact with the site, optionally with other agentic sites, and/or be called by them | 7 site actions wrap the page's own methods; the liaison calls the peer office's network; `bridge/action-bridge.html` publishes public reads to any origin | `node --test tests/*.test.mjs` (actions registered + local-only); the bridge read `get_statute_notice_window` |
| A text description explaining features and functionality | `03-문서/project-description-en.md` (pasted into the submission) | — |
| A video under two minutes, in a browser, entrant explaining (not AI-generated) | `03-문서/demo-script-en.md` — recorded by the entrant | the rules require it on YouTube, public |
| One or more screenshots | `01-작품/스크린샷/` (10) | — |
| Optional: Otari email + feedback | `03-문서/submission-checklist.md` step 3 | — |
| Optional but encouraged: tools or services shared with the community | `community/consent-kit/`, `community/agentic-conformance/`, bridge read `get_statute_notice_window` | `node --test tests/consent-kit.test.mjs tests/conformance.test.mjs` |
| Runs consistently in a current browser | No framework, no build step for the page; ES modules + Web Crypto; works with the assistant failing to load | open the page with the network blocked |

## Local build checks

```shell
cd 02-소스/handover
node --test "tests/*.test.mjs"                       # 55 pass
node <skill>/scripts/build_network.mjs handover.hocon --manifest agent-manifest.json --check
node community/agentic-conformance/check_site.mjs https://jdaun213.github.io/handover-agentic-desk
```

The middle command is the challenge's own validator: it fails on a leftover placeholder, a demo
mode, a tool that is not in `agent-manifest.json`, an invalid partner URL or an invalid peer
policy. The third is ours, and checks the deployed address rather than the folder.
