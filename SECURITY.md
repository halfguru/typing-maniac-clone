# Security Policy

## Supported Versions

Only the latest deployed version of the game is supported with security updates.

## Reporting a Vulnerability

Please do **not** open a public issue for security problems.

Report privately via GitHub's **Security → Report a vulnerability** flow for this repository (Security Advisories). Include:

- A description of the issue and potential impact
- Steps to reproduce or a proof of concept
- Affected browser/environment
- Any suggested remediation

## Scope

The game is a static client-side application with no backend or stored user data. Relevant issues include:

- Cross-site scripting or unsafe HTML injection in the client
- Malicious dependency or build-pipeline compromise
- Supply-chain issues in GitHub Actions or published assets

Out of scope: cheating/automating the game locally, gameplay balance, and issues in the original 2009 Flash game assets (see `THIRD_PARTY_NOTICES.md`).
