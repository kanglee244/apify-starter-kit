import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KIT_ROOT = path.resolve(__dirname, '..');

const JSON_FILES = [
  'examples/eu-vies-vat-input.json',
  'examples/korea-drug-safety-input.json',
  'n8n/eu-vies-vat-validation-workflow.json',
  'n8n/korea-mfds-drug-safety-workflow.json',
  'mcp/claude-desktop-config.json',
  'mcp/cursor-mcp-config.json',
];

const PLACEHOLDER_FILES = [
  'n8n/eu-vies-vat-validation-workflow.json',
  'n8n/korea-mfds-drug-safety-workflow.json',
  'mcp/claude-desktop-config.json',
  'mcp/cursor-mcp-config.json',
];

let failures = 0;
function check(label, cond, detail = '') {
  if (cond) {
    console.log(`[PASS] ${label}${detail ? ' - ' + detail : ''}`);
  } else {
    failures++;
    console.error(`[FAIL] ${label}${detail ? ' - ' + detail : ''}`);
  }
}

// 1. Parse all starter kit JSON files & ensure no real token leaked
const parsed = {};
for (const rel of JSON_FILES) {
  const full = path.join(KIT_ROOT, rel);
  const raw = fs.readFileSync(full, 'utf8');
  check(`No leaked Apify token in ${rel}`, !/apify_api_[A-Za-z0-9]{10,}/.test(raw));
  check(`No leaked GitHub token in ${rel}`, !/(ghp_|gho_|github_pat_)[A-Za-z0-9_]{10,}/.test(raw));
  if (PLACEHOLDER_FILES.includes(rel)) {
    check(`Uses token placeholder in ${rel}`, raw.includes('<YOUR_APIFY_TOKEN>'));
  }
  parsed[rel] = JSON.parse(raw);
  check(`Valid JSON: ${rel}`, typeof parsed[rel] === 'object' && parsed[rel] !== null);
}

// 2. Validate example input structure & bounds for both public Actors
const viesInput = parsed['examples/eu-vies-vat-input.json'];
check('EU VIES mode valid', ['validate-vat', 'member-state-status'].includes(viesInput.mode), viesInput.mode);
check('EU VIES vatNumbers is non-empty string array', Array.isArray(viesInput.vatNumbers) && viesInput.vatNumbers.length > 0 && viesInput.vatNumbers.every((v) => typeof v === 'string'));
check('EU VIES includeInvalid is boolean', typeof viesInput.includeInvalid === 'boolean');
check('EU VIES maxConcurrency in [1, 5]', Number.isInteger(viesInput.maxConcurrency) && viesInput.maxConcurrency >= 1 && viesInput.maxConcurrency <= 5);
check('EU VIES maxRetries in [0, 5]', Number.isInteger(viesInput.maxRetries) && viesInput.maxRetries >= 0 && viesInput.maxRetries <= 5);

const drugInput = parsed['examples/korea-drug-safety-input.json'];
check('Korea Drug dataset valid', ['drug-approvals', 'edrug-info', 'dur-interactions'].includes(drugInput.dataset), drugInput.dataset);
check('Korea Drug activeOnly is boolean', typeof drugInput.activeOnly === 'boolean');
check('Korea Drug maxItems in [1, 5000]', Number.isInteger(drugInput.maxItems) && drugInput.maxItems >= 1 && drugInput.maxItems <= 5000);
check('Korea Drug maxPages in [1, 100]', Number.isInteger(drugInput.maxPages) && drugInput.maxPages >= 1 && drugInput.maxPages <= 100);

// 3. Cross-check Actor names, n8n workflow structure, and payload consistency
const viesWf = parsed['n8n/eu-vies-vat-validation-workflow.json'];
const drugWf = parsed['n8n/korea-mfds-drug-safety-workflow.json'];
check('n8n EU VIES workflow has top-level id', typeof viesWf.id === 'string' && viesWf.id.length > 0, viesWf.id);
check('n8n Korea Drug workflow has top-level id', typeof drugWf.id === 'string' && drugWf.id.length > 0, drugWf.id);

