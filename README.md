# MCP Permission Checker

Paste an MCP (Model Context Protocol) config. See what your AI agent can
actually do: shell access, broad file paths, hardcoded secrets, privileged
containers, plain HTTP remotes, wildcard tools and missing approval gates.
Get a score out of 100 and a concrete fix for every finding.

Everything runs in the browser. The config is never uploaded, stored or
tracked. Secret values are flagged by key name only and never appear in the
exported report.

Built fresh for the AWS Amplify Your Ideas hackathon, category
#workplace-efficiency. Deadline 15 Jan 2027, 11:59 PM PST.

## Run locally

```bash
npm start          # serves http://localhost:8000
npm test           # parser and risk-rule tests, Node built-in runner
```

No dependencies, no build step, no API keys.

## What the results show

- Score out of 100 with a score bar and grade.
- Permission matrix: every server against shell, filesystem, network,
  secrets, write, database and privileged capabilities, plus capability
  chips per server.
- Approval-gate checklist: pass, check or fix per server, based on
  auto-approve and wildcard tool access.
- Before and after fix preview. Config values are never copied into it,
  so secret values cannot leak there.
- Findings worst first, filterable by severity, each with a copy-fix
  button. Export as Markdown or JSON, copy a summary, or print it.
- Clear button returns to an empty state with one-click samples.
  Ctrl+Enter runs the check. Fully responsive and keyboard accessible.

## Demo in under 2 minutes

1. Open the app. The risky sample is preloaded and already checked: score
   0, grade F, critical findings first.
2. Point at the permission matrix, then the approval-gate checklist
   failing on auto-approved write and delete tools.
3. Scroll the before and after preview. Note the token fix shows
   `${GITHUB_TOKEN}`, never the value.
4. Filter findings to Critical. Copy one fix.
5. Click "Load safe sample". Same job, scoped path, pinned version, secret
   referenced from the environment. Score jumps to the 90s, checklist
   passes, preview is empty.
6. Download the Markdown report. Note the secret value is not in it.

## Screenshots

![Desktop, risky sample](docs/screenshot-desktop.png)

![Mobile](docs/screenshot-mobile.png)

Full deploy and submission steps for Sush are in
[docs/deploy-checklist.md](docs/deploy-checklist.md). Suggested GitHub
repo name, description and topics are in
[docs/repo-metadata.md](docs/repo-metadata.md).

## Architecture

- `src/audit.js` - pure parser and risk rules. Same file runs in the browser
  and under Node tests. No network, no storage.
- `src/app.js` - UI wiring: paste, upload, samples, matrix, checklist,
  preview, severity filters, copy fix, export and print.
- `index.html`, `src/styles.css` - static shell, deployable as-is on
  Amplify Hosting free tier.
- `samples/` - risky and safe example configs used by the tests.
- `tests/audit.test.js` - Node test suite for parser, scoring and redaction.

## Deploy on Amplify (Sush steps, needs his AWS account)

Rules require a live public Amplify URL and proof the Amplify skill in the
AWS Agent Toolkit was installed and used. Neither can be done without
Sush's own AWS account, so nothing here claims deployment.

1. Create a builder.aws.com profile and an AWS account (free tier; signup
   may ask for a card, rules say no purchase is necessary and the free tier
   does not switch to paid without consent).
2. Install the AWS CLI v2, then install the skill and keep the terminal log
   as proof:
   `aws agent-toolkit add-skill --skill-name aws-amplify`
   then `aws agent-toolkit list-installed-skills`. Save output to
   `docs/agent-toolkit-proof.txt` in the public repo.
3. In this folder, ask the coding agent to deploy, or run the documented
   commands: `aws amplifygen3 create --name mcp-permission-checker`, then
   `aws amplifygen3 deploy`. Keep the preview URL, then deploy production
   only after checking the preview.
4. Push this folder to a public GitHub repo (MIT licence included).
5. Record a demo video under 3 minutes. Say the competition name out loud
   and start the description with `#AWSAmplifyCompetition`.
6. Publish the 500+ word Builder Center article from
   `docs/submission-draft.md`, fill in the live URL, repo and video links,
   and tag the project `#workplace-efficiency`.
7. Submit before 15 Jan 2027, 11:59 PM PST (16 Jan, 1:44 PM Nepal time).
   Keep the app live through judging.

## Cost

Static files on Amplify free tier. Expected running cost USD 0 within free
tier limits. No backend, no database, no paid APIs.

## Licence

MIT.
