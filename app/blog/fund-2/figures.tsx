import series from "./series.json"
import type { ReactElement, ReactNode } from "react"

const ink = "var(--ink)"
const blue = "var(--ink-mid)"
const paper = "var(--paper)"

export function Identifier({
  children,
}: {
  readonly children: string
}): ReactElement {
  return <code className="font-mono whitespace-nowrap">{children}</code>
}

function Plot({
  title,
  description,
  ticks,
  children,
  axis,
  labels,
}: {
  readonly title: string
  readonly description: string
  readonly ticks: readonly number[]
  readonly children: (y: (value: number) => number) => ReactNode
  readonly axis: string
  readonly labels?: readonly [string, string]
}): ReactElement {
  const top = 16
  const bottom = 232
  const y = (value: number) =>
    bottom - ((bottom - top) * value) / Math.max(...ticks)
  return (
    <div className="fund-2-plot font-display text-ink lining-nums tabular-nums">
      <p className="text-[1.125rem] leading-tight font-bold md:text-[1.25rem]">
        {title}
      </p>
      {labels ? <Key labels={labels} /> : null}
      <div className="mt-2 mr-1 ml-7">
        <svg
          role="img"
          aria-label={description}
          width="100%"
          height="267"
          overflow="visible"
          fill={ink}
          fontSize="15"
          textAnchor="middle"
        >
          {ticks.map((t) => (
            <g key={t} transform={`translate(0 ${y(t)})`}>
              <line x2="100%" stroke="var(--line)" />
              <text x="-7" y="5" textAnchor="end">
                {String(t).replace("-", "−")}
              </text>
            </g>
          ))}
          {children(y)}
        </svg>
      </div>
      <p className="text-center text-[1rem] leading-tight">{axis}</p>
    </div>
  )
}

function column(index: number, count: number): string {
  return `${(100 * (index + 0.5)) / count}%`
}

function Dot({
  y,
  square = false,
}: {
  readonly y: number
  readonly square?: boolean
}): ReactElement {
  return square ? (
    <rect
      x="-3.75"
      y={y - 3.75}
      width="7.5"
      height="7.5"
      fill={paper}
      stroke={ink}
      strokeWidth="2"
    />
  ) : (
    <circle cy={y} r="4.5" fill={blue} stroke={paper} />
  )
}

function Interval({
  values,
  y,
  square = false,
}: {
  readonly values: readonly [number, number, number]
  readonly y: (value: number) => number
  readonly square?: boolean
}): ReactElement {
  const [low, mean, high] = values
  const lower = y(low)
  const upper = y(high)
  return (
    <g>
      <path
        d={`M-4 ${lower}h8 M0 ${lower}V${upper} M-4 ${upper}h8`}
        stroke={square ? ink : blue}
        strokeWidth="1.75"
      />
      <Dot y={y(mean)} square={square} />
    </g>
  )
}

function Key({
  labels,
}: {
  readonly labels: readonly [string, string]
}): ReactElement {
  return (
    <div className="fund-2-key mt-1 flex flex-wrap gap-x-5 text-[1rem]">
      {labels.map((label, i) => (
        <span key={label} className="inline-flex items-center gap-1">
          <svg width="14" height="14" viewBox="-7 0 14 14" aria-hidden="true">
            <Dot y={7} square={i === 1} />
          </svg>
          {label}
          {i === 0 ? <span className="invisible w-0"> · </span> : ""}
        </span>
      ))}
    </div>
  )
}

export function OctoberFigure(): ReactElement {
  const losses = [
    [0.76, 13.38],
    [0.87, 11.78],
    [2.06, 20.0],
    [2.72, 12.76],
    [0.29, 12.22],
    [0.65, 14.9],
    [0.9, 12.42],
    [0.57, 11.36],
    [0.78, 16.27],
    [0.92, 8.32],
    [2.08, 20.06],
    [0.91, 8.36],
    [23.4, 11.13],
    [2.24, 8.49],
  ] as const
  return (
    <Plot
      labels={["Never late", "Always late"]}
      title="Simulated 49h October loss, % of K"
      axis="Starting portfolio"
      description="The never-late scenario has a smaller October loss in 13 of 14 paired portfolios. Holdings paths may differ. Portfolio 12 reverses the comparison."
      ticks={[0, 5, 10, 15, 20, 25]}
    >
      {(y) =>
        losses.map(([early, late], book) => (
          <svg
            key={book}
            x={column(book, losses.length)}
            width="1"
            height="267"
            overflow="visible"
          >
            <title>{`Portfolio ${book}, never late ${early.toFixed(2).replace("-", "−")}%, always late ${late.toFixed(2).replace("-", "−")}%`}</title>
            <line y1={y(early)} y2={y(late)} stroke={ink} />
            <Dot y={y(early)} />
            <Dot y={y(late)} square />
            <text
              y="256"
              className={
                book % 2 === 0
                  ? "fund-2-even max-[380px]:-translate-y-2"
                  : "fund-2-odd max-[380px]:translate-y-2"
              }
              fontWeight={early > late ? 700 : 400}
            >
              {book}
            </text>
          </svg>
        ))
      }
    </Plot>
  )
}

