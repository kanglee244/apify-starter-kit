# Apify Compliance APIs Starter Kit (n8n + Claude Desktop & Cursor MCP)

Ready-to-use **n8n workflow JSON templates**, **Claude Desktop MCP configuration**, **Cursor MCP configuration**, and verified **256 MB** input payloads for two live official-government API Actors on Apify Store:

1. **[EU VIES VAT Bulk Validator API](https://apify.com/customary_flatiron/eu-vies-vat-validator-api)** (`customary_flatiron/eu-vies-vat-validator-api`)
   - Validates EU VAT numbers in bulk across all 27 EU Member States + Northern Ireland (`XI`) via the official European Commission VIES REST API.
   - Automatically handles Greece `GR -> EL`, post-Brexit `GB` vs `XI`, transient gateway retries, optional EU audit `consultationNumber`, and live 28-gateway uptime checks.
   - **Zero upstream API key required.**
   - **Pricing:** Pay-per-event — `$0.004` per event (`$4.00` per 1,000) on Free tier, tiered down to `$0.0028` per event on Gold (`$0` Actor start fee).
2. **[Korea MFDS Drug Approval, Safety & DUR API](https://apify.com/customary_flatiron/korea-drug-safety-api)** (`customary_flatiron/korea-drug-safety-api`)
   - Queries South Korea's official MFDS registries (drug approvals, e-Drug patient safety sheets, and DUR drug-drug contraindications) as English-normalized JSON.
   - **No personal `data.go.kr` registration required** (uses the Actor's built-in service key, with optional BYOK override).
   - **Pricing:** Pay-per-event — `$0.004` per event (`$4.00` per 1,000) on Free tier, tiered down to `$0.0028` per event on Gold (`$0` Actor start fee).

---

## Repository Contents

```text
apify-starter-kit/
├── README.md
├── examples/
│   ├── eu-vies-vat-input.json
│   └── korea-drug-safety-input.json
├── n8n/
│   ├── eu-vies-vat-validation-workflow.json
│   └── korea-mfds-drug-safety-workflow.json
├── mcp/
│   ├── claude-desktop-config.json
│   └── cursor-mcp-config.json
└── scripts/
    └── verify-starter-kit.mjs
```

---

## Prerequisites

- An Apify account and API token (create one in Apify Console -> Settings -> API & Integrations).
- Replace every `<YOUR_APIFY_TOKEN>` placeholder with your own token. **Never commit real tokens to Git.**

---

## 1. Quickstart: n8n Workflows

Both workflow files use n8n's built-in **HTTP Request** node pointing to Apify's synchronous dataset endpoint with `memory=256` (no community node installation required):

- `n8n/eu-vies-vat-validation-workflow.json` — validates a batch of EU VAT numbers and routes valid vs. invalid rows via an **IF** node.
- `n8n/korea-mfds-drug-safety-workflow.json` — queries active South Korea MFDS drug approvals (`dataset: "drug-approvals"`) and returns normalized JSON records.

### How to import into n8n
1. Open your n8n instance -> **Workflows** -> **Import from File**.
2. Select either JSON file from `n8n/`.
3. Open the **HTTP Request** node and replace `<YOUR_APIFY_TOKEN>` in the `Authorization` header (or switch to n8n Header Auth credentials).
4. Click **Test workflow**.

> **Verified in n8n:** Both workflow JSON files were imported via `n8n import:workflow` and executed end-to-end with `n8n execute` on **n8n v2.10.0** (2026-12-30, 256 MB Actor runs): `eu-vies-vat-validation-workflow.json` returned 2 VAT rows and routed `IE6388047V` (valid) / `IE0000000A` (invalid) `1 / 1` through the v2 IF node; `korea-mfds-drug-safety-workflow.json` returned 5 normalized `drug-approvals` records. (Token injected at runtime only; never stored in workflow files.)

---

## 2. Quickstart: Claude Desktop (MCP)

Copy `mcp/claude-desktop-config.json` into your Claude Desktop configuration file (`claude_desktop_config.json`) and replace `<YOUR_APIFY_TOKEN>`:

```json
{
  "mcpServers": {
    "apifyComplianceApis": {
      "command": "npx",
      "args": [
        "-y",
        "@apify/actors-mcp-server",
        "--actors",
        "customary_flatiron/eu-vies-vat-validator-api,customary_flatiron/korea-drug-safety-api"
      ],
      "env": {
        "APIFY_TOKEN": "<YOUR_APIFY_TOKEN>"
      }
    }
  }
}
```

Restart Claude Desktop, then try prompts such as:
- *"Validate EU VAT numbers IE6388047V and IE0000000A using the EU VIES VAT validator."*
- *"Look up active South Korea MFDS drug approvals for active registrations (max 5 items, omitting drugName for fastest upstream response)."*

---

## 3. Quickstart: Cursor (MCP)

Copy `mcp/cursor-mcp-config.json` into `.cursor/mcp.json` (project-level) or `~/.cursor/mcp.json` (global) and replace `<YOUR_APIFY_TOKEN>`:

```json
{
  "mcpServers": {
    "apifyComplianceApis": {
      "url": "https://mcp.apify.com/?actors=customary_flatiron/eu-vies-vat-validator-api,customary_flatiron/korea-drug-safety-api",
      "headers": {
        "Authorization": "Bearer <YOUR_APIFY_TOKEN>"
      }
    }
  }
}
```

---

## 4. Direct REST API Example (256 MB)

```bash
curl -X POST "https://api.apify.com/v2/acts/customary_flatiron~eu-vies-vat-validator-api/run-sync-get-dataset-items?memory=256" \
  -H "Authorization: Bearer <YOUR_APIFY_TOKEN>" \
  -H "Content-Type: application/json" \
  -d @examples/eu-vies-vat-input.json
```

---

## 5. Automated Verification

Run offline JSON, Actor-slug, n8n workflow, MCP config, and payload checks:

```bash
node scripts/verify-starter-kit.mjs
```

Run full checks **including live 256 MB Apify Cloud executions** (requires `APIFY_TOKEN` in your environment):

```bash
node scripts/verify-starter-kit.mjs --live
```

---

## License

This repository is licensed under the [MIT License](./LICENSE).

The MIT License applies only to the files in this repository; the Apify Actors themselves and the upstream data they retrieve are subject to separate terms of service and data-source usage terms.
