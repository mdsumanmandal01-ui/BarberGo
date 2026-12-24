# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in BarberGo, please report it responsibly by contacting the maintainers privately rather than opening a public issue.

Include:
- A description of the vulnerability and affected component.
- Steps to reproduce or a minimal proof of concept.
- Potential impact assessment.

## Security Architecture Highlights

- Passwords are hashed using Node.js `crypto.scrypt` with per-user random salts and constant-time verification.
- Project API keys are stored exclusively as SHA-256 hashes; raw keys are displayed only once upon creation or rotation.
- Sessions use HttpOnly, SameSite=Lax cookies (and `Secure` in production) backed by hashed session tokens in PostgreSQL.
- Login audit events strictly reject and redact passwords, OTPs, session tokens, and raw credentials.
- All diagnostic queries enforce project-level isolation based on authenticated user membership.
