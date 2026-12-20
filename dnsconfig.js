D(
  "fiona.sm",
  REGISTRAR(),
  SERVICE("cloudflare"),
  DefaultTTL(21600),
  IGNORE("@", "A,AAAA"),
  CAA("@", "issue", "letsencrypt.org"),
  CAA("@", "iodef", "mailto:mail@fiona.sm"),
  CAA("@", "issuewild", ";"),
  CNAME(
    "protonmail2._domainkey",
    "protonmail2.domainkey.ddzoctpezmrmmwje5lwhiobj4k5v76jgqv6timvpz56yc4nwegm6q.domains.proton.ch."
  ),
  CNAME(
    "protonmail3._domainkey",
    "protonmail3.domainkey.ddzoctpezmrmmwje5lwhiobj4k5v76jgqv6timvpz56yc4nwegm6q.domains.proton.ch."
  ),
  CNAME(
    "protonmail._domainkey",
    "protonmail.domainkey.ddzoctpezmrmmwje5lwhiobj4k5v76jgqv6timvpz56yc4nwegm6q.domains.proton.ch."
  ),
  CNAME("www", "fiona.sm.", CF_PROXY_ON, TTL(1)),
  MX("@", 10, "mail.protonmail.ch."),
  MX("@", 20, "mailsec.protonmail.ch."),
  TXT("_dmarc", "v=DMARC1; p=quarantine; rua=mailto:mail@fiona.sm"),
  TXT("@", "protonmail-verification=0cc176c893da28c5abcf8070f74c15a264f6eefc"),
  TXT("@", "v=spf1 include:_spf.protonmail.ch ~all")
)
