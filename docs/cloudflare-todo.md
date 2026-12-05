# Cloudflare migration checklist

`https://fiona.sm` is canonical; `www.fiona.sm` redirects to it. 101domain remains the registrar; the `.sm` parent delegates `fiona.sm` to Cloudflare's nameservers and Cloudflare serves the site. Run `dig NS fiona.sm` and `curl -sI https://fiona.sm/` for the live state.

The Nix shell provides `cf`, Cloudflare's CLI, for zone, bot and certificate settings that Wrangler and `cloudflared` do not cover. Log in with `cf auth login --use-keyring`, which keeps the credential in the macOS Keychain, and run `cf auth logout` when done.

## Prepared on Cloudflare

- [x] Create the full `fiona.sm` zone on the Free plan. Cloudflare assigned `jerome.ns.cloudflare.com` and `mira.ns.cloudflare.com`.
- [x] Copy every non-Vercel record visible in the supplied 101domain screenshots. The owner confirmed there are no additional registrar records. Direct queries to the old and new authoritative nameservers match for both Proton MX records, Proton verification, SPF, `_dmarc`, and all three DKIM CNAMEs. The three effective CAA entries are present; [Cloudflare also publishes CAA entries for its certificate authorities](https://developers.cloudflare.com/ssl/edge-certificates/caa-records/#caa-records-added-by-cloudflare).
- [x] Exclude the Vercel apex A records `216.150.1.1` and `216.150.16.1` and the Vercel `www` CNAME. Cloudflare created the proxied Worker custom-domain record for `fiona.sm` as `AAAA 100::`; `www` is a proxied CNAME to `fiona.sm`.
- [x] Attach the verified `fiona-sm` Worker to `fiona.sm` and declare that route in `wrangler.jsonc`. `bun run deploy` verified the signed canary and post manifest before upload. `workers.dev` and preview URLs remain disabled.
- [x] Create Cloudflare Page Rules that permanently redirect `www.fiona.sm/*` to `https://fiona.sm/$1` and `http://fiona.sm/*` to `https://fiona.sm/$1`. [Page Rule wildcards can include the query string](https://developers.cloudflare.com/rules/page-rules/reference/wildcard-matching/); verify path and query preservation after activation.
- [x] Check DNSSEC feasibility for `.sm`. The signed root zone has no DS record for `.sm`, and `.sm` nameservers return no DNSKEY. A DS record for `fiona.sm` therefore cannot establish a publicly validated chain. Evidence: `dig +dnssec DS sm. @a.root-servers.net` and `dig +dnssec DNSKEY sm. @dns.intelcom.sm`; see [IANA's `.sm` delegation](https://www.iana.org/domains/root/db/sm.html) and [Cloudflare's DNSSEC requirements](https://developers.cloudflare.com/dns/dnssec/). Do not enable DNSSEC for this zone or add a DS record at 101domain.
- [x] Run `just check` and `just bun-e2e` locally. The local end-to-end suite covers the exported site and headers. The Cloudflare upload is from an uncommitted checkout and is not a repository release.

## DNS records staged at Cloudflare

Cloudflare holds the Proton MX, verification, SPF, and DKIM records, the DMARC record, and the three original CAA records. Cloudflare manages the zone NS and SOA records, the apex Worker record, and the proxied `www` CNAME. The old Vercel website records are absent. Query `jerome.ns.cloudflare.com` with `dig` to inspect the live values.

Cloudflare publishes additional CAA authorizations for its Universal SSL certificate authorities, including wildcard issuance. The prior `issuewild ";"` entry remains present, but it is no longer the only wildcard policy entry. This is [Cloudflare's documented behavior](https://developers.cloudflare.com/ssl/edge-certificates/caa-records/#caa-records-added-by-cloudflare) for a full zone using Universal SSL.

The owner confirmed the 101domain record list contains no entries outside the screenshots. A public DNS zone transfer was refused; the confirmation and direct queries are the inventory evidence.

## Analytics replacement

- [x] Compare the former Vercel measurements with Cloudflare. [Free-plan HTTP Traffic](https://developers.cloudflare.com/analytics/account-and-zone-analytics/zone-analytics/#free-plan) reports requests, bandwidth, and unique visitors, including crawlers and threats; it does not replace browser page views or Web Vitals. Wrangler's OAuth token can query the zone through Cloudflare GraphQL, but the migration API token lacks zone analytics read permission.
- [x] Prepare and deploy [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/about/) in the production CSP and `/privacy`. It measures page views and [Core Web Vitals](https://developers.cloudflare.com/web-analytics/data-metrics/core-web-vitals/) but [does not support custom events](https://developers.cloudflare.com/web-analytics/faq/#does-web-analytics-support-custom-events), so the former `copy`, `citation-click`, and `post-read` events are omitted. Its [beacon](https://developers.cloudflare.com/web-analytics/data-metrics/data-origin-and-collection/) loads from `static.cloudflareinsights.com`; automatic installation sends reports to the same-origin `/cdn-cgi/rum` endpoint. The application has no manual beacon script tag.
- [x] Add `fiona.sm` at [Web Analytics](https://dash.cloudflare.com/da3ce18220a32da9e5ea44310a9cee4f/web-analytics): select **Add a site**, choose `fiona.sm` from the hostname list, then select **Done**. Cloudflare [enables automatic setup by default](https://developers.cloudflare.com/web-analytics/get-started/#sites-proxied-through-cloudflare). The [RUM site API](https://developers.cloudflare.com/api/resources/rum/subresources/site_info/methods/create/) requires Account Settings Write, which the available CLI credentials lack. [Free-plan RUM excludes EU traffic by default](https://developers.cloudflare.com/speed/observatory/rum-beacon/#rum-excluding-eeaeu), which includes visitors connecting through Cyprus. The Free plan has [no per-page Web Analytics rules](https://developers.cloudflare.com/web-analytics/limits/#rules-limits); automatic injection covers the zone's HTML pages. Web Analytics was on for the zone on 2026-12-04 (`cf zones rum get -z fiona.sm`).
- [x] After activation, verify the public HTML contains one Cloudflare beacon with an integrity attribute, the public CSP allows only its exact external URL, and browser requests send to `/cdn-cgi/rum`. Check `/privacy` against the observed behavior. On 2026-12-04 a browser request to `/` received one `beacon.min.js/v…` script with a SHA-512 `integrity` attribute, and the CSP allows `https://static.cloudflareinsights.com/beacon.min.js/`. Confirm the `/cdn-cgi/rum` report in a browser's network panel.

## Your step at 101domain

- [x] At [101domain](https://my.101domain.com/), open **Manage Name Servers**, select `fiona.sm`, and continue. Submit the replacement of `ns1.101domain.com`, `ns2.101domain.com`, and `ns5.101domain.com` with exactly:

  ```text
  jerome.ns.cloudflare.com
  mira.ns.cloudflare.com
  ```

  Leave any additional nameserver boxes blank and select **Next** to submit. Follow [101domain's changing-nameservers guide](https://help.101domain.com/kb/changing-name-servers). This changes DNS authority, not the registrar. Do not edit individual DNS records at 101domain for this cutover; Cloudflare already holds their replacements.

- [x] Wait for 101domain to approve or process the submitted nameserver change. Its [nameserver guide](https://help.101domain.com/kb/changing-name-servers) says updates for some ccTLDs are processed manually but does not identify them.

[Cloudflare Universal SSL](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/enable-universal-ssl/#full-dns-setup) issues after zone activation; Cloudflare documents a range of 15 minutes to 24 hours. Staged DNS records protect the mail records, but cannot guarantee HTTPS availability immediately after the nameserver switch.

Wrangler's remote development session followed the existing Vercel route. A named Preview received no URL while preview URLs are disabled, and a temporary test Worker had no usable TLS address because this account has no registered `workers.dev` subdomain. Both temporary deployments were deleted. Use local Wrangler tests for changes and public checks for the live site.

## Agent checks after your step

- [x] Confirm the `.sm` parent delegates to the two Cloudflare nameservers and Cloudflare marks the zone active. Then check that apex and `www` resolve and serve HTTPS over IPv4 and IPv6, and that the edge certificate covers both hostnames (`fiona.sm` and `*.fiona.sm`).
- [x] Verify authoritative and public MX, TXT, DKIM, DMARC, and CAA answers against the staged values. Confirm no DS record was added for `fiona.sm`; `.sm` does not publish the DNSSEC chain needed to validate it. Checked on 2026-12-04: `cf dns records list` and `dig` against `jerome.ns.cloudflare.com`, 1.1.1.1 and 8.8.8.8 agree on both Proton MX records, SPF, Proton verification, DMARC `p=quarantine`, the three DKIM CNAMEs, the three original CAA entries plus Cloudflare's CA entries, and NS `jerome` and `mira`; DNSSEC is disabled and no DS record exists.
- [ ] Verify TLS, `/`, `/blog`, `/canary`, `/fiona.asc`, `/posts.asc`, `/feed.xml`, WKD, social images, `www` and HTTP redirects with paths and query strings, security headers, and missing signed archives against the public site. Check the signed article text against the published post manifest. `www` redirects with path and query preserved. `http://fiona.sm/blog?x=1` answers `301` to `https://fiona.sm/blog?x=1` since 2026-12-04, with Always Use HTTPS on; the served `robots.txt` is the site's own, with its `Content-Signal` line, and `/canary` carries no email-obfuscation markup. `/` returned doubled `Cache-Control` and `X-Robots-Tag` values because the default `/*` rule applied after the `/` rule; after deploying the split default rules (see [deployment](deployment.md#github-ci-deploys-production)), check that `/` serves one `Cache-Control` and one `Link` value and no `X-Robots-Tag`, which the site no longer sends.
- [x] Deploy from GitHub CI (`docs/deployment.md`). The `fiona-sm github deploy` account token, limited to **Account, Workers Scripts, Edit** and **Zone, Workers Routes, Edit** on `fiona.sm`, is the `production` environment's `CLOUDFLARE_API_TOKEN`. CI deployed `0653ef7` on 2026-12-04 at 10:28 UTC; Workers Builds was then disconnected in the dashboard and removed from the Cloudflare GitHub app's repository access.
- [ ] Retire the Vercel project. Its Git connection was removed on 2026-12-04, and `curl -sI https://fiona.sm/` answers `server: cloudflare` with a `cf-ray`. The repository no longer carries `vercel.json` or the `VERCEL` branches in `next.config.ts`; delete the project in the Vercel dashboard. Delete the migration token, the Workers Builds token and the two dashboard-assistant tokens under **My Profile**, **API Tokens**.
- [x] Review the local migration changes before any repository release. The migration is committed (`feat: Migrate hosting from Vercel to Cloudflare Workers`).

## Your mail check after activation

- [ ] Send a message from a non-Proton address to `mail@fiona.sm`, confirm it arrives in Proton, and reply to confirm outbound delivery. DNS answers alone cannot prove mail delivery.

## Merge gate

- [x] `just quality` reported the [braces advisory](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm), which had no fixed release. OSV no longer reports it against braces 3.0.3, so `osv-scanner.toml` carries no ignore. The five advisories with fixed versions are resolved through `overrides` in `package.json`.
- [x] Run CodeRabbit against tracked and untracked migration changes under the `openbunny` plan. Its review found a preview configuration mismatch and duplicate reports of the `/blog/page/1` redirect mismatch. Both changes are applied locally; a fresh follow-up review completed with no findings. `just check` and the local Wrangler end-to-end suite passed after the fixes.
