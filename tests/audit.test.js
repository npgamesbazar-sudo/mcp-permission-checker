'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { audit, parseConfig, reportMarkdown, capabilityMatrix, filterFindings, approvalChecklist, fixPreview } = require('../src/audit.js');

const risky = JSON.parse(fs.readFileSync(path.join(__dirname, '../samples/risky.json'), 'utf8'));
const safe = JSON.parse(fs.readFileSync(path.join(__dirname, '../samples/safe.json'), 'utf8'));

test('risky sample scores low with critical findings', () => {
  const r = audit(risky);
  assert.strictEqual(r.servers.length, 4);
  assert.ok(r.counts.critical >= 4, JSON.stringify(r.counts));
  assert.ok(r.score < 35, 'score ' + r.score);
  const titles = r.findings.map(f => f.title).join(' | ');
  assert.match(titles, /Shell interpreter/);
  assert.match(titles, /Hardcoded secret/);
  assert.match(titles, /broad filesystem/);
  assert.match(titles, /plain HTTP/);
});

test('safe sample scores high, no critical or high', () => {
  const r = audit(safe);
  assert.strictEqual(r.counts.critical, 0);
  assert.strictEqual(r.counts.high, 0);
  assert.ok(r.score >= 90, 'score ' + r.score);
});

test('parse tolerates code fences and trailing commas', () => {
  const cfg = parseConfig('```json\n{"mcpServers":{"a":{"command":"node","args":["x.js",],},},}\n```');
  assert.strictEqual(audit(cfg).servers.length, 1);
});

test('vscode servers key and wildcard tools flagged', () => {
  const r = audit({ servers: { x: { command: 'node', args: ['s.js'], tools: ['*'] } } });
  assert.ok(r.findings.some(f => /Wildcard/.test(f.title)));
});

test('env reference is not flagged as hardcoded secret', () => {
  const r = audit({ mcpServers: { x: { command: 'node', args: [], env: { API_KEY: '${API_KEY}' } } } });
  assert.strictEqual(r.counts.critical, 0);
});

test('empty config reports no servers, does not crash', () => {
  const r = audit({});
  assert.strictEqual(r.servers.length, 0);
  assert.ok(r.findings.length >= 1);
});

test('markdown report contains score and fixes, no secret value', () => {
  const md = reportMarkdown(audit(risky), '2026-12-31');
  assert.match(md, /Score: \d+\/100/);
  assert.match(md, /Fix:/);
  assert.ok(!md.includes('fake-demo-token-not-real-000000'), 'secret leaked into report');
});

test('capability matrix marks shell, secrets and filesystem per server', () => {
  const m = capabilityMatrix(audit(risky));
  const byName = Object.fromEntries(m.rows.map(r => [r.server, r.cells]));
  assert.strictEqual(byName.shell.shell, true);
  assert.strictEqual(byName.github.secrets, true);
  assert.strictEqual(byName.github.privileged, true);
  assert.strictEqual(byName.files.filesystem, true);
  assert.strictEqual(byName.remote.network, true);
  assert.strictEqual(byName.remote.shell, false);
});

test('severity filter returns only matching findings, worst first', () => {
  const r = audit(risky);
  const crit = filterFindings(r.findings, 'critical');
  assert.ok(crit.length >= 4);
  assert.ok(crit.every(f => f.severity === 'critical'));
  assert.strictEqual(filterFindings(r.findings, 'all').length, r.findings.length);
  assert.strictEqual(filterFindings(r.findings, 'low').filter(f => f.severity !== 'low').length, 0);
});

test('approval checklist fails auto-approved write tools, passes read-only', () => {
  const riskyItems = approvalChecklist(audit(risky));
  assert.ok(riskyItems.some(i => i.status === 'fail' && /auto-approved/.test(i.label)));
  const safeItems = approvalChecklist(audit(safe));
  assert.ok(safeItems.every(i => i.status !== 'fail'), JSON.stringify(safeItems));
  assert.ok(safeItems.some(i => i.status === 'pass' && /read-style/.test(i.label)));
});

test('fix preview shows before/after shapes and never leaks secret value', () => {
  const pairs = fixPreview(audit(risky));
  const text = pairs.map(p => p.before + ' -> ' + p.after).join('\n');
  assert.match(text, /GITHUB_TOKEN: \$\{GITHUB_TOKEN\}/);
  assert.match(text, /https:\/\//);
  assert.ok(!text.includes('fake-demo-token-not-real-000000'), 'secret leaked into preview');
  assert.strictEqual(fixPreview(audit(safe)).length, 0);
});

test('checklist and matrix never contain secret values', () => {
  const r = audit(risky);
  const blob = JSON.stringify(approvalChecklist(r)) + JSON.stringify(capabilityMatrix(r));
  assert.ok(!blob.includes('fake-demo-token-not-real-000000'), 'secret leaked');
});
