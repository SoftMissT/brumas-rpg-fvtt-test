# Security Policy

## Supported Versions

This project is currently in pre-release (`0.0.x`) targeting Foundry VTT `13.350 – 14.x`. Only the latest commit on `main` is actively maintained.

## Reporting a Vulnerability

If you discover a security issue (such as XSS in chat cards/templates, unsafe HTML rendering, or privilege escalation between player and GM roles):

1. **Do not** open a public issue with exploit details.
2. Use GitHub's **Private Vulnerability Reporting** (Security → Advisories → *Report a vulnerability*) on this repository, or contact the maintainer directly.
3. Include a minimal reproduction, affected Foundry VTT version, and impact summary.

## Scope Notes

- This system runs locally inside Foundry VTT and makes no external network requests at runtime.
- No user credentials, tokens, or personal data are collected or transmitted by this system.