function percent(value: number): string {
  return value.toFixed(2).replace("-", "−")
}

export function FrequencyFigure(): ReactElement {
  const rows = series.frequency.flatMap(({ frequency, original, extended }) => [
    { frequency, name: "Original", ...original },
    { frequency, name: "Extended", ...extended },
  ])
  const position = (rate: number) => (100 * rate) / 15 + "%"
  const description = rows.map(
    ({ frequency, name, always, never }) =>
      `${frequency} events/yr, ${name} inputs, ${percent(always)}% always late and ${percent(never)}% never late.`
  )
  return (
    <div className="fund-2-plot font-display text-ink lining-nums tabular-nums">
      <p className="text-lg leading-tight font-bold md:text-xl">
        The timing gap widens as event frequency rises
      </p>
      <div className="fund-2-frequency mt-2 mr-[44px] ml-[156px] max-[399px]:ml-[112px]">
        <svg
          role="img"
          aria-label={`Median returns in % of K/yr. ${description.join(" ")}`}
          width="100%"
          height="291"
          overflow="visible"
          fill={ink}
          fontSize="14"
        >
          <text x="-156" y="15" className="max-[399px]:translate-x-[44px]">
            Events/yr
          </text>
          <text x="75%" y="15" textAnchor="end" dx="-22">
            Always late
          </text>
          <text x="85%" y="15" textAnchor="end" dx="54">
            Never late
          </text>
          {[0, 5, 10, 15].map((tick) => (
            <g key={tick}>
              <line
                x1={position(tick)}
                x2={position(tick)}
                y1="27"
                y2="263"
                stroke={tick === 0 ? blue : "var(--line)"}
              />
              <text x={position(tick)} y="282" textAnchor="middle">
                {tick}
              </text>
            </g>
          ))}
          {rows.map(({ frequency, name, always, never }, i) => {
            const y = 52 + 61 * Math.floor(i / 2) + 22 * (i % 2)
            const left = position(always),
              right = position(never)
            return (
              <g key={frequency + name}>
                {i % 2 === 0 ? (
                  <text
                    x="-156"
                    y={y + 5}
                    fontWeight="700"
                    className="max-[399px]:translate-x-[44px] max-[399px]:-translate-y-[17px]"
                  >
                    {frequency.toFixed(2)}
                  </text>
                ) : null}
                <text x="-116" y={y + 5} className="max-[399px]:translate-x-1">
                  {name}
                </text>
                <line
                  x1={left}
                  x2={right}
                  y1={y}
                  y2={y}
                  stroke={blue}
                  strokeWidth="1.5"
                />
                <rect
                  x={left}
                  y={y - 3}
                  transform="translate(-3 0)"
                  width="6"
                  height="6"
                  fill={paper}
                  stroke={ink}
                  strokeWidth="1.5"
                />
                <circle cx={right} cy={y} r="3.5" fill={blue} />
                <text
                  stroke={paper}
                  strokeWidth="4"
                  paintOrder="stroke"
                  x={left}
                  y={y + 5}
                  dx="-8"
                  textAnchor="end"
                >
                  {percent(always)}
                </text>
                <text
                  stroke={paper}
                  strokeWidth="4"
                  paintOrder="stroke"
                  x={right}
                  y={y + 5}
                  dx="8"
                >
                  {percent(never)}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
      <p className="text-center text-base">Median return, % of K/yr</p>
    </div>
  )
}

export function DelayFigure(): ReactElement {
  const samples = [
    ["Never", [3.79, 4.39, 5.0], [8.69, 9.72, 10.59]],
    ["Always", [3.01, 3.51, 4.14], [8.93, 9.46, 10.35]],
    ["Never", [2.48, 2.99, 3.42], [6.88, 7.44, 8.04]],
    ["Always", [2.04, 2.48, 2.8], [7.54, 8.13, 9.16]],
  ] as const
  return (
    <Plot
      title="Tail loss, % of K"
      axis="Transfers late in the source portfolio"
      description="Mean tail loss at 15min exceeds 2× the 3min loss in every case. Dashes mark 3% and 6% budgets. Intervals span the central 90% over gap draws."
      ticks={[0, 3, 6, 9, 12]}
    >
      {(y) => (
        <>
          <line x1="50%" x2="50%" y1="0" y2="256" stroke="var(--line)" />
          {[3, 6].map((budget) => (
            <g key={budget}>
              <line
                y1={y(budget)}
                y2={y(budget)}
                x2="100%"
                stroke={ink}
                strokeDasharray="5 4"
              />
              <g
                transform={`translate(8 ${y(budget) + (budget === 6 ? -10 : 17)})`}
              >
                <Dot y={0} square={budget === 6} />
                <text
                  x="9"
                  y="5"
                  textAnchor="start"
                  fontSize="13"
                  stroke={paper}
                  strokeWidth="3"
                  paintOrder="stroke"
                >
                  {budget === 6 ? "15min" : "3min"} · {budget}%
                </text>
              </g>
            </g>
          ))}
          {["Shared", "Anchored"].map((label, i) => (
            <text key={label} x={column(i, 2)} y="10" fontWeight="700">
              {label}
            </text>
          ))}
          {samples.map(([timing, fast, slow], i) => (
            <svg
              key={column(i, 4)}
              x={column(i, 4)}
              width="1"
              height="267"
              overflow="visible"
            >
              <title>{`${timing} late, 3min ${fast[1].toFixed(2).replace("-", "−")}%, 15min ${slow[1].toFixed(2).replace("-", "−")}%`}</title>
              <g transform="translate(-8 0)">
                <Interval values={fast} y={y} />
              </g>
              <g transform="translate(8 0)">
                <Interval values={slow} y={y} square />
              </g>
              <text y="256">{timing}</text>
            </svg>
          ))}
        </>
      )}
    </Plot>
  )
}

function Chart({
  title,
  description,
  axis,
  ticks,
  labels,
  children,
}: {
  readonly title: string
  readonly description: string
  readonly axis: string
  readonly ticks: readonly number[]
  readonly labels: readonly (readonly [number, string])[]
  readonly children: (y: (n: number) => number) => ReactNode
}) {
  const low = Math.min(...ticks),
    high = Math.max(...ticks)
  const y = (n: number) => 12 + (190 * (high - n)) / (high - low)
  return (
    <div className="fund-2-plot font-display text-ink lining-nums tabular-nums">
      <p className="text-lg font-bold">{title}</p>
      <div className="m-[8px_19px_0_32px]">
        <svg
          role="img"
          aria-label={description}
          width="100%"
          height="237"
          fontSize="15"
          fill={ink}
          overflow="visible"
        >
          {ticks.map((t) => (
            <g key={t} transform={"translate(0 " + y(t) + ")"}>
              <line x2="100%" stroke={t === 0 ? blue : "var(--line)"} />
              <text textAnchor="end" x="-6" y="5">
                {String(t).replace("-", "−")}
              </text>
            </g>
          ))}
          {children(y)}
          {labels.map(([x, t]) => (
            <text
              key={t}
              textAnchor={x === 100 ? "end" : "middle"}
              x={x + "%"}
              y="226"
            >
              {t}
            </text>
          ))}
        </svg>
      </div>
      <p className="text-center text-base">{axis}</p>
    </div>
  )
}
const logX = (k: number) =>
  (100 * Math.log(k / 15000)) / Math.log(10000000 / 15000)
export function CapacityFigure() {
  return (
    <Chart
      title="Calm return, %/yr"
      description="All 16 sizes. The fitted step drops below 8.45% at $20k. At $30k the fitted slopes are 6.37%/yr from $20k and 4.80%/yr to $45k. The raw increment to $45k earns 2.34%/yr."
      ticks={[0, 5, 10, 16]}
      labels={[
        [0, "15k"],
        [logX(100000), "100k"],
        [logX(1e6), "1M"],
        [100, "10M"],
      ]}
      axis="Capital in USD · log scale"
    >
      {(y) => (
        <>
          <rect
            x={logX(1e6) + "%"}
            y={y(16)}
            width={100 - logX(1e6) + "%"}
            height="190"
            fill={blue}
            opacity=".08"
          />
          <line
            y1={y(8.45)}
            y2={y(8.45)}
            x2="100%"
            stroke={ink}
            strokeDasharray="5 4"
          />
          <text x="98%" y={y(8.45) - 7} textAnchor="end">
            Bills + 4&nbsp;pp = 8.45%
          </text>
          <text x="98%" y={y(15.1)} textAnchor="end">
            <tspan fill="var(--ink-soft)">●</tspan> Mean
          </text>
          <text x="63%" y={y(15.1)} textAnchor="end">
            ━ Marginal
          </text>
          {series.slopes.map((v, i) => {
            const start = series.grid[i]?.[0],
              end = series.grid[i + 1]?.[0],
              previous = series.slopes[i - 1]
            if (start === undefined || end === undefined)
              throw new Error("Missing capacity interval")
            const left = logX(start) + "%",
              right = logX(end) + "%"
            return (
              <g key={left} stroke={ink} strokeWidth="2">
                <line x1={left} x2={right} y1={y(v)} y2={y(v)} />
                {previous !== undefined ? (
                  <line x1={left} x2={left} y1={y(previous)} y2={y(v)} />
                ) : null}
              </g>
            )
          })}
          {series.grid.map(([k, lo, v, hi]) => {
            if (
              k === undefined ||
              lo === undefined ||
              v === undefined ||
              hi === undefined
            )
              throw new Error("Incomplete capacity point")
            return (
              <g key={k}>
                <title>
                  {k.toLocaleString("en-US") +
                    "\u00a0USD, mean " +
                    v.toFixed(2).replace("-", "−") +
                    "%, range " +
                    lo.toFixed(2).replace("-", "−") +
                    " to " +
                    hi.toFixed(2).replace("-", "−") +
                    "%"}
                </title>
                <g stroke="var(--ink-soft)" strokeWidth="2.5">
                  <line
                    x1={logX(k) + "%"}
                    x2={logX(k) + "%"}
                    y1={y(lo)}
                    y2={y(hi)}
                  />
                  <svg x={logX(k) + "%"} overflow="visible">
                    <path d={`M-4 ${y(lo)}h8 M-4 ${y(hi)}h8`} />
                  </svg>
                </g>
                <circle
                  cx={logX(k) + "%"}
                  cy={y(v)}
                  r="3.7"
                  fill="var(--ink-soft)"
                  stroke={paper}
                />
              </g>
            )
          })}
        </>
      )}
    </Chart>
  )
}
export function FanFigure() {
  const tick = (100 * (246 + 21 / 24)) / 685
  return (
    <>
      {[series.gain, series.loss].map(([lo, med, hi], i) => (
        <Chart
          key={i}
          title={i ? "Drawdown from peak, %" : "Change in equity, %"}
          description={
            i
              ? "Quarterly drawdown snapshots across 100 runs"
              : "Equity snapshots over 685d against simple bills"
          }
          ticks={i ? [0, 5, 10, 15, 20] : [-15, -5, 0, 10, 20, 25]}
          labels={[
            [0, "2025-02"],
            [tick, "2025-10"],
            [100, "2026-12"],
          ]}
          axis={
            i
              ? "Daily drawdown · positive loss"
              : "Median and central 90% · dashed bills"
          }
        >
          {(y) => {
            if (!lo || !med || !hi) throw new Error("Incomplete percentiles")
            const path = (v: number[]) =>
              v.map((n, j) => series.days[j] + "," + y(n).toFixed(2))
            return (
              <>
                <rect
                  x={tick + "%"}
                  width={(100 * 49) / (24 * 685) + "%"}
                  y="12"
                  height="190"
                  fill={ink}
                  opacity=".55"
                />
                <svg
                  width="100%"
                  height="237"
                  viewBox="0 0 685 237"
                  preserveAspectRatio="none"
                >
                  <polygon
                    points={[...path(lo), ...path(hi).reverse()].join(" ")}
                    fill={blue}
                    opacity=".17"
                  />
                  <polyline
                    points={path(med).join(" ")}
                    stroke={ink}
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                    fill="none"
                  />
                  {!i ? (
                    <line
                      y1={y(0)}
                      y2={y((4.45 * 685) / 365)}
                      x2="685"
                      stroke={blue}
                      strokeWidth="1.5"
                      vectorEffect="non-scaling-stroke"
                      strokeDasharray="6 4"
                    />
                  ) : null}
                </svg>
              </>
            )
          }}
        </Chart>
      ))}
    </>
  )
}
function Fork(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      width="100%"
      height="28"
      stroke={blue}
      strokeWidth="1.25"
    >
      <line x1="50%" x2="50%" y2="14" />
      <line x1="25%" x2="75%" y1="14" y2="14" />
      {[25, 75].map((x) => (
        <line key={x} x1={x + "%"} x2={x + "%"} y1="14" y2="28" />
      ))}
    </svg>
  )
}

const schematic =
  "fund-2-schematic text-center font-display text-[1rem] leading-snug text-ink tabular-nums lining-nums md:text-[1.125rem]"
const pair = "fund-2-pair grid grid-cols-2 gap-2"
const cell = "border border-line px-1 py-2"

export function LegsFigure() {
  return (
    <div className={schematic}>
      <strong>2&nbsp;coins per side · $100 → $90</strong>
      <div>Both basis scores −0.5</div>
      <div className="fund-2-steps mt-3 text-left">
        {[
          ["Venue", "Long A", "Short B", "Short C"],
          ["Coins", "+2", "−1", "−1"],
          ["Cash", "28.00", "14.00", "14.00"],
          ["Rate", "1bp", "2bp", "4bp"],
          ["Funding", "−0.02", "+0.02", "+0.04"],
          ["Price gain", "−20.00", "+10.00", "+10.00"],
          ["Equity", "7.98", "24.02", "24.04"],
          ["Required", "9.00", "4.50", "4.50"],
          ["Room", "−1.02", "+19.52", "+19.54"],
        ].map(([field, ...amounts]) => (
          <div
            key={field}
            className="fund-2-accounts grid grid-cols-[1.15fr_repeat(3,1fr)] gap-1 border-t border-line py-1 text-right"
          >
            <span className="text-left">{field}</span>
            {amounts.map((amount, index) => (
              <span
                className={
                  field === "Room" || field === "Venue" ? "font-bold" : ""
                }
                key={["A", "B", "C"][index]}
              >
                {" "}
                {amount}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3">Net +0.04&nbsp;USD · A below maintenance</div>
    </div>
  )
}
export function FlowFigure() {
  return (
    <div className={schematic}>
      <strong>
        Proposed split · 9 venues · order books, marks and settlements
      </strong>
      <div>↓</div>
      <div className={cell}>
        <strong>≤72 ordered pairs per ticker</strong>
        <div>Contract units · funding · basis · calendars</div>
        <div>3 venues with order access</div>
      </div>
      <div>↓</div>
      <div className={cell}>
        <strong>Compare allocations per ticker</strong>
        <div>Price the full shared leg</div>
        <div>Check margin, depth and gain over one route</div>
      </div>
      <div>↓</div>
      <div className={cell}>
        <strong>Operator approval · one run at a time</strong>
        <div>Check mids and premium</div>
        <div>
          Post → send <Identifier>IOC</Identifier> hedge on each fill
        </div>
      </div>
      <Fork />
      <div className={pair}>
        <div className={cell}>
          <strong>Route A–B</strong>
          <div>Buy 1 at A</div>
          <div>Sell 1 at B</div>
        </div>
        <div className={cell}>
          <strong>Route A–C</strong>
          <div>Buy 1 at A</div>
          <div>Sell 1 at C</div>
        </div>
      </div>
      <div>↓</div>
      <strong>One position · A +2 · B −1 · C −1</strong>
      <div>Local margin · treasury credit on settlement</div>
      <div className="mt-3 border-t border-line pt-2">
        <strong>Reconcile orders, fills and inventory</strong>
        <Fork />
        <div className={pair}>
          <div className={cell}>Balanced · no exit trigger → hold</div>
          <div className={cell}>Exit → unwind all remaining legs</div>
        </div>
        <div className="mt-3">Loss of B alone leaves +1&nbsp;coin</div>
        <div>Verify flat or escalate residual risk</div>
      </div>
    </div>
  )
}
export function RoomFigure() {
  return (
    <div className={schematic}>
      <div>Fill closes → impute and clip extrema</div>
      <strong>
        Adverse distance ≤ θ<sub>T</sub> d₀
      </strong>
      <div>Request available cash</div>
      <div>↓</div>
      <div className={cell}>
        <strong>
          Deep at ≤ θ<sub>D</sub> d₀ or room ≤ 0
        </strong>
        <div>Skip late credit only if deep</div>
      </div>
      <Fork />
      <div className={pair}>
        <div className={cell}>
          <strong>Any credit</strong>
          <div>Reset this venue only</div>
          <div>End pass</div>
        </div>
        <div className={cell}>
          <strong>No credit</strong>
          <div>Test room</div>
          <div>↓</div>
        </div>
      </div>
      <div className="fund-2-steps mt-3 text-left">
        {[
          ["Room ≤ 0", "Liquidate venue"],
          ["Room > 0, deep", "Exit pair with lowest local closing PnL, retest"],
          ["Otherwise", "Hold"],
        ].map(([when, action]) => (
          <div
            key={when}
            className="grid grid-cols-2 gap-2 border-t border-line py-2"
          >
            <span>{when} </span>
            <strong>{action}</strong>
          </div>
        ))}
      </div>
    </div>
  )
}
