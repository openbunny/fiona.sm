# Cloudflare

Cloudflare is the authoritative DNS for `fiona.sm`, terminates its TLS and
serves the site from Workers static assets ([deployment](deployment.md)). The
zone settings are live configuration outside the repository, and they are part
of the site's integrity contract: a feature that rewrites HTML, scripts or
images changes bytes that the per-page CSP hashes, the image content names and
the signed post text cover (AGENTS.md §5, §7, §10), and a feature that
challenges or blocks clients contradicts the site's policy of blocking no
crawler or agent. This document is the owner's and a reviewer's reference for
the required zone state and for reading it back.

## Usage

1. Read the public state. Both commands make network requests:

   ```sh
   dig NS fiona.sm
   ```

   ```sh
   curl -sI https://fiona.sm/
   ```

2. The owner logs in to `cf`, Cloudflare's CLI in the Nix shell, which keeps the
   credential in the macOS Keychain:

   ```sh
   cf auth login --use-keyring
   ```

3. Read the zone settings, bot management, Certificate Transparency alerting,
   Web Analytics and DNS records, and compare them with
   [zone settings](#zone-settings) and [DNS and mail](#dns-and-mail):

   ```sh
   cf zones settings get <zone-id> -z fiona.sm
   ```

   ```sh
   cf bot-management get -z fiona.sm
   ```

   ```sh
   cf ssl ct-alerting get -z fiona.sm
   ```

   ```sh
   cf zones rum get -z fiona.sm
   ```

   ```sh
   cf dns records list -z fiona.sm
   ```

4. Log out:

   ```sh
   cf auth logout
   ```

5. To change the zone, an agent proposes the change and the owner applies it:
   DNS records as a diff to [`dnsconfig.js`](../dnsconfig.js), every other
   setting in the Cloudflare dashboard. No agent holds a Cloudflare credential.
   `just check-dns` validates the file offline and runs in `just check`. The
   owner previews and applies a change with a token in a gitignored `creds.json`
   that names the `cloudflare` provider:

   ```sh
   dnscontrol preview
   ```

   ```sh
   dnscontrol push
   ```

## Concepts

### Zone and routing

101domain is the registrar; the `.sm` parent delegates `fiona.sm` to
`jerome.ns.cloudflare.com` and `mira.ns.cloudflare.com`. The zone is on the Free
plan. `https://fiona.sm` is canonical. The apex is the `fiona-sm` Worker's
proxied custom-domain record (`AAAA 100::`), declared as a route in
`wrangler.jsonc`, which also keeps `workers_dev` and `preview_urls` disabled;
`www` is a proxied CNAME to the apex. Two Page Rules redirect permanently,
`www.fiona.sm/*` and `http://fiona.sm/*` to `https://fiona.sm/$1`, which
[includes the query string](https://developers.cloudflare.com/rules/page-rules/reference/wildcard-matching/).
The account has no `workers.dev` subdomain and no preview deployment, so a
change is tested with local Wrangler (`bun run start`) before CI deploys it.
Deployment uses one Cloudflare API token, the `production` environment's
`CLOUDFLARE_API_TOKEN`
([deployment](deployment.md#github-ci-deploys-production)); on 2026-12-09 the
owner confirmed under **My Profile**, **API Tokens** that it is the account's
only token, the migration, Workers Builds and dashboard-assistant tokens having
been deleted. On 2026-12-09 `curl -sI https://fiona.sm/` returned one
`Cache-Control` and one `Link` header, so no default `_headers` rule repeats the
`/` rule's values, and `fiona-sm.vercel.app`, the former Vercel host, answered
`404` with `DEPLOYMENT_NOT_FOUND`.

### DNS and mail

`dnsconfig.js` declares every record except the apex, which the Worker's custom
domain owns and the file ignores. The zone holds Proton Mail's two MX records,
its verification TXT record, SPF ending in `-all`, three DKIM CNAMEs and DMARC
with `p=reject` and aggregate reports sent to `mail@fiona.sm`
(`rua=mailto:mail@fiona.sm`, the address the zone's CAA `iodef` and Certificate
Transparency alerts use), plus three CAA records, including `issuewild ";"`. For
a full zone with Universal SSL, Cloudflare
[adds CAA entries for its certificate authorities](https://developers.cloudflare.com/ssl/edge-certificates/caa-records/#caa-records-added-by-cloudflare),
wildcard issuance included, so `issuewild ";"` is not the only wildcard policy
entry. On 2026-12-04 `cf dns records list` and `dig` against
`jerome.ns.cloudflare.com`, 1.1.1.1 and 8.8.8.8 agreed on every one of these
records; on 2026-12-09 the DNS-over-HTTPS answers of 8.8.8.8 still matched
`dnsconfig.js`. On 2026-12-09 the owner confirmed delivery in both directions: a
message from a non-Proton address to `mail@fiona.sm` arrived in Proton, and the
reply from Proton arrived at the sender.

The DMARC policy carries no `sp` tag, so `p=reject` also governs every
subdomain. `news.fiona.sm` has no records: before Buttondown sends from it, the
zone needs the DKIM records Buttondown issues for that domain, or receivers
reject the newsletter.

DNSSEC is off, and `fiona.sm` has no DS record at 101domain. The root zone
publishes no DS record for `.sm` and the `.sm` nameservers return no DNSKEY
(`dig +dnssec DS sm. @a.root-servers.net`,
`dig +dnssec DNSKEY sm. @dns.intelcom.sm`), so a DS record for `fiona.sm` cannot
form a validated chain
([IANA `.sm` delegation](https://www.iana.org/domains/root/db/sm.html),
[Cloudflare DNSSEC](https://developers.cloudflare.com/dns/dnssec/)).

### Zone settings

The owner applied these settings on 2026-12-04, and turned off Network Error
Logging and Speed Brain on 2026-12-07. On 2026-12-09 `/`, `/blog`, `/canary` and
`/cv` returned no `NEL`, `Report-To` or `Speculation-Rules` header;
`http://fiona.sm/` and `https://www.fiona.sm/` answered `301` to
`https://fiona.sm/`; the origin negotiated TLS 1.3 and 1.2, refused TLS 1.1, and
advertised `h3`.

| State | Setting                                                                                                                                                                                                                                                                               | Reason                                                                                                                      |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Off   | `rocket_loader`, `polish`, `email_obfuscation`, `automatic_https_rewrites`, `server_side_exclude`, `fonts`, any HTML minification                                                                                                                                                     | Each rewrites HTML, scripts or images                                                                                       |
| Off   | Zaraz and any other script injection                                                                                                                                                                                                                                                  | Changes the bytes the CSP meta hashes                                                                                       |
| Off   | Network Error Logging, Speed Brain                                                                                                                                                                                                                                                    | They add `NEL`, `Report-To` and `Speculation-Rules`, which `out/_headers` does not declare; CI's `verify` job fails on them |
| Off   | `browser_check`; Bot Fight Mode and its JavaScript detections (`fight_mode`, `enable_js` false); AI Labyrinth (`crawler_protection` `disabled`); managed robots.txt and Bot Preference Sync (`is_robots_txt_managed`, `bot_preference_sync_enabled` false); `cf_robots_variant` `off` | Each challenges or steers crawlers and agents                                                                               |
| On    | Every AI crawler and agent category `disabled`, which allows it                                                                                                                                                                                                                       | Blocks no crawler or agent                                                                                                  |
| On    | `security_level` `essentially_off`, `always_use_https`, `min_tls_version` 1.2, `tls_1_3`, `early_hints`, `http3`                                                                                                                                                                      | Transport and challenge policy                                                                                              |
| On    | Certificate Transparency alerts to `mail@fiona.sm`                                                                                                                                                                                                                                    | Reports certificates issued for the zone                                                                                    |
| On    | Crawler Hints (dashboard: Caching, Configuration)                                                                                                                                                                                                                                     | Notifies search engines of changed content                                                                                  |
| On    | Web Analytics with automatic setup (dashboard)                                                                                                                                                                                                                                        | The one accepted rewrite, below                                                                                             |

Step 3 reads the named setting keys, bot management, Certificate Transparency
alerting and Web Analytics. The response headers from step 1 show whether
Network Error Logging and Speed Brain are off. Crawler Hints and Web Analytics
are switched in the dashboard.

### Web Analytics

[Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/about/)
injects its beacon at the edge before `</body>`, outside every `<article>`, with
an integrity attribute, and the production CSP names its host and path
(AGENTS.md §5); the beacon reports to the same-origin `/cdn-cgi/rum`. On
2026-12-04 a request to `/` received one `beacon.min.js/v…` script with a
SHA-512 `integrity` attribute. It measures page views and
[Core Web Vitals](https://developers.cloudflare.com/web-analytics/data-metrics/core-web-vitals/)
and
[supports no custom events](https://developers.cloudflare.com/web-analytics/faq/#does-web-analytics-support-custom-events).
On the Free plan it
[allows no per-page rules](https://developers.cloudflare.com/web-analytics/limits/#rules-limits),
so it covers every HTML page, and it
[excludes EU traffic by default](https://developers.cloudflare.com/speed/observatory/rum-beacon/#rum-excluding-eeaeu).
`/privacy` describes this behavior.
