# Security policy

## Supported versions

Only the latest `main` branch and the latest published Docker image (`ghcr.io/atahan99/steam-library-matrix:latest`) get fixes. Update to them before reporting.

## Reporting a vulnerability

Report it privately through GitHub: open the repository's Security tab and choose "Report a vulnerability". Please do not open a public issue for security problems.

Include the version or image tag, the steps to reproduce, and what an attacker could do with it.

## Threat model

The app is meant to be self-hosted on a trusted LAN and has no authentication by design. Exposing it to the internet is out of scope. See [docs/security.md](docs/security.md) for what the app does and does not protect against.