const n8nViesNode = viesWf.nodes.find((n) => n.type === 'n8n-nodes-base.httpRequest');
const n8nViesIf = viesWf.nodes.find((n) => n.type === 'n8n-nodes-base.if');
const n8nDrugNode = drugWf.nodes.find((n) => n.type === 'n8n-nodes-base.httpRequest');

check('n8n EU VIES URL targets exact Actor at 256MB',
  n8nViesNode.parameters.url.includes('customary_flatiron~eu-vies-vat-validator-api') &&
  n8nViesNode.parameters.url.includes('memory=256'));
check('n8n EU VIES jsonBody matches example input',
  JSON.stringify(JSON.parse(n8nViesNode.parameters.jsonBody)) === JSON.stringify(viesInput));
check('n8n EU VIES IF node uses v2 conditions schema',
  n8nViesIf?.typeVersion === 2 &&
  n8nViesIf?.parameters?.conditions?.options?.version === 2 &&
  Array.isArray(n8nViesIf?.parameters?.conditions?.conditions) &&
  n8nViesIf.parameters.conditions.conditions.length > 0);

check('n8n Korea Drug URL targets exact Actor at 256MB',
  n8nDrugNode.parameters.url.includes('customary_flatiron~korea-drug-safety-api') &&
  n8nDrugNode.parameters.url.includes('memory=256'));
check('n8n Korea Drug jsonBody matches example input',
  JSON.stringify(JSON.parse(n8nDrugNode.parameters.jsonBody)) === JSON.stringify(drugInput));

// 4. Cross-check Claude Desktop & Cursor MCP configs
const claudeArgs = parsed['mcp/claude-desktop-config.json'].mcpServers.apifyComplianceApis.args.join(' ');
const cursorUrl = parsed['mcp/cursor-mcp-config.json'].mcpServers.apifyComplianceApis.url;
for (const slug of ['customary_flatiron/eu-vies-vat-validator-api', 'customary_flatiron/korea-drug-safety-api']) {
  check(`Claude Desktop MCP references ${slug}`, claudeArgs.includes(slug));
  check(`Cursor MCP references ${slug}`, cursorUrl.includes(slug));
}

// 5. Optional --live cloud verification at 256MB using APIFY_TOKEN (never printed)
async function runLiveActor(actorSlug, inputObj) {
  const token = process.env.APIFY_TOKEN;
  if (!token) {
    check(`Live 256MB run (${actorSlug})`, false, 'APIFY_TOKEN env var not set');
    return;
  }
  const apiId = actorSlug.replace('/', '~');
  const startRes = await fetch(`https://api.apify.com/v2/acts/${apiId}/runs?memory=256&waitForFinish=120`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(inputObj),
  });
  const startJson = await startRes.json();
  const run = startJson?.data || {};
  check(`Live run HTTP 201 (${actorSlug})`, startRes.status === 201, `HTTP ${startRes.status}`);
  check(`Live run SUCCEEDED (${actorSlug})`, run.status === 'SUCCEEDED', `runId=${run.id}, status=${run.status}`);
  check(`Live run used 256MB (${actorSlug})`, run.options?.memoryMbytes === 256, `memory=${run.options?.memoryMbytes}MB`);

  if (run.defaultDatasetId) {
    const itemsRes = await fetch(`https://api.apify.com/v2/datasets/${run.defaultDatasetId}/items?limit=10`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const items = await itemsRes.json();
    check(`Live dataset non-empty (${actorSlug})`, Array.isArray(items) && items.length > 0, `items=${Array.isArray(items) ? items.length : 0}`);
  }
}

if (process.argv.includes('--live')) {
  console.log('\n--- Running live 256MB Apify Cloud verification ---');
  await runLiveActor('customary_flatiron/eu-vies-vat-validator-api', viesInput);
  await runLiveActor('customary_flatiron/korea-drug-safety-api', drugInput);
}

console.log(`\nSUMMARY: ${failures === 0 ? 'ALL CHECKS PASSED' : failures + ' CHECK(S) FAILED'}`);
process.exit(failures === 0 ? 0 : 1);
