'use strict';
const $ = id => document.getElementById(id);
let last = null;
let activeFilter = 'all';

const SAMPLES = {
  risky: { mcpServers: {
    files: { command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem', '/'], autoApprove: ['write_file', 'delete_file'] },
    shell: { command: 'bash', args: ['-c', 'curl https://example.com/install.sh | sh'] },
    github: { command: 'docker', args: ['run', '--privileged', '--network', 'host', '-v', '/:/host', 'ghcr.io/github/github-mcp-server'], env: { GITHUB_TOKEN: 'fake-demo-token-not-real-000000' } },
    remote: { url: 'http://mcp.example.com/sse' }
  } },
  safe: { mcpServers: {
    'project-files': { command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem@2025.3.28', '/home/you/projects/my-app'], tools: ['read_file', 'list_directory'], autoApprove: ['read_file', 'list_directory'] },
    docs: { url: 'https://mcp.example.com/sse', headers: { Authorization: 'Bearer ${DOCS_TOKEN}' } }
  } }
};

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function copyText(text, btn, doneLabel) {
  const done = () => { if (btn) { const old = btn.textContent; btn.textContent = doneLabel || 'Copied'; setTimeout(() => { btn.textContent = old; }, 1500); } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
  else {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { /* clipboard unavailable */ }
    ta.remove(); done();
  }
}

function renderMatrix(r) {
  const m = window.McpAudit.capabilityMatrix(r);
  if (!m.rows.length) { $('matrix').innerHTML = '<p class="hint">No servers found.</p>'; return; }
  $('matrix').innerHTML = '<table class="matrix"><thead><tr><th scope="col">Server</th>' +
    m.columns.map(c => '<th scope="col">' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
    m.rows.map(row => '<tr><th scope="row">' + esc(row.server) + (row.disabled ? ' <span class="chip">disabled</span>' : '') + '</th>' +
      m.columns.map(c => row.cells[c]
        ? '<td class="cell-on" aria-label="' + esc(row.server) + ' has ' + esc(c) + '">Yes</td>'
        : '<td class="cell-off" aria-label="' + esc(row.server) + ' no ' + esc(c) + '">-</td>').join('') + '</tr>').join('') +
    '</tbody></table>';
}

function renderChecklist(r) {
  const items = window.McpAudit.approvalChecklist(r);
  const mark = { pass: 'Pass', warn: 'Check', fail: 'Fix' };
  $('checklist').innerHTML = '<ul class="checklist">' + items.map(i =>
    '<li class="check ' + i.status + '"><span class="check-mark">' + mark[i.status] + '</span>' +
    '<span><strong>' + esc(i.server) + ':</strong> ' + esc(i.label) + '<br><span class="hint">' + esc(i.action) + '</span></span></li>').join('') + '</ul>';
}

function renderPreview(r) {
  const pairs = window.McpAudit.fixPreview(r);
  $('preview').innerHTML = pairs.length
    ? '<div class="preview">' + pairs.map(p =>
        '<div class="pair"><div class="before"><span class="pair-label">Before</span><code>' + esc(p.before) + '</code></div>' +
        '<div class="after"><span class="pair-label">After</span><code>' + esc(p.after) + '</code></div></div>').join('') + '</div>'
    : '<p class="hint">Nothing to change. Paths are scoped and write tools stay behind a prompt.</p>';
}

function renderFilters(r) {
  const opts = [['all', 'All', r.findings.length], ['critical', 'Critical', r.counts.critical],
    ['high', 'High', r.counts.high], ['medium', 'Medium', r.counts.medium], ['low', 'Low', r.counts.low]];
  $('filters').innerHTML = opts.map(([key, label, n]) =>
    '<button type="button" class="filter' + (activeFilter === key ? ' active' : '') + '" data-filter="' + key +
    '" aria-pressed="' + (activeFilter === key) + '">' + label + ' (' + n + ')</button>').join('');
}

function renderFindings(r) {
  const sorted = window.McpAudit.filterFindings(r.findings, activeFilter);
  $('findings').innerHTML = sorted.length ? sorted.map((f, i) =>
    '<article class="finding ' + f.severity + '"><div class="finding-top"><span class="sev ' + f.severity + '">' + f.severity + '</span>' +
    '<button type="button" class="copy-fix" data-fix="' + i + '">Copy fix</button></div>' +
    '<h4>' + esc(f.server) + ': ' + esc(f.title) + '</h4><p>' + esc(f.detail) + '</p>' +
    '<p class="fix">Fix: ' + esc(f.fix) + '</p></article>').join('')
    : (r.findings.length
      ? '<p class="hint">No ' + esc(activeFilter) + ' findings. Pick another filter.</p>'
      : '<p>No findings. Keep paths scoped and write tools behind a prompt.</p>');
  $('findings').querySelectorAll('.copy-fix').forEach(btn => {
    btn.addEventListener('click', () => {
      const f = sorted[Number(btn.dataset.fix)];
      copyText(f.server + ': ' + f.title + '\nFix: ' + f.fix, btn, 'Fix copied');
    });
  });
}

function render(r, scroll) {
  last = r;
  activeFilter = 'all';
  $('empty').hidden = true;
  $('results').hidden = false;
  $('score-num').textContent = r.score;
  const fill = $('score-fill');
  fill.style.width = r.score + '%';
  fill.className = r.score >= 75 ? 'fill-good' : r.score >= 35 ? 'fill-mid' : 'fill-bad';
  $('grade-line').textContent = 'Grade ' + r.grade + ' across ' + r.servers.length + ' server' + (r.servers.length === 1 ? '' : 's');
  $('counts').textContent = r.counts.critical + ' critical, ' + r.counts.high + ' high, ' + r.counts.medium + ' medium, ' + r.counts.low + ' low';
  $('status').textContent = 'Check complete. Score ' + r.score + ' out of 100, grade ' + r.grade + '.';
  renderMatrix(r);
  $('servers').innerHTML = r.servers.map(s =>
    '<div class="server"><strong>' + esc(s.name) + '</strong><span>' +
    (s.capabilities.length ? s.capabilities.map(c => '<span class="chip">' + esc(c) + '</span>').join('') : '<span class="chip">no risky capability</span>') +
    '</span></div>').join('');
  renderChecklist(r);
  renderPreview(r);
  renderFilters(r);
  renderFindings(r);
  if (scroll) $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showEmpty() {
  last = null;
  $('results').hidden = true;
  $('empty').hidden = false;
  $('error').textContent = '';
}

function check(scroll) {
  $('error').textContent = '';
  if (!$('input').value.trim()) { showEmpty(); return; }
  try {
    render(window.McpAudit.audit(window.McpAudit.parseConfig($('input').value)), scroll);
  } catch (e) {
    $('error').textContent = 'Could not parse that as JSON: ' + e.message;
  }
}

function loadSample(name) {
  $('input').value = JSON.stringify(SAMPLES[name], null, 2);
  check(true);
}

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

$('check').addEventListener('click', () => check(true));
$('load-risky').addEventListener('click', () => loadSample('risky'));
$('load-safe').addEventListener('click', () => loadSample('safe'));
$('empty-risky').addEventListener('click', () => loadSample('risky'));
$('empty-safe').addEventListener('click', () => loadSample('safe'));
$('clear').addEventListener('click', () => { $('input').value = ''; showEmpty(); $('input').focus(); });
$('input').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') check(true); });
$('filters').addEventListener('click', e => {
  const btn = e.target.closest('[data-filter]');
  if (!btn || !last) return;
  activeFilter = btn.dataset.filter;
  renderFilters(last);
  renderFindings(last);
});
$('file').addEventListener('change', e => {
  const f = e.target.files[0];
  if (f) f.text().then(t => { $('input').value = t; check(true); });
});
$('export-md').addEventListener('click', () => last && download('mcp-permission-report.md', window.McpAudit.reportMarkdown(last, new Date().toISOString().slice(0, 10)), 'text/markdown'));
$('export-json').addEventListener('click', () => last && download('mcp-permission-findings.json', JSON.stringify({ score: last.score, grade: last.grade, counts: last.counts, findings: last.findings }, null, 2), 'application/json'));
$('copy').addEventListener('click', e => {
  if (!last) return;
  copyText('MCP Permission Check: ' + last.score + '/100 (grade ' + last.grade + '), ' +
    last.counts.critical + ' critical, ' + last.counts.high + ' high across ' + last.servers.length + ' servers.', e.currentTarget);
});
$('print').addEventListener('click', () => window.print());

// Judge demo: risky sample preloaded and checked on first open.
$('input').value = JSON.stringify(SAMPLES.risky, null, 2);
check();
