#import "dates.typ": check-span, duration, format-months, merged-months, ym

#let _above-title = 6.45pt
#let _above-org = 6.95pt
#let _title-to-detail = 6.45pt
#let _title-to-note = 5.95pt
#let _title-to-body = 4.95pt
#let _detail-to-body = 2.88pt
#let _list-spacing = 2.88pt
#let _text-to-keywords = 5.95pt

#let _body-gap(detail) = v(
  if detail == none { _title-to-body } else { _detail-to-body },
)

#let cv(
  name: "",
  contacts: (),
  pgp: none,
  headline: [CV],
  keywords: (),
  description: none,
  body,
) = {
  assert(name != "", message: "cv needs a name")
  assert(contacts.len() > 0, message: "cv needs at least one contact")
  assert(
    pgp == none
      or pgp.match(regex("^([0-9A-Fa-f]{40}|[0-9A-Fa-f]{64})$")) != none,
    message: "pgp must be a 40- or 64-digit hexadecimal fingerprint",
  )
  let footer = (
    if pgp != none {
      (
        "OpenPGP mail key "
          + upper(pgp).clusters().chunks(4).map(array.join).join(" ")
      )
    },
    sys.inputs.at("commit", default: none),
  ).filter(field => field not in (none, ""))
  set document(
    title: [#name – #headline],
    author: name,
    description: description,
    keywords: keywords,
  )
  set page(
    paper: "a4",
    margin: (x: 12mm, top: 11mm, bottom: 12mm),
    footer: pdf.artifact(kind: "footer", align(center, text(
      font: "DejaVu Sans Mono",
      size: 6.5pt,
      fill: luma(90),
      footer.join(" · "),
    ))),
    footer-descent: 4.3mm,
  )
  set text(font: "Libertinus Serif", size: 9pt, lang: "en", region: "US")
  set par(leading: 5.58pt, spacing: 0pt)
  set block(spacing: 0pt)
  set list(marker: [–], indent: 8pt, body-indent: 3.6pt, spacing: _list-spacing)
  show link: it => it.body
  show title: it => text(size: 16pt, weight: "bold", it.body)
  show heading: it => text(
    size: if it.level == 1 { 9.5pt } else { 9pt },
    weight: "bold",
    it.body,
  )
  {
    set align(center)
    title(name)
    v(9.8pt)
    text(size: 9.5pt, headline)
    v(7.22pt)
    text(size: 8pt, contacts.join([ · ]))
  }
  body
  context {
    let pages = counter(page).final().first()
    assert(
      pages == 1,
      message: "cv has " + str(pages) + " pages; the limit is 1",
    )
  }
}

#let _sections = counter("cv-section")

#let section(title, total: true, gap: 5pt, content) = {
  _sections.step()
  v(6pt)
  heading(depth: 1, {
    title
    if total {
      context {
        let n = _sections.get().first()
        let spans = query(<cv-span>)
          .map(m => m.value)
          .filter(v => v.section == n)
        if spans.len() > 0 {
          let months = merged-months(spans.map(v => (v.start, v.end)))
          [ · #format-months(months)]
        }
      }
    }
  })
  v(4.5pt)
  line(length: 100%, stroke: 0.4pt + luma(150))
  v(gap)
  block(content)
}

#let summary(title, tools, topics, body) = section(
  title,
  total: false,
  gap: 3pt,
  {
    body
    v(_text-to-keywords)
    block({
      set par(leading: 4.4pt)
      text(size: 8pt)[#tools.join(" · ") \ #topics.join(" · ")]
    })
  },
)

#let _timeline(title, date, start, end, above, detail) = {
  v(above, weak: true)
  check-span(start, end)
  if start != none {
    context [#metadata((
      section: _sections.get().first(),
      start: start,
      end: end,
    )) <cv-span>]
  }
  grid(
    columns: (1fr, auto),
    column-gutter: 4mm,
    heading(depth: 2, title),
    [#date#if start != none [ · #duration(start, end)]],
  )
  if detail != none {
    v(_title-to-detail)
    text(size: 8pt, fill: luma(40), detail)
  }
}

#let role(title, note: none, body) = {
  v(_above-title)
  heading(depth: 2, "• " + title)
  if note != none {
    v(_title-to-note)
    text(size: 8pt, note)
  }
  _body-gap(note)
  body
}

#let entry(
  title,
  date,
  org: none,
  location: none,
  start: none,
  end: none,
  above: auto,
  body,
) = {
  let detail = if org != none [#org#if location != none [, #location]]
  let default = if org == none { _above-title } else { _above-org }
  _timeline(
    title,
    date,
    start,
    end,
    if above == auto { default } else { above },
    detail,
  )
  _body-gap(detail)
  body
}

#let employer(
  org,
  date,
  location: none,
  start: none,
  end: none,
  note: none,
  roles,
) = {
  _timeline(
    [#org#if location != none [ · #location]],
    date,
    start,
    end,
    _above-org,
    note,
  )
  set heading(offset: 1)
  roles
}
