# Security

## Supported versions

Only the latest release gets fixes. Update to it before reporting.

## Reporting a vulnerability

Please don't open a public issue for a security problem.

Report it privately through GitHub: on the repository's **Security** tab, choose
**Report a vulnerability**. Include:

- what the problem is and what an attacker could do with it
- steps to reproduce, or a proof of concept
- the RaceOrbit version and your Windows version

You'll get a reply within a week. Once a fix is released, you're welcome to be credited in
the release notes.

## How the app is protected

- The web side can only load the app's own scripts (strict Content Security Policy) and
  connect to a fixed list of data hosts.
- Native permissions are scoped: the app can fetch and open links only for the news
  site, and has no file-system or shell access from the web side.
- Native commands take no paths or URLs, and check which window called them.
- Remote text (news, race data) is never rendered as HTML.
