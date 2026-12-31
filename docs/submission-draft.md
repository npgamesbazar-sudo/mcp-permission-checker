# Submission pack draft (Sush fills links, writes final in his own words)

Category tag: #workplace-efficiency
Live app: TODO Amplify URL
GitHub repo: TODO public repo URL
Demo video: TODO under 3 minutes, say the competition name out loud,
description starts with #AWSAmplifyCompetition
Agent Toolkit proof: TODO docs/agent-toolkit-proof.txt in repo

## Builder Center article draft, 500+ words, rewrite before posting

Title: I built a permission checker for MCP configs, because my agent had
more access than I thought

Every team adding AI agents hits the same quiet problem. Someone copies an
MCP config from a README, the agent works, and nobody reads what that config
actually allows. A filesystem server rooted at `/`. A GitHub token pasted in
plain text. `npx -y` fetching unpinned code on every start. Auto-approve on
write and delete tools, so the human prompt that was supposed to be the
safety gate never appears. The config is small, the blast radius is not.

MCP Permission Checker is a web app that reads that config and tells you, in
plain language, what your agent can do. Paste a Claude Desktop, Cursor or
VS Code style config, or upload the JSON file. The app parses every server,
command, argument, environment key, header and tool list, then checks them
against a rule set built from the failure modes I kept seeing in real
configs: shell interpreters used as MCP commands, pipe-to-shell installs,
sudo, privileged containers with host networking or the root filesystem
mounted in, unpinned packages auto-installed by npx, overly broad paths,
hardcoded secrets in env blocks and Authorization headers, remote servers
over plain HTTP or with no auth at all, wildcard tool access, and
auto-approve settings that remove the human gate from write, delete, send
and execute tools.

The result is a score out of 100, a grade, a per-server capability list, and
findings ordered worst first, each with what is wrong and a concrete fix.
Scope the path to one project folder. Pin the package version. Reference the
secret from the environment and rotate the exposed one. Auto-approve
read-only tools only. One click exports a Markdown report or JSON findings
for a pull request or a team review. Secret values are flagged by key name
only and never appear in the report, which matters because the report is
the thing you share.

The aha moment was the sample comparison. The risky sample and the safe
sample do the same job. One scores near zero with critical findings, the
other scores in the 90s. The difference is four small choices: a scoped
path instead of `/`, a pinned version, a secret reference instead of a
pasted token, and auto-approve limited to reads. Most teams are one
afternoon of config hygiene away from the second score, and until now there
was no quick way to see which side of that line a config sits on.

Technically the app is deliberately boring, which is the point for a
security tool. The audit engine is one pure JavaScript module with no
network and no storage, shared between the browser UI and a Node test suite
that covers parsing, scoring and secret redaction. The config never leaves
the browser tab, so checking a config that contains a real token does not
create a second copy of that token on someone else's server. Hosting is
static files on AWS Amplify free tier, deployed with the Amplify skill from
the AWS Agent Toolkit. Expected running cost is zero within free tier
limits: no backend, no database, no paid APIs.

A tip that helped: treat the approval prompt as part of your security
model, not as friction. If a write tool is auto-approved, your permission
boundary is whatever the model decides at 2 AM. Keep reads fast and writes
gated.

What I would do differently: add a diff mode that compares two configs, so a
team can see the score change in a pull request before a new server lands,
and a rule pack for database servers that checks read-only connection
strings. The checker is a start. The habit it builds, reading the config
before trusting the agent, is the actual product.
