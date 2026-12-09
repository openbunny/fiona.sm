#let ym(year, month) = datetime(year: year, month: month, day: 1)

#let _interval(start, end) = {
  let index(d) = d.year() * 12 + d.month()
  (index(start), index(if end == none { datetime.today() } else { end }))
}

#let _length((a, b)) = calc.max(1, b - a)

#let format-months(months) = {
  let (years, rem) = (calc.quo(months, 12), calc.rem(months, 12))
  if years == 0 {
    [#months;m]
  } else if rem == 0 {
    [#years;y]
  } else {
    [#years;y #rem;m]
  }
}

#let merged-months(spans) = {
  let merged = ()
  for (a, b) in spans.map(s => _interval(..s)).sorted(key: iv => iv.first()) {
    if merged.len() > 0 and a <= merged.last().last() {
      merged.last().last() = calc.max(merged.last().last(), b)
    } else {
      merged.push((a, b))
    }
  }
  merged.map(_length).sum()
}

#let duration(start, end) = format-months(_length(_interval(start, end)))

#let check-span(start, end) = {
  if start != none {
    assert(
      end == none or end >= start,
      message: "end " + repr(end) + " is before start " + repr(start),
    )
    assert(
      start <= datetime.today(),
      message: "start " + repr(start) + " is in the future",
    )
  }
}
