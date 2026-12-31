// MCP Permission Checker core. Pure functions, no network, no storage.
// Works in browser (window.McpAudit) and Node (module.exports) for tests.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.McpAudit = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SECRET_KEY = /(api[_-]?key|token|secret|password|passwd|credential|private[_-]?key|auth)/i;
  var SECRET_VALUE = /(sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
  var SHELL = /^(bash|sh|zsh|fish|powershell|pwsh|cmd)(\.exe)?$/i;
  var BROAD_PATH = /^(\/|\/\*|~|~\/|\$HOME|\$HOME\/|\.|\.\/|\*|[A-Za-z]:\\?)$/;
  var WRITE_WORD = /(write|delete|remove|create|update|edit|move|rename|exec|run|shell|command|admin|send|post|publish|deploy)/i;

  function asArray(v) { return Array.isArray(v) ? v : (v == null ? [] : [v]); }
  function str(v) { return v == null ? '' : String(v); }

  function extractServers(config) {
    if (!config || typeof config !== 'object') return [];
    var map = config.mcpServers || config.servers || config.mcp_servers || null;
    var out = [];
    if (map && typeof map === 'object' && !Array.isArray(map)) {
      Object.keys(map).forEach(function (name) {
        var s = map[name] || {};
        out.push(normalize(name, s));
      });
    } else if (Array.isArray(config.servers)) {
      config.servers.forEach(function (s, i) { out.push(normalize(s.name || ('server-' + (i + 1)), s)); });
    } else if (Array.isArray(config)) {
      config.forEach(function (s, i) { out.push(normalize(s.name || ('server-' + (i + 1)), s)); });
    } else if (config.command || config.url) {
      out.push(normalize(config.name || 'server', config));
    }
    return out;
  }

  function normalize(name, s) {
    return {
      name: str(name),
      command: str(s.command),
      args: asArray(s.args).map(str),
      env: (s.env && typeof s.env === 'object') ? s.env : {},
      url: str(s.url || s.endpoint || s.serverUrl),
      headers: (s.headers && typeof s.headers === 'object') ? s.headers : {},
      tools: asArray(s.tools || s.allowedTools || s.includeTools).map(str),
      autoApprove: asArray(s.autoApprove || s.alwaysAllow || s.auto_approve).map(str),
      disabled: s.disabled === true,
      raw: s
    };
  }

  function finding(sev, server, title, detail, fix) {
    return { severity: sev, server: server, title: title, detail: detail, fix: fix };
  }

  function auditServer(s, findings) {
    var joined = [s.command].concat(s.args).join(' ');
    var caps = [];
    function cap(c) { if (caps.indexOf(c) < 0) caps.push(c); }

    if (s.disabled) cap('disabled');
    if (SHELL.test(s.command.split(/[\\/]/).pop())) {
      cap('shell');
      findings.push(finding('critical', s.name, 'Shell interpreter as MCP command',
        'Command "' + s.command + '" gives the agent a general shell, not a bounded tool.',
        'Replace the shell with a dedicated MCP server that exposes only the operations you need.'));
    }
    if (/(curl|wget)[^|]*\|\s*(sh|bash)/i.test(joined) || /\|\s*(sh|bash)\b/.test(joined)) {
      cap('shell');
      findings.push(finding('critical', s.name, 'Pipe-to-shell install pattern',
        'Arguments download and execute remote code without review.',
        'Install a pinned package from a registry and verify its version before running.'));
    }
    if (/\bsudo\b/.test(joined)) {
      cap('privileged');
      findings.push(finding('critical', s.name, 'Runs with sudo',
        'The server can act as root on this machine.',
        'Remove sudo. Run the server as your normal user with least privilege.'));
    }
    if (/--privileged/.test(joined) || /--network[= ]host/.test(joined) || /-v\s+\/:\//.test(joined) || /--volume[= ]\/:\//.test(joined)) {
      cap('privileged'); cap('filesystem');
      findings.push(finding('critical', s.name, 'Container escapes its sandbox',
        'Privileged mode, host networking, or mounting / into the container removes isolation.',
        'Drop --privileged and host networking. Mount only the one project folder, read-only if possible.'));
    }
    if (/\bnpx\b/.test(joined) && /(-y|--yes)\b/.test(joined) && !/@\d+\.\d+\.\d+/.test(joined)) {
      cap('network');
      findings.push(finding('high', s.name, 'Unpinned package auto-installed with npx -y',
        'Every start can fetch and run new code from the registry without a prompt.',
        'Pin an exact version, for example package@1.2.3, and review upgrades.'));
    }
    if (/(filesystem|file-system|fs-server)/i.test(joined) || s.tools.some(function (t) { return /file|read_file|write_file/i.test(t); })) cap('filesystem');
    s.args.forEach(function (a) {
      if (BROAD_PATH.test(a.trim())) {
        cap('filesystem');
        findings.push(finding('high', s.name, 'Overly broad filesystem path: ' + a,
          'The server can reach far beyond one project folder.',
          'Scope the path to a single project directory, for example ~/projects/my-app.'));
      }
      if (/--allow-all|--dangerously|--no-sandbox|--yolo/i.test(a)) {
        findings.push(finding('high', s.name, 'Dangerous flag: ' + a,
          'This flag disables a safety boundary the tool ships with.',
          'Remove the flag and allow only the specific operations you need.'));
      }
    });
    Object.keys(s.env).forEach(function (k) {
      var v = str(s.env[k]);
      if (SECRET_VALUE.test(v) || (SECRET_KEY.test(k) && v.length >= 12 && !/^\$\{/.test(v) && !/^</.test(v))) {
        cap('secrets');
        findings.push(finding('critical', s.name, 'Hardcoded secret in env: ' + k,
          'A credential value sits in plain text in the config file. Anyone with the file has the key.',
          'Move it to a secret manager or OS keychain and reference it, for example ${' + k + '}. Rotate the exposed value.'));
      } else if (SECRET_KEY.test(k)) cap('secrets');
    });
    Object.keys(s.headers).forEach(function (k) {
      var v = str(s.headers[k]);
      if (SECRET_VALUE.test(v) || (/authorization/i.test(k) && v.length >= 16 && v.indexOf('${') < 0)) {
        cap('secrets');
        findings.push(finding('critical', s.name, 'Hardcoded credential in header: ' + k,
          'A bearer credential sits in plain text in the config file.',
          'Reference the credential from the environment and rotate the exposed value.'));
      }
    });
    if (s.url) {
      cap('network');
      if (/^http:\/\//i.test(s.url) && !/localhost|127\.0\.0\.1/.test(s.url)) {
        findings.push(finding('high', s.name, 'Remote MCP server over plain HTTP',
          s.url + ' sends tool calls and results without encryption.',
          'Use the https endpoint. Never send credentials over http.'));
      }
      if (!/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(s.url) && Object.keys(s.headers).length === 0) {
        findings.push(finding('medium', s.name, 'Remote server with no auth header',
          'No credential is configured for ' + s.url + '. If the server trusts callers, anyone who finds it can use it.',
          'Add an Authorization header sourced from the environment, or confirm the server is public by design.'));
      }
    }
    if (s.tools.indexOf('*') >= 0 || s.autoApprove.indexOf('*') >= 0) {
      findings.push(finding('high', s.name, 'Wildcard tool access',
        'Every current and future tool from this server is allowed.',
        'List the exact tools you use. New tools should arrive denied until reviewed.'));
    }
    var writeTools = s.tools.concat(s.autoApprove).filter(function (t) { return WRITE_WORD.test(t); });
    if (s.autoApprove.length > 0) {
      cap('write');
      var sev = writeTools.length ? 'high' : 'medium';
      findings.push(finding(sev, s.name, 'Auto-approve removes the human gate: ' + s.autoApprove.join(', '),
        'These tools run without asking you first' + (writeTools.length ? ', including write or execute tools.' : '.'),
        'Auto-approve read-only tools only. Keep write, delete, send and execute behind a prompt.'));
    } else if (writeTools.length) {
      cap('write');
      findings.push(finding('low', s.name, 'Write-capable tools present: ' + writeTools.join(', '),
        'Good news: no auto-approve is set, so your client should prompt before these run.',
        'Keep the prompt. Review arguments before approving destructive calls.'));
    }
    if (/(postgres|mysql|sqlite|mongodb|redis|database)/i.test(joined)) cap('database');
    if (/(github|gitlab|slack|gmail|drive|notion)/i.test(joined)) cap('network');
    s.capabilities = caps;
    return s;
  }

  var DEDUCT = { critical: 25, high: 12, medium: 6, low: 2 };

  function audit(config) {
    var servers = extractServers(config);
    var findings = [];
    if (!servers.length) {
      findings.push(finding('medium', '-', 'No MCP servers found',
        'Expected a top-level mcpServers or servers object. Nothing was checked.',
        'Paste a full MCP client config, for example from Claude Desktop, Cursor or VS Code.'));
    }
    servers.forEach(function (s) { auditServer(s, findings); });
    var score = 100;
    findings.forEach(function (f) { score -= DEDUCT[f.severity] || 0; });
    score = Math.max(0, score);
    var grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 55 ? 'C' : score >= 35 ? 'D' : 'F';
    var counts = { critical: 0, high: 0, medium: 0, low: 0 };
    findings.forEach(function (f) { counts[f.severity]++; });
    return { score: score, grade: grade, counts: counts, servers: servers, findings: findings };
  }

  function parseConfig(text) {
    var cleaned = str(text).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    // Tolerate trailing commas, common in hand-edited configs.
    cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');
    return JSON.parse(cleaned);
  }

  function reportMarkdown(result, dateStr) {
    var lines = ['# MCP Permission Check', '', 'Date: ' + (dateStr || ''), 'Score: ' + result.score + '/100 (grade ' + result.grade + ')',
      'Servers: ' + result.servers.length + '  Critical: ' + result.counts.critical + '  High: ' + result.counts.high +
      '  Medium: ' + result.counts.medium + '  Low: ' + result.counts.low, ''];
    result.servers.forEach(function (s) {
      lines.push('- ' + s.name + ': ' + (s.capabilities.join(', ') || 'no risky capability detected'));
    });
    lines.push('', '## Findings', '');
    if (!result.findings.length) lines.push('No findings. Keep paths scoped and write tools behind a prompt.');
    result.findings.forEach(function (f) {
      lines.push('### [' + f.severity.toUpperCase() + '] ' + f.server + ': ' + f.title, f.detail, 'Fix: ' + f.fix, '');
    });
    lines.push('Generated locally by MCP Permission Checker. Config contents never left the browser.');
    return lines.join('\n');
  }

  var CAPABILITY_COLUMNS = ['shell', 'filesystem', 'network', 'secrets', 'write', 'database', 'privileged'];

  function capabilityMatrix(result) {
    return {
      columns: CAPABILITY_COLUMNS.slice(),
      rows: result.servers.map(function (s) {
        var cells = {};
        CAPABILITY_COLUMNS.forEach(function (c) { cells[c] = s.capabilities.indexOf(c) >= 0; });
        return { server: s.name, disabled: !!s.disabled, cells: cells };
      })
    };
  }

  function filterFindings(findings, severity) {
    var order = { critical: 0, high: 1, medium: 2, low: 3 };
    return findings.filter(function (f) { return !severity || severity === 'all' || f.severity === severity; })
      .slice().sort(function (a, b) { return order[a.severity] - order[b.severity]; });
  }

  function approvalChecklist(result) {
    var items = [];
    result.servers.forEach(function (s) {
      var writeAuto = s.autoApprove.filter(function (t) { return WRITE_WORD.test(t); });
      if (writeAuto.length) {
        items.push({ server: s.name, status: 'fail', label: 'Write tools auto-approved: ' + writeAuto.join(', '),
          action: 'Remove write, delete, send and execute tools from autoApprove so a human approves each call.' });
      } else if (s.autoApprove.length) {
        items.push({ server: s.name, status: 'pass', label: 'Only read-style tools auto-approved: ' + s.autoApprove.join(', '),
          action: 'Keep it that way. New tools should start denied.' });
      } else if (s.capabilities.indexOf('write') >= 0 || s.capabilities.indexOf('shell') >= 0) {
        items.push({ server: s.name, status: 'warn', label: 'Write or shell capable, no auto-approve set',
          action: 'Confirm your client prompts before every write or execute call, and review arguments.' });
      } else {
        items.push({ server: s.name, status: 'pass', label: 'No write auto-approval detected',
          action: 'Keep write tools behind a prompt if you add them later.' });
      }
      if (s.tools.indexOf('*') >= 0 || s.autoApprove.indexOf('*') >= 0) {
        items.push({ server: s.name, status: 'fail', label: 'Wildcard tool access bypasses per-tool review',
          action: 'Replace * with the exact tool list you reviewed.' });
      }
    });
    if (!items.length) items.push({ server: '-', status: 'warn', label: 'No servers to check', action: 'Paste a full MCP config first.' });
    return items;
  }

  // Before/after pairs derived from finding titles only. Never includes
  // config values, so secret values cannot leak into the preview.
  function fixPreview(result) {
    var seen = {};
    var out = [];
    function add(before, after) {
      var key = before + '>' + after;
      if (!seen[key]) { seen[key] = 1; out.push({ before: before, after: after }); }
    }
    result.findings.forEach(function (f) {
      var t = f.title;
      if (/Shell interpreter/.test(t)) add('command: bash / sh', 'command: dedicated MCP server binary');
      else if (/Pipe-to-shell/.test(t)) add('curl ... | sh', 'pinned package install, reviewed version');
      else if (/sudo/.test(t)) add('sudo <server>', '<server> as normal user');
      else if (/sandbox/.test(t)) add('--privileged, host network, / mounted', 'no privileged flags, one project folder mounted');
      else if (/Unpinned/.test(t)) add('npx -y package', 'npx -y package@1.2.3 (exact version)');
      else if (/broad filesystem/.test(t)) add('filesystem path: / or ~', 'filesystem path: ~/projects/my-app');
      else if (/Hardcoded secret in env: (.+)/.test(t)) add(t.replace('Hardcoded secret in env: ', '') + ': <value in file>', t.replace('Hardcoded secret in env: ', '') + ': ${' + t.replace('Hardcoded secret in env: ', '') + '}');
      else if (/Hardcoded credential in header/.test(t)) add('Authorization: <value in file>', 'Authorization: Bearer ${TOKEN}');
      else if (/plain HTTP/.test(t)) add('http:// remote server', 'https:// remote server');
      else if (/no auth header/.test(t)) add('remote server, no credential', 'Authorization header from environment');
      else if (/Wildcard/.test(t)) add('tools: ["*"]', 'tools: ["read_file", "list_directory"]');
      else if (/Auto-approve/.test(t) && f.severity === 'high') add('autoApprove includes write tools', 'autoApprove read-only tools only');
      else if (/Dangerous flag/.test(t)) add('dangerous allow-all flag', 'flag removed, specific operations allowed');
    });
    return out;
  }

  return { audit: audit, parseConfig: parseConfig, extractServers: extractServers, reportMarkdown: reportMarkdown,
    capabilityMatrix: capabilityMatrix, filterFindings: filterFindings, approvalChecklist: approvalChecklist,
    fixPreview: fixPreview, CAPABILITY_COLUMNS: CAPABILITY_COLUMNS };
});
