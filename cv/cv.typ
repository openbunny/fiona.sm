#import "template.typ": cv, employer, entry, role, section, summary
#import "dates.typ": span

#let data = json("cv.json")

#let _bullets(items) = if items.len() > 0 { list(..items) }

#let _entry(item, org: none, location: none) = {
  let period = span(item.dates)
  entry(
    item.title,
    period.label,
    org: org,
    location: location,
    start: period.start,
    end: period.end,
    above: if "spaceAbovePt" in item { item.spaceAbovePt * 1pt } else { auto },
    _bullets(item.bullets),
  )
}

#let contact = data.contact

#show: cv.with(
  name: data.name,
  contacts: (
    link("mailto:" + contact.email, contact.email),
    link("tel:" + contact.phone.replace(regex("[ -]"), ""), contact.phone),
    link(contact.linkedin.url, contact.linkedin.label),
    contact.languages,
  ),
  headline: data.headline,
  description: data.description,
  keywords: data.tools + data.topics.map(lower),
  pgp: data.pgp,
)

#summary(data.summary.title, data.tools, data.topics, data.summary.text)

#section(
  data.experience.title,
  {
    for company in data.experience.employers {
      let period = span(company.dates)
      employer(
        company.name,
        period.label,
        location: company.location,
        start: period.start,
        end: period.end,
        note: company.at("note", default: none),
        {
          for job in company.roles {
            if "dates" in job {
              _entry(job)
            } else {
              role(
                job.title,
                note: job.at("note", default: none),
                _bullets(job.bullets),
              )
            }
          }
        },
      )
    }
  },
)

#section(
  data.projects.title,
  total: false,
  { for item in data.projects.entries { _entry(item) } },
)

#section(
  data.education.title,
  total: false,
  {
    for item in data.education.entries {
      _entry(item, org: item.org, location: item.location)
    }
  },
)
