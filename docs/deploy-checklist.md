# Deploy and submission checklist (Sush steps)

Prep is done locally. Nothing is deployed, pushed or submitted yet.
Every step below needs Sush's own accounts. Do not share passwords,
one-time codes or card details in chat.

Deadline: 15 Jan 2027, 11:59 PM PST, which is 16 Jan 2027, 1:44 PM
Nepal time. Submit a day early if possible. Keep the app live through
judging (winners week of 22 Feb 2027).

## 1. Builder Center profile

- [ ] Create or sign in to a profile at builder.aws.com (must be 18+).
- [ ] Confirm the competition entry form fields and category list there.
      Our category: workplace-efficiency, tag #workplace-efficiency.
- [ ] Check the payout method shown for winners and note it down.
      Payout rail was not stated in the public rules we read. Winners
      complete a US tax form (W-8 for non-US) or lose the prize.

## 2. AWS account, free tier

- [ ] Create an AWS account in your own name if you do not have one.
      Signup may ask for a card for identity checks. Rules say no
      purchase is necessary and free tier does not switch to paid
      without consent.
- [ ] Set a billing alarm at USD 1 so any surprise charge is caught.
- [ ] Pick one region and stay in it, for example us-east-1.

## 3. Agent Toolkit Amplify skill proof

Rules require proof the Amplify skill in the AWS Agent Toolkit was
installed and used. Keep the terminal output.

- [ ] Install AWS CLI v2 and sign in with your own credentials.
- [ ] Run: `aws agent-toolkit add-skill --skill-name aws-amplify`
- [ ] Run: `aws agent-toolkit list-installed-skills`
- [ ] Save both outputs, with the date, into
      `docs/agent-toolkit-proof.txt` in the public repo. Remove any
      account ID, access key or email before committing it.
- [ ] Use the skill's documented deploy flow for the actual deploy,
      so the proof matches what was done.

## 4. Deploy to Amplify

Option A, Agent Toolkit flow (preferred, matches the proof):

- [ ] In this folder, follow the skill's commands, expected shape:
      `aws amplifygen3 create --name mcp-permission-checker`
      then `aws amplifygen3 deploy`
- [ ] Open the preview URL. Check risky sample scores 0 grade F,
      safe sample scores in the 90s, export works, mobile layout ok.
- [ ] Deploy production only after the preview check passes.
- [ ] Copy the live public URL into README and the article.

Option B, classic Amplify Hosting (fallback, amplify.yml is ready):

- [ ] Amplify console, Host a web app, connect the public GitHub repo
      or upload this folder as a manual deploy zip.
- [ ] Build spec: amplify.yml in repo root. It runs `npm run build`
      (static app, no build step) and serves index.html, src/, samples/.
- [ ] Deploy, open the URL, run the same checks as above.

Either way:

- [ ] Confirm the URL is public, no login, and loads on phone data.
- [ ] Do not delete the app until winners are announced.

## 5. Public GitHub repo

- [ ] Create a public repo. Suggested name and text are in
      docs/repo-metadata.md.
- [ ] Push this folder. MIT LICENSE is included, .gitignore is set.
- [ ] Confirm no secrets: the risky sample token is an obvious fake
      demo value, and reports never contain secret values.
- [ ] Add the live Amplify URL as the repo website.
- [ ] Add screenshots from docs/ to the README if the form asks.

## 6. Demo video, under 3 minutes

Say the competition name out loud in the video. Start the video
description with #AWSAmplifyCompetition.

Script:

- 0:00 Say: "Built for the AWS Amplify Your Ideas competition. This is
  MCP Permission Checker."
- 0:10 Problem: copied MCP configs quietly give agents shell, root
  paths and pasted tokens.
- 0:25 Live app, risky sample preloaded: score 0, grade F. Show the
  permission matrix and the failing approval-gate checklist.
- 1:00 Findings filtered to Critical, copy one fix. Show the before
  and after preview, token shown as ${GITHUB_TOKEN}, never the value.
- 1:35 Load safe sample: same job, scoped path, pinned version,
  score in the 90s, checklist passes.
- 2:05 Download the Markdown report, note the secret value is absent.
- 2:20 How it works: pure JS audit engine, runs in the browser,
  config never uploaded, hosted static on Amplify free tier.
- 2:45 Close with the live URL and repo name on screen.

- [ ] Upload public or unlisted as the form requires, copy the link.

## 7. Builder Center article, 500+ words

Draft is in docs/submission-draft.md. Rewrite it in your own words
before posting, do not paste it as-is.

- [ ] Fill in live URL, repo URL and video URL.
- [ ] Keep the running-cost statement: static files on Amplify free
      tier, expected cost USD 0 within free tier limits, no backend,
      no database, no paid APIs.
- [ ] Mention Agent Toolkit Amplify skill use and link the proof file.
- [ ] Tag the project #workplace-efficiency, one category only.
- [ ] Word count at least 500 after your rewrite.

## 8. Submit

- [ ] Entry form: project name MCP Permission Checker, category
      workplace-efficiency, live Amplify URL, public repo URL,
      video URL, article URL.
- [ ] One-line pitch: Paste an MCP config, see what your AI agent can
      actually do, get a score and a fix for every risky permission.
- [ ] Submit before 16 Jan 2027, 1:44 PM Nepal time.
- [ ] Screenshot the confirmation page and save it.
- [ ] Keep app, repo, video and article public through judging.

## Cost statement

Static site on AWS Amplify free tier. Expected running cost USD 0
within free tier limits. No backend, no database, no paid APIs, no
analytics. The only possible cost is if free tier limits are exceeded,
which the USD 1 billing alarm is there to catch.
