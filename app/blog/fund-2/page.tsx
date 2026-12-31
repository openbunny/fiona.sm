import type { Metadata } from "next"
import type { ReactElement } from "react"
import { Figure } from "@/components/blog/harness-layout"
import { MathFormula } from "@/components/blog/math-formula"
import {
  ArticleSection,
  Paragraph,
  PostArticle,
} from "@/components/blog/post-article"
import { proseClass } from "@/components/prose"
import { postMetadata } from "@/lib/blog/post-metadata"
import type { Reference } from "@/lib/content-types"

import {
  CapacityFigure,
  FlowFigure,
  FanFigure,
  FrequencyFigure,
  DelayFigure,
  Identifier,
  LegsFigure,
  RoomFigure,
  OctoberFigure,
} from "./figures"

function Equation({ tex }: { readonly tex: string }): ReactElement {
  return (
    <div
      className={
        proseClass + " max-sm:-mx-2 [&>div.math]:my-2 [&>div.math]:text-[1em]"
      }
    >
      <MathFormula display tex={tex} />
    </div>
  )
}

const termClass =
  "fund-2-term min-h-6 min-w-6 decoration-dotted underline underline-offset-4 focus-visible:outline-2 after:pointer-events-none after:fixed after:inset-x-4 after:bottom-4 after:z-50 after:mx-auto after:hidden after:w-fit after:max-w-[90vw] after:border after:border-line after:bg-paper after:px-3 after:py-2 after:font-display after:text-base after:text-ink after:content-[attr(data-meaning)] hover:after:block focus-visible:after:block print:after:hidden"

const meanings = {
  policy: "Frozen hourly pair simulation",
  quantity: "Signed base quantity on venue v",
  ticket: "S · Entry notional per leg, USD",
  capital: "K · Initial capital including idle cash, USD",
  horizon: "Search-selected carry horizon, h",
  slots: "Search-selected slot count",
  tail: "Mean across draws of negative lower deciles",
  carry: "Projected net carry per leg dollar",
  room: "Venue equity less maintenance, USD",
}

function Term({
  name,
  children,
}: {
  readonly name: keyof typeof meanings
  readonly children: ReactElement
}): ReactElement {
  return (
    <button
      type="button"
      className={termClass}
      data-meaning={meanings[name]}
      popoverTarget={"meaning-" + name}
      aria-describedby={"term-" + name}
      aria-label={meanings[name]}
    >
      {children}
    </button>
  )
}

const slug = "fund-2"
export const metadata: Metadata = postMetadata(slug)
const references: readonly Reference[] = [
  {
    id: "perpetual-spreads",
    authors: "Songrun He, Asaf Manela, Omri Ross and Victor von Wachter",
    year: 2026,
    title: "Fundamentals of perpetual futures",
    venue: "arXiv preprint, v7",
    url: "https://arxiv.org/pdf/2212.06888",
  },
  {
    id: "capacity",
    authors: "FUND 2",
    year: 2026,
    title:
      "Capacity v2. Size ladder, constrained profit fit and distribution model, 23 December 2026",
    venue: "Internal records",
  },
  {
    id: "r0",
    authors: "FUND 2",
    year: 2026,
    title:
      "Reference hourly simulation. Frozen engine, run list, hourly reductions and daily curves. Volatility and excursion study, 2026",
    venue: "Internal records",
  },
  {
    id: "selection",
    authors: "FUND 2",
    year: 2026,
    title:
      "Common-window equity statistics and bracket selection study. Daily paths, split ranks and expanding-window comparison. Inference on common market paths, 22 December 2026",
    venue: "Internal records",
  },
  {
    id: "execution",
    authors: "FUND 2",
    year: 2026,
    title:
      "Portfolio allocation, split execution, data platform and paper divergences. Execution analytics, stress shadow and reference policy manifest, 2026",
    venue: "Internal records",
  },
  {
    id: "perpetual-pricing",
    authors: "Damien Ackerer, Julien Hugonnier and Urban Jermann",
    year: 2026,
    title: "Perpetual futures pricing",
    venue: "Mathematical Finance 36(3), 481–499",
    url: "https://doi.org/10.1111/mafi.70018",
  },
  {
    id: "pacifica-funding",
    authors: "Pacifica",
    year: 2026,
    title: "Funding rates",
    venue: "Pacifica documentation",
    url: "https://docs.pacifica.fi/trading-on-pacifica/funding-rates",
  },
  {
    id: "lighter-funding",
    authors: "Lighter",
    year: 2026,
    title: "Funding",
    venue: "Lighter Docs",
    url: "https://docs.lighter.xyz/trading/funding",
  },
  {
    id: "rise3",
    authors: "RISEx",
    year: 2026,
    title: "Funding payments",
    venue: "RISEx documentation",
    url: "https://docs.risechain.com/docs/risex/trading/funding",
  },
  {
    id: "arcus-funding",
    authors: "Arcus",
    year: 2026,
    title: "Funding",
    venue: "Arcus Docs",
    url: "https://docs.arcus.xyz/concepts/perpetuals/funding",
  },
  {
    id: "hl",
    authors: "Hyperliquid",
    year: 2026,
    title: "Funding",
    venue: "Hyperliquid Docs",
    url: "https://hyperliquid.gitbook.io/hyperliquid-docs/trading/funding",
  },
  {
    id: "cost",
    authors: "FUND 2",
    year: 2026,
    title:
      "Signal-lag and cost stress, trade ledger, Extended own-data study and RFQ anomaly controls. Venue routes, book calibration and execution study, 2026",
    venue: "Internal records",
  },
  {
    id: "operations",
    authors: "FUND 2",
    year: 2026,
    title:
      "Edge acceptance criteria, parity protocol and engineering work ledger, 2026",
    venue: "Internal records",
  },
  {
    id: "hyperliquid-margin",
    authors: "Hyperliquid",
    year: 2026,
    title: "Margining",
    venue: "Hyperliquid Docs",
    url: "https://hyperliquid.gitbook.io/hyperliquid-docs/trading/margining",
  },
  {
    id: "overview",
    authors: "FUND 2",
    year: 2026,
    title:
      "Cross-venue funding carry, overview and 100-run analysis. Internal evaluation, 22 December 2026. Research roadmap v2, sections 2–6",
    venue: "Internal records",
  },
  {
    id: "data",
    authors: "Martin Fowler",
    year: 2021,
    title: "Bitemporal history",
    venue: "Technical article",
    url: "https://martinfowler.com/articles/bitemporal-history.html",
  },
  {
    id: "rfc",
    authors: "Ian Fette and Alexey Melnikov",
    year: 2011,
    title: "The WebSocket protocol",
    venue: "IETF RFC 6455, proposed standard",
    url: "https://www.rfc-editor.org/rfc/rfc6455",
  },
  {
    id: "rise-feed",
    authors: "RISEx",
    year: 2026,
    title: "Connection",
    venue: "RISEx WebSocket API documentation",
    url: "https://developer.rise.trade/reference/ws-connection",
  },
  {
    id: "extended-actions",
    authors: "Extended",
    year: 2026,
    title: "Corporate actions",
    venue: "Extended documentation",
    url: "https://docs.extended.exchange/markets/rwa-markets/corporate-actions",
  },
  {
    id: "forecasts",
    authors: "FUND 2",
    year: 2026,
    title:
      "Relationships, forecast edge, filter ranking, basis research, early signal and utilization studies, regime scaling, second signals and group C experiments. Research records and ranking preregistration, December 2026",
    venue: "Internal records",
  },
  {
    id: "ols",
    authors: "Rob J. Hyndman and George Athanasopoulos",
    year: 2026,
    title: "Forecasting: Principles and Practice, chapter 7",
    venue: "OTexts, third edition, online revision",
    url: "https://otexts.com/fpp3/least-squares.html",
  },
  {
    id: "arcus-fees",
    authors: "Arcus",
    year: 2026,
    title: "Fees",
    venue: "Arcus Docs",
    url: "https://docs.arcus.xyz/concepts/perpetuals/fees",
  },
  {
    id: "extended-fees",
    authors: "Extended",
    year: 2026,
    title: "Trading fees and rebates",
    venue: "Extended documentation",
    url: "https://docs.extended.exchange/trading/trading-fees-and-rebates",
  },
  {
    id: "prob",
    authors: "R Core Team",
    year: 2026,
    title: "The exponential distribution",
    venue: "R stats manual",
    url: "https://stat.ethz.ch/R-manual/R-devel/library/stats/html/Exponential.html",
  },
  {
    id: "kelly",
    authors: "Enzo Busseti, Ernest K. Ryu and Stephen Boyd",
    year: 2016,
    title: "Risk-constrained Kelly gambling",
    venue: "The Journal of Investing 25(3), 118–134",
    url: "https://doi.org/10.3905/joi.2016.25.3.118",
  },
  {
    id: "pwl",
    authors: "Stephen Boyd and Lieven Vandenberghe",
    year: 2004,
    title: "Convex optimization",
    venue:
      "Cambridge University Press, §4.4 p. 155, §A.5.5 (A.13–A.14) and §6.5.5",
    url: "https://web.stanford.edu/~boyd/cvxbook/bv_cvxbook.pdf",
  },
  {
    id: "har3",
    authors: "Fulvio Corsi",
    year: 2009,
    title: "A simple approximate long-memory model of realized volatility",
    venue: "Journal of Financial Econometrics 7, 174–196, author abstract",
    url: "https://ideas.repec.org/a/oup/jfinec/v7y2009i2p174-196.html",
  },
  {
    id: "replay",
    authors: "FUND 2",
    year: 2026,
    title:
      "Leg-cap confirmation. Registered minute replay, timing arms and paper operating decisions, 23 December 2026",
    venue: "Internal records",
  },
  {
    id: "liq",
    authors: "Lighter",
    year: 2026,
    title: "Liquidations & LLP (Insurance Fund)",
    venue: "Lighter Docs",
    url: "https://docs.lighter.xyz/trading/liquidations-and-llp-insurance-fund",
  },
  {
    id: "extended-liquidation",
    authors: "Extended",
    year: 2026,
    title: "Liquidation logic",
    venue: "Extended documentation",
    url: "https://docs.extended.exchange/trading/liquidation-logic",
  },
  {
    id: "hhi",
    authors: "US Department of Justice, Antitrust Division",
    year: 2024,
    title: "Herfindahl-Hirschman Index",
    venue: "Method note",
    url: "https://www.justice.gov/atr/herfindahl-hirschman-index",
  },
  {
    id: "rise-orders",
    authors: "RISEx",
    year: 2026,
    title: "Order types",
    venue: "RISEx documentation",
    url: "https://docs.risechain.com/docs/risex/trading/order-types",
  },
  {
    id: "lighter-orders",
    authors: "Lighter",
    year: 2026,
    title: "Order types & matching",
    venue: "Lighter Docs",
    url: "https://docs.lighter.xyz/trading/order-types-and-matching",
  },
  {
    id: "rfc2",
    authors: "Mark Nottingham and Roy Fielding",
    year: 2012,
    title: "Additional HTTP status codes",
    venue: "IETF RFC 6585, proposed standard",
    url: "https://www.rfc-editor.org/rfc/rfc6585",
  },
  {
    id: "hyperliquid-reduction",
    authors: "Hyperliquid",
    year: 2026,
    title: "Auto-deleveraging",
    venue: "Hyperliquid Docs",
    url: "https://hyperliquid.gitbook.io/hyperliquid-docs/trading/auto-deleveraging",
  },
  {
    id: "cp",
    authors: "R Core Team",
    year: 2026,
    title: "Exact binomial test",
    venue: "R stats manual",
    url: "https://stat.ethz.ch/R-manual/R-devel/library/stats/html/binom.test.html",
  },
  {
    id: "sec2",
    authors: "US Securities and Exchange Commission",
    year: 2026,
    title: "NMS security designation and definitions",
    venue: "17 CFR § 242.600, paragraph (b), regulation",
    url: "https://www.law.cornell.edu/cfr/text/17/242.600",
  },
  {
    id: "arc2",
    authors: "Arcus",
    year: 2026,
    title: "Liquidations",
    venue: "Arcus Docs",
    url: "https://docs.arcus.xyz/concepts/perpetuals/liquidations",
  },
  {
    id: "sortino",
    authors: "Brian G. Peterson, Peter Carl and contributors",
    year: 2026,
    title: "PerformanceAnalytics",
    venue: "CRAN package manual 2.1.0",
    url: "https://cran.r-project.org/web/packages/PerformanceAnalytics/PerformanceAnalytics.pdf",
  },
  {
    id: "nw3",
    authors: "Whitney K. Newey and Kenneth D. West",
    year: 1987,
    title:
      "A simple, positive semi-definite, heteroskedasticity and autocorrelation consistent covariance matrix",
    venue: "Econometrica 55, 703–708, author abstract",
    url: "https://ideas.repec.org/a/ecm/emetrp/v55y1987i3p703-08.html",
  },
  {
    id: "hac2",
    authors: "Achim Zeileis",
    year: 2004,
    title: "Econometric computing with HC and HAC covariance matrix estimators",
    venue: "Journal of Statistical Software 11(10)",
    url: "https://www.jstatsoft.org/article/view/v011i10/v11i10.pdf",
  },
  {
    id: "sharpe",
    authors: "William F. Sharpe",
    year: 1994,
    title: "The Sharpe ratio",
    venue: "Journal of Portfolio Management, Fall",
    url: "https://web.stanford.edu/~wfsharpe/art/sr/SR.htm",
  },
  {
    id: "pbo",
    authors:
      "David H. Bailey, Jonathan M. Borwein, Marcos López de Prado and Qiji Jim Zhu",
    year: 2017,
    title: "The probability of backtest overfitting",
    venue: "The Journal of Computational Finance 20(4), 39–69",
    url: "https://doi.org/10.21314/jcf.2016.322",
  },
  {
    id: "walk3",
    authors: "Rob J. Hyndman and George Athanasopoulos",
    year: 2026,
    title: "Forecasting: Principles and Practice, §5.10",
    venue: "OTexts, third edition, online revision",
    url: "https://otexts.com/fpp3/tscv.html",
  },
  {
    id: "ridge",
    authors: "Marco Taboga",
    year: 2021,
    title: "Ridge regression",
    venue:
      "Lectures on Probability Theory and Mathematical Statistics, online appendix",
    url: "https://www.statlect.com/fundamentals-of-statistics/ridge-regression",
  },
  {
    id: "cqr",
    authors: "Yaniv Romano, Evan Patterson and Emmanuel J. Candès",
    year: 2019,
    title: "Conformalized quantile regression",
    venue: "Advances in Neural Information Processing Systems 32",
    url: "https://proceedings.neurips.cc/paper_files/paper/2019/hash/5103c3584b063c431bd1268e9b5e76fb-Abstract.html",
  },
  {
    id: "ew",
    authors: "pandas development team",
    year: 2026,
    title: "DataFrame.ewm",
    venue: "pandas documentation",
    url: "https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.ewm.html",
  },
  {
    id: "alternatives",
    authors: "FUND 2",
    year: 2026,
    title:
      "Crash screens and liquidation tests, beta pairs, stress detector, mathematical ideas and alternative books. Research records and decisions through 23 December 2026",
    venue: "Internal records",
  },
  {
    id: "crypto",
    authors: "Maik Schmeling, Andreas Schrimpf and Karamfil Todorov",
    year: 2026,
    title: "Crypto carry",
    venue: "Management Science 72(12), 11042–11059",
    url: "https://doi.org/10.1287/mnsc.2024.05069",
  },
  {
    id: "settlement",
    authors: "Pendle",
    year: 2026,
    title: "Rate settlement",
    venue: "Boros documentation",
    url: "https://docs.pendle.finance/boros-docs/about-boros/rate-settlement",
  },
  {
    id: "spread-markets",
    authors: "Pendle",
    year: 2026,
    title: "Spread markets",
    venue: "Boros documentation",
    url: "https://docs.pendle.finance/boros-docs/about-boros/spread-markets",
  },
  {
    id: "hmm2",
    authors: "hmmlearn developers",
    year: 2026,
    title: "Tutorial",
    venue: "hmmlearn documentation",
    url: "https://hmmlearn.readthedocs.io/en/latest/tutorial.html",
  },
  {
    id: "custody",
    authors: "Elaine Barker",
    year: 2020,
    title: "Recommendation for key management, part 1: General",
    venue: "NIST SP 800-57 Part 1 Rev. 5, guidance",
    url: "https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final",
  },
  {
    id: "arcus-accounts",
    authors: "Arcus",
    year: 2026,
    title: "Subaccounts",
    venue: "Arcus Docs",
    url: "https://docs.arcus.xyz/concepts/subaccounts",
  },
  {
    id: "cus",
    authors: "NIST and SEMATECH",
    year: 2026,
    title: "CUSUM control charts",
    venue: "e-Handbook of Statistical Methods, §6.3.2.3",
    url: "https://www.itl.nist.gov/div898/handbook/pmc/section3/pmc323.htm",
  },
  {
    id: "btr",
    authors: "R boot package maintainers",
    year: 2026,
    title: "tsboot: Bootstrapping of time series",
    venue: "CRAN, boot 1.3-32 manual, pp. 108–109",
    url: "https://cran.r-project.org/web/packages/boot/boot.pdf",
  },
  {
    id: "power",
    authors: "NIST and SEMATECH",
    year: 2026,
    title: "Sample sizes required",
    venue: "e-Handbook of Statistical Methods, §7.2.2.2",
    url: "https://www.itl.nist.gov/div898/handbook/prc/section2/prc222.htm",
  },
  {
    id: "chi",
    authors: "R Core Team",
    year: 2026,
    title: "Adjust p-values for multiple comparisons",
    venue: "R stats manual",
    url: "https://stat.ethz.ch/R-manual/R-devel/library/stats/html/p.adjust.html",
  },
  {
    id: "ofi",
    authors: "Rama Cont, Arseniy Kukanov and Sasha Stoikov",
    year: 2014,
    title: "The price impact of order book events",
    venue: "Journal of Financial Econometrics 12(1), 47–88",
    url: "https://doi.org/10.1093/jjfinec/nbt003",
  },
  {
    id: "bayes",
    authors: "Marco Taboga",
    year: 2021,
    title: "Beta distribution",
    venue:
      "Lectures on Probability Theory and Mathematical Statistics, online appendix",
    url: "https://www.statlect.com/probability-distributions/beta-distribution",
  },
  {
    id: "weighted-squares",
    authors: "R Core Team",
    year: 2026,
    title: "Fitting generalized linear models",
    venue: "R stats manual",
    url: "https://stat.ethz.ch/R-manual/R-devel/library/stats/html/glm.html",
  },
  {
    id: "ac2",
    authors: "Robert Almgren and Neil Chriss",
    year: 2001,
    title: "Optimal execution of portfolio transactions",
    venue: "The Journal of Risk 3(2), 5–39",
    url: "https://doi.org/10.21314/jor.2001.041",
  },
  {
    id: "time",
    authors: "Rob J. Hyndman and George Athanasopoulos",
    year: 2026,
    title: "Forecasting: Principles and Practice, chapter 9",
    venue: "OTexts, third edition, online revision",
    url: "https://otexts.com/fpp3/AR.html",
  },
  {
    id: "gle",
    authors: "SciPy community",
    year: 2026,
    title: "roots_legendre",
    venue: "SciPy reference manual",
    url: "https://docs.scipy.org/doc/scipy/reference/generated/scipy.special.roots_legendre.html",
  },
  {
    id: "andrews2",
    authors: "Donald W. K. Andrews",
    year: 1993,
    title:
      "Exactly median-unbiased estimation of first order autoregressive/unit root models",
    venue: "Econometrica 61, 139–165, author abstract",
    url: "https://ideas.repec.org/a/ecm/emetrp/v61y1993i1p139-65.html",
  },
  {
    id: "ou3",
    authors: "QuantFinLib developers",
    year: 2026,
    title: "Ornstein Uhlenbeck process",
    venue: "QuantFinLib 0.0.6 documentation",
    url: "https://quantfinlib.readthedocs.io/en/latest/sim/ou.html",
  },
  {
    id: "dm4",
    authors: "Francis X. Diebold and Roberto S. Mariano",
    year: 1995,
    title: "Comparing predictive accuracy",
    venue:
      "Journal of Business & Economic Statistics 13, 253–263, author abstract",
    url: "https://ideas.repec.org/a/bes/jnlbes/v13y1995i3p253-63.html",
  },
  {
    id: "nig",
    authors: "Kevin P. Murphy",
    year: 2007,
    title: "Conjugate Bayesian analysis of the Gaussian distribution",
    venue: "Technical report, §6",
    url: "https://www.cs.ubc.ca/~murphyk/Papers/bayesGauss.pdf",
  },
  {
    id: "online-change",
    authors: "Ryan Prescott Adams and David J. C. MacKay",
    year: 2007,
    title: "Bayesian online changepoint detection",
    venue: "arXiv preprint, v1",
    url: "https://arxiv.org/pdf/0710.3742",
  },
  {
    id: "drift",
    authors: "George Lowther",
    year: 2023,
    title: "The Maximum of Brownian Motion and the Reflection Principle",
    venue: "Almost Sure, technical post, Theorem 5",
    url: "https://almostsuremath.com/2023/04/18/the-maximum-of-brownian-motion-and-the-reflection-principle/",
  },
  {
    id: "barriers",
    authors: "George Lowther",
    year: 2023,
    title: "The Minimum and Maximum of Brownian Motion",
    venue: "Almost Sure, technical post, Theorem 1",
    url: "https://almostsuremath.com/2023/05/07/the-minimum-and-maximum-of-brownian-motion/",
  },
  {
    id: "dir",
    authors: "Matthew J. Hancock",
    year: 2006,
    title: "The 1-D Heat Equation",
    venue: "MIT 18.303 lecture notes, §§2–3, OpenCourseWare",
    url: "https://www.ocw.mit.edu/courses/18-303-linear-partial-differential-equations-fall-2006/d11b374a85c3fde55ec971fe587f8a50_heateqni.pdf",
  },
  {
    id: "hitting",
    authors: "Karl Sigman",
    year: 2006,
    title: "Notes on Brownian motion",
    venue: "Columbia University, IEOR 4700 lecture notes",
    url: "https://www.columbia.edu/~ks20/FE-Notes/4700-07-Notes-BM.pdf",
  },
  {
    id: "exponential-variance",
    authors: "Kevin Sheppard",
    year: 2026,
    title: "EWMAVariance",
    venue: "arch 7.2.0 documentation",
    url: "https://arch.readthedocs.io/en/latest/univariate/generated/arch.univariate.EWMAVariance.html",
  },
  {
    id: "gpd",
    authors: "SciPy community",
    year: 2026,
    title: "genpareto",
    venue: "SciPy reference manual",
    url: "https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.genpareto.html",
  },
  {
    id: "tails",
    authors: "Bernhard Pfaff and Alexander McNeil",
    year: 2018,
    title: "Extreme Values in R",
    venue: "CRAN, evir 1.7-4 source, lines 422–444",
    url: "https://raw.githubusercontent.com/cran/evir/74d68b6c8a53f1d9e35a08277a20d2beb781534b/R/pot.R",
  },
  {
    id: "gpd3",
    authors: "Leo Belzile and contributors",
    year: 2026,
    title:
      "Maximum likelihood estimation for the generalized Pareto distribution",
    venue: "mev 2.2, CRAN package manual, fit.gpd",
    url: "https://cran.r-project.org/web/packages/mev/mev.pdf",
  },
  {
    id: "lr",
    authors: "MathWorks",
    year: 2026,
    title: "Conditional coverage mixed test for value-at-risk",
    venue: "Risk Management Toolbox documentation",
    url: "https://www.mathworks.com/help/risk/varbacktest.cc.html",
  },
  {
    id: "drawdowns",
    authors: "Daniel P. Palomar",
    year: 2025,
    title: "Portfolio Optimization: Theory and Application",
    venue: "Cambridge University Press, §10.5.3",
    url: "https://portfoliooptimizationbook.com/book/10.5-drawdown-portfolios.html",
  },
  {
    id: "ip",
    authors: "scikit-survival developers",
    year: 2026,
    title: "ipc_weights",
    venue: "scikit-survival API reference",
    url: "https://scikit-survival.readthedocs.io/en/stable/api/generated/sksurv.nonparametric.ipc_weights.html",
  },
  {
    id: "embargo",
    authors: "skfolio developers",
    year: 2026,
    title: "CombinatorialPurgedCV",
    venue: "skfolio documentation",
    url: "https://skfolio.org/generated/skfolio.model_selection.CombinatorialPurgedCV.html",
  },
  {
    id: "pqt",
    authors: "Apache Software Foundation",
    year: 2026,
    title: "Logical types",
    venue: "Apache Parquet specification",
    url: "https://parquet.apache.org/docs/file-format/types/logicaltypes/",
  },
  {
    id: "delta-method",
    authors: "Marco Taboga",
    year: 2021,
    title: "Delta method",
    venue:
      "Lectures on Probability Theory and Mathematical Statistics, online appendix",
    url: "https://www.statlect.com/asymptotic-theory/delta-method",
  },
  {
    id: "psr",
    authors: "David H. Bailey and Marcos M. López de Prado",
    year: 2012,
    title: "The Sharpe ratio efficient frontier",
    venue: "The Journal of Risk 15(2), 3–44",
    url: "https://doi.org/10.21314/jor.2012.255",
  },
]

const headings = [
  {
    id: "capital-and-the-two-sides",
    title: "Coin balance cancels a common price move",
  },
  {
    id: "from-a-settlement-to-an-order",
    title: "9 feeds yield ≤72 routes per ticker",
  },
  { id: "signal-and-execution-price", title: "The weakest window sets carry" },
  { id: "sizing-and-the-treasury", title: "Collateral stays local" },
  {
    id: "the-execution-algorithm",
    title: "Entry needs a confirmed feasible route",
  },
  {
    id: "the-cost-of-the-second-fill",
    title: "The second fill sets exposure time",
  },
  { id: "the-experiment", title: "Timing changes both losses and holdings" },
  {
    id: "liquidation-at-minute-resolution",
    title: "Repair depends on the minute path",
  },
  { id: "equity-and-selection", title: "One crash limits inference" },
  {
    id: "which-changes-survive-the-comparison",
    title: "Forecast gains need not survive execution",
  },
  {
    id: "capacity-and-distributions",
    title: "Fitted marginal calm return falls with size",
  },
  {
    id: "operation-and-inference",
    title: "Orders require independent controls",
  },
  {
    id: "the-price-of-venue-balance",
    title: "Venue balance removes venue carry",
  },
  { id: "conclusion", title: "Conclusion" },
  { id: "appendix-on-diagnostics", title: "Appendix on diagnostics" },
] as const
export default async function Fund2Page(): Promise<ReactElement> {
  return PostArticle({
    slug,
    references,
    contents: headings,
    body: (cite) => (
      <>
        <Paragraph>
          FUND 2 scans 9 venues for funding spreads on perpetual futures
          (perps). It buys and sells equal quantities of the same underlying.
          The allocator can match 1 long to several shorts. Execution takes 1
          pair per ticker. Splitting the short adds depth but cannot meet a
          margin call on the long. Collateral stays local and each venue settles
          on its own clock. The funding spread requires margin on both exchanges{" "}
          {cite("perpetual-spreads")}.
        </Paragraph>
        <Paragraph>
          All return estimates cover pairs. At $30k, 6 in-sample hourly
          simulations using Extended’s and Pacifica’s own data where available
          average <strong>10.69% annualized before the crash charge</strong>{" "}
          {cite("capacity")}. Matching entry dollars and using closing prices
          for intrahour decisions preclude an inference about executable
          returns.
        </Paragraph>
        <Paragraph>
          On the original proxy inputs, excluding 49&nbsp;hours (h) around the
          2025-10 crash gives a median annualized return outside the event (calm
          rate) of 13.10%/yr across 14 portfolios if funded transfers arrive in
          time at the deep trigger (critically low margin room, §4). Charging
          each portfolio its October loss at 0.53&nbsp;events/yr leaves 12.48%,
          vs. 5.92% if funded transfers always miss that deadline. Earlier
          top-ups can succeed in either case. All paths share one crash. Excess
          return over bills remains unresolved {cite("r0", "selection")}.
        </Paragraph>
        <Paragraph>
          <span
            className="scroll-mt-24 target:bg-ink-wash target:outline-2"
            id="term-policy"
          >
            <MathFormula tex={String.raw`R_0`} />
          </span>{" "}
          is the frozen hourly pair simulation. Paper trades simulated accounts
          against public order books. A venue wipe liquidates every local leg.
          A1 tries to close the surviving hedge on the other venue in paper. [A]
          denotes assumptions including operating design, [M] measurement, [P]
          simulation or projection, [J] judgment, [D] decision, [IS] in sample.
          Internal records supply all settings and results. Selected settings
          are withheld. Cost, data and study assumptions, paper guards and
          library defaults keep their numbers. Results are simulated or
          measured, as tagged. Undated manuals and web pages carry the access
          year. Documentation, manuscripts, working papers and preprints carry
          no presumption of peer review.
        </Paragraph>
        <ArticleSection heading={headings[0]}>
          <Paragraph>
            Annualization uses 365&nbsp;days (d) to the year (yr). All times are
            UTC. Prices <MathFormula tex={String.raw`P`} /> are in US dollars
            (USD) per coin. Rates are fractions unless marked %. In basis points
            (bp), <MathFormula tex={String.raw`1\,\mathrm{bp}=10^{-4}`} /> and
            100bp = 1 percentage point (pp).
          </Paragraph>
          <Paragraph>
            <strong>Position payoff.</strong> For one linear USD contract, let{" "}
            <MathFormula tex={String.raw`\mathcal L,\mathcal S`} /> be disjoint
            long and short venue sets. Between fills,{" "}
            <span
              className="scroll-mt-24 target:bg-ink-wash target:outline-2"
              id="term-quantity"
            >
              <MathFormula tex={String.raw`q_v`} />
            </span>{" "}
            is signed coin quantity after contract multipliers and{" "}
            <MathFormula tex={String.raw`q`} /> the positive total on either
            side at balance {cite("execution")}.
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
q&=\sum_{v\in\mathcal L}q_v
=-\sum_{v\in\mathcal S}q_v,\\
w_v&=|q_v|/q,\qquad
\sum_{v\in\mathcal L}w_v=\sum_{v\in\mathcal S}w_v=1.
\end{aligned}`}
          />
          <Paragraph>
            With <MathFormula tex={String.raw`w_v`} /> the absolute coin share
            on its side, side <MathFormula tex={String.raw`X`} /> has weighted
            mid{" "}
            <MathFormula tex={String.raw`P_X=\sum_{v\in X}w_v P_v`} after="." />{" "}
            For a single pair use <MathFormula tex={String.raw`A`} /> long and{" "}
            <MathFormula tex={String.raw`B`} /> short. Let{" "}
            <MathFormula tex={String.raw`\Delta`} /> denote end minus start and{" "}
            <MathFormula tex={String.raw`C`} /> fees plus execution shortfall
            against mids in USD. Periodic funding links perp and spot{" "}
            {cite("perpetual-pricing")}. Longs pay positive funding{" "}
            {cite("pacifica-funding")}. Lighter and RISEx use an index{" "}
            {cite("lighter-funding", "rise3")}. Arcus and Hyperliquid use an
            oracle {cite("arcus-funding", "hl")}. At venue funding price{" "}
            <MathFormula tex={String.raw`P^f_{v,u}`} /> (USD/coin) and signed
            rate <MathFormula tex={String.raw`f_{v,u}`} after="," /> sum
            payments per coin <MathFormula tex={String.raw`b_v`} /> over local
            settlements <MathFormula tex={String.raw`\mathcal T_v`} /> to obtain
            the long-equivalent charge <MathFormula tex={String.raw`F_X`} /> in
            USD.
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
b_v&=\sum_{u\in\mathcal T_v}P^f_{v,u}f_{v,u},\qquad
F_X=q\sum_{v\in X}w_v b_v,\\
\Pi&=q\,\Delta(P_{\mathcal L}-P_{\mathcal S})+F_{\mathcal S}-F_{\mathcal L}-C.
\end{aligned}`}
          />
          <details className="fund-2-proof">
            <summary className="cursor-pointer font-display underline underline-offset-4 focus-visible:outline-2">
              Derivation · Payoff by side
            </summary>
            <Paragraph>
              Sum <MathFormula tex={String.raw`q_v(\Delta P_v-b_v)`} /> by sign
              and deduct <MathFormula tex={String.raw`C`} /> once. For a common
              additive move at balance,{" "}
              <MathFormula
                tex={String.raw`\sum_v q_v=0\Rightarrow \Delta P\sum_v q_v=0`}
                after="."
              />{" "}
              A single pair earns{" "}
              <MathFormula
                tex={String.raw`F_B-F_A+q\,\Delta(P_A-P_B)-C`}
                after="."
              />{" "}
              After a fill or liquidation, the signed sum restarts on actual
              inventory with any closeout adjustment booked, even at imbalance.
              Averaging rates loses price and timing.
            </Paragraph>
          </details>
          <Figure
            label="Long 2&nbsp;coins vs. 2 shorts of 1&nbsp;coin each. Only A breaches maintenance."
            caption={
              <span className="lining-nums tabular-nums">
                {" "}
                Figure 1. Schematic [A], USD. At settlement the shorts average
                3bp. Each route’s zero log basis scores −0.5 against prior mean
                0.01 and sample deviation 0.02. The common price move adds zero
                to profit and loss (PnL). Cash is net of entry costs,
                maintenance 5% of marked notional. No credit or exit is assumed
                and minimum order sizes are ignored.
              </span>
            }
          >
            <LegsFigure />
          </Figure>
          <Paragraph>
            <strong>Liquidation [P, IS].</strong> At 03:00 on 2025-09-23,{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            went long <Identifier>FARTCOIN</Identifier> on Pacifica and short on
            Backpack (original proxies). By liquidation at 22:00 on 2025-10-10
            the pair had earned 0.16% of initial capital in funding over 427h
            and lost 1.47% net {cite("cost")}. The ledger records both times but
            no room paths.
          </Paragraph>
          <Paragraph>
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            matches entry dollars{" "}
            <span
              className="scroll-mt-24 target:bg-ink-wash target:outline-2"
              id="term-ticket"
            >
              <MathFormula tex={String.raw`S`} />
            </span>{" "}
            per leg, with signed coins{" "}
            <MathFormula tex={String.raw`S/P_{A,0}`} /> and{" "}
            <MathFormula tex={String.raw`-S/P_{B,0}`} />. For entry and exit
            bars <MathFormula tex={String.raw`t_0,t_1`} />, use entry price{" "}
            <MathFormula tex={String.raw`P_{v,0}`} /> and modeled exit price{" "}
            <MathFormula tex={String.raw`P_{v,1}`} /> (possibly interpolated).
            Funding accrues on entry notional. Before costs or forfeiture, gross
            PnL <MathFormula tex={String.raw`\Pi_{\rm gross}`} /> per leg dollar
            is
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
\frac{\Pi_{\rm gross}}{S}&=\sum_{t_0<u\le t_1}(f_{B,u}-f_{A,u})\\
&\quad+\frac{P_{A,1}}{P_{A,0}}-\frac{P_{B,1}}{P_{B,0}}.
\end{aligned}`}
          />
          <Paragraph>Settlements count after entry and up to exit.</Paragraph>
          <Equation
            tex={String.raw`\text{entry}\xrightarrow{t_0<t\le t_1}\text{funding}\to\text{exit}`}
          />
          <Paragraph>
            Missing or nonscheduled observations contribute zero. Proportional
            moves cancel for equal dollars, additive moves for equal coins.
          </Paragraph>
          <Paragraph>
            <strong>Paper accounting.</strong> Paper matches coins. For signed
            coins{" "}
            <Term name="quantity">
              <MathFormula tex={String.raw`q_v`} />
            </Term>{" "}
            the PnL ledger books{" "}
            <MathFormula tex={String.raw`-q_v P^f_{v,u} f_{v,u}`} /> at a
            positive index, otherwise at mark. The venue risk account applies
            the observed hourly rate to fixed leg size with sign{" "}
            <MathFormula tex={String.raw`-\operatorname{sgn}(q_v)`} />. Daily
            reconciliation [A] compares entries, exits and expected funding PnL
            against{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            {cite("operations")}. FUND 2 attributes ledger differences to price,
            quantity, rate and clock [A]. Funding changes room before
            reconciliation. Attribution cannot reverse a margin decision.
          </Paragraph>
          <Paragraph>
            <strong>Return on margin.</strong> Let{" "}
            <span
              className="scroll-mt-24 target:bg-ink-wash target:outline-2"
              id="term-capital"
            >
              <MathFormula tex={String.raw`K`} />
            </span>{" "}
            be initial capital including idle cash,{" "}
            <MathFormula tex={String.raw`E`} /> current equity,{" "}
            <MathFormula tex={String.raw`M`} /> initial margin used and{" "}
            <MathFormula tex={String.raw`G`} /> gross notional, all in USD. Over{" "}
            <MathFormula tex={String.raw`Y`} /> years let{" "}
            <MathFormula tex={String.raw`\bar M`} /> and{" "}
            <MathFormula tex={String.raw`\bar G`} /> be their positive time
            averages across all legs and <MathFormula tex={String.raw`D`} /> net
            trading PnL in USD over the same hours. Define
          </Paragraph>
          <Equation
            tex={String.raw`m:=\frac{\bar M}{K},\qquad
\ell:=\frac{\bar G}{\bar M},\qquad
c:=\frac{D}{Y\bar G}.`}
          />
          <Paragraph>
            Cancellation gives <MathFormula tex={String.raw`D/(YK)=m\ell c`} />{" "}
            and annual return on margin{" "}
            <MathFormula tex={String.raw`\ell c`} after="." /> At common
            leverage <MathFormula tex={String.raw`a`} /> each pair of size{" "}
            <Term name="ticket">
              <MathFormula tex={String.raw`S`} />
            </Term>{" "}
            ties up <MathFormula tex={String.raw`2S/a`} />{" "}
            {cite("hyperliquid-margin")}, so net return{" "}
            <MathFormula tex={String.raw`g`} /> per dollar of one leg earns{" "}
            <MathFormula tex={String.raw`ag/2`} /> on margin. FUND 2 records
            both rankings, by net carry per leg dollar in{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            and by contribution per margin dollar {cite("overview")}.
          </Paragraph>
          <Paragraph>
            With reserve income <MathFormula tex={String.raw`y`} />
            &nbsp;USD and assumed simple bill rate{" "}
            <MathFormula tex={String.raw`h`} after="," /> account excess is{" "}
            <MathFormula tex={String.raw`m\ell c+y/(YK)-h`} after="." /> Crashes
            are debited separately only if <MathFormula tex={String.raw`D`} />{" "}
            excludes those hours. Paper fixes{" "}
            <MathFormula tex={String.raw`K=30\,000`} />
            &nbsp;USD. The capacity study varies{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>{" "}
            {cite("capacity")}.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[1]}>
          <Paragraph>
            <strong>Data [A].</strong> The Rust collector and backfill worker
            record ingestion and effective times {cite("data")}. Decisions use
            only rows then known and effective, including listing terms.
            Corrections revise the ledger without rewriting decisions. The OCaml
            scanner reads WebSocket order books {cite("rfc", "rise-feed")} with
            rate-limited REST fallback and tracks oracle age separately from
            read age {cite("execution")}.
          </Paragraph>
          <Paragraph>
            <strong>Venue selection.</strong> FUND 2 scans Hyperliquid,
            Extended, Pacifica, Aster, Backpack, Lighter mainnet, Lighter on
            Robinhood Chain, RISEx and Arcus. The last 3 accept live order
            instructions (tickets). The 2 Lighter order books count separately.
            The operator chooses asset, venues and run. Autonomous scheduling
            uses paper {cite("execution")}.
          </Paragraph>
          <Paragraph>
            For ticker <MathFormula tex={String.raw`j`} after="," />{" "}
            <MathFormula tex={String.raw`\nu_j`} /> listings with matching units
            and settlement currency give{" "}
            <MathFormula tex={String.raw`|\mathcal R_j|=\nu_j(\nu_j-1)`} />{" "}
            ordered pairs (routes), ≤72. Each ticker uses 1 slot in the
            portfolio’s position limit, with 1 sign per venue across all routes.
            With 3 trading venues the allocator can plan 1 against 2 in either
            direction (Figure 2).
          </Paragraph>
          <Paragraph>
            A hat (<MathFormula tex={String.raw`\hat\theta`} />) marks a fitted
            or learned quantity, a star (
            <MathFormula tex={String.raw`\theta^\star`} />) an in-sample search
            choice. The fixed listing minimum{" "}
            <MathFormula tex={String.raw`h_l`} /> is waived in{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            if and only if both first finite rates occur by grid hour 48. Paper
            has no waiver. Paper’s agreement preset requires minimum joined
            history. Paper holds ≤
            <span
              className="scroll-mt-24 target:bg-ink-wash target:outline-2"
              id="term-slots"
            >
              <MathFormula tex={String.raw`n^\star`} />
            </span>{" "}
            tickers. Among positive-score candidates that pass the candidate
            checks, the first maximum in ranked order wins. When measured
            crossing is required, a missing measurement on either leg of that
            leader skips confirmation and entry for this check. Confirmation
            requires the same leader at <MathFormula tex={String.raw`n_s`} />{" "}
            observations. Successive matching observations at{" "}
            <MathFormula tex={String.raw`t_1<t_2`} /> require{" "}
            <MathFormula tex={String.raw`t_2-t_1\le T_{\rm pending}`} /> with
            confirmation timeout{" "}
            <MathFormula tex={String.raw`T_{\rm pending}`} after="." /> For the
            same leader, a repeated timestamp leaves confirmation pending. A
            different leader that reaches the confirmation check starts a new
            confirmation even at the same timestamp {cite("execution", "r0")}.
            Entry also requires elapsed spacing and cooldown, no active run,
            block or halt, and known run PnL within limits. Confirmation for
            changes to a split allocation remains open.
          </Paragraph>
          <Figure
            label="Proposed split across 3 trading venues with operator approval, using 9 feeds."
            caption={
              <span className="lining-nums tabular-nums">
                {" "}
                Figure 2. Proposed split order path [A] {cite("execution")}. A–B
                and A–C share the long at A. Each increment executes 1 pair with
                an immediate-or-cancel (<Identifier>IOC</Identifier>) hedge.
                Only settled cash counts.
              </span>
            }
          >
            <FlowFigure />
          </Figure>
          <Paragraph>
            <strong>Paper guards {cite("execution")}.</strong> Paper’s holding
            guard requests a pair close when either leg is frozen or{" "}
            <Identifier>reduce-only</Identifier>. Scan age{" "}
            {">600\u00a0seconds (s)"} blocks entry and orders closure. For an
            action at <MathFormula tex={String.raw`t_{\rm act}`} /> (delisting
            or inconsistent split or dividend treatment){" "}
            {cite("extended-actions")}, block entry at decision time{" "}
            <MathFormula
              tex={String.raw`t_{\rm now}\in[t_{\rm act}-48,t_{\rm act}+2]`}
            />{" "}
            and order closure at{" "}
            <MathFormula
              tex={String.raw`t_{\rm now}\in[t_{\rm act}-24,t_{\rm act}+2]`}
            />{" "}
            by default (hours). For a closure ≥24h (unknown duration counts as
            infinite), block entry starting 4h before the close. Order closure
            for{" "}
            <MathFormula tex={String.raw`0<t_{\rm close}-t_{\rm now}\le2`} />
            &nbsp;h unless reopening is known and projected carry over the
            closure is ≥1% of notional.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[2]}>
          <Paragraph>
            The as-of view [A] assigns settlements to their ending hour and
            distinguishes known nonpayment from missing data. If any interval is{" "}
            {">90\u00a0minutes (min)"},{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            sets all missing hours to zero between the first and last in-range
            records, including reporting gaps. Outer gaps stay missing. A later
            coarse record can change an earlier gap to zero. Paper extends
            coarse zero filling through the scan hour. On hourly feeds a missing
            leg excludes the hour from the paired signal{" "}
            {cite("execution", "r0")}. Missing payments and receipts bias cash
            in opposite directions.
          </Paragraph>
          <Paragraph>
            For orientation <MathFormula tex={String.raw`(A,B)`} /> set{" "}
            <MathFormula tex={String.raw`d_i=f_{B,i}-f_{A,i}`} /> hourly. Let{" "}
            <MathFormula tex={String.raw`W^\star`} /> be the set of lookbacks.
            An empty paired window leaves the minimum undefined. With{" "}
            <MathFormula tex={String.raw`I_w(t)`} /> indexing hours in{" "}
            <MathFormula tex={String.raw`[t-w,t]`} /> with both observations,
            define
          </Paragraph>
          <Equation
            tex={String.raw`m_w(t)=\frac{\sum_{i\in I_w(t)}d_i}{|I_w(t)|},
\qquad s_t=\min_{w\in W^\star}m_w(t).`}
          />
          <Paragraph>
            The weakest hourly spread <MathFormula tex={String.raw`s_t`} /> sets
            projected net carry{" "}
            <span
              className="scroll-mt-24 target:bg-ink-wash target:outline-2"
              id="term-carry"
            >
              <MathFormula tex={String.raw`g_t`} />
            </span>
            . At horizon{" "}
            <span
              className="scroll-mt-24 target:bg-ink-wash target:outline-2"
              id="term-horizon"
            >
              <MathFormula tex={String.raw`H^\star`} />
            </span>
            &nbsp;hours and round-trip cost{" "}
            <MathFormula tex={String.raw`C_{\rm rt}`} /> per leg dollar, define
          </Paragraph>
          <Equation
            tex={String.raw`g_t:=\underbrace{H^\star s_t}_{\text{carry}}-\underbrace{C_{\rm rt}}_{\text{round trip}}.`}
          />
          <Paragraph>
            The agreement screen {cite("forecasts")} uses 4 windows{" "}
            <MathFormula tex={String.raw`W^\star=\{w_1,\ldots,w_4\}`} /> in
            increasing order, endpoints included, and assumes the weakest rate
            persists for{" "}
            <Term name="horizon">
              <MathFormula tex={String.raw`H^\star`} />
            </Term>
            &nbsp;hours without basis drift [A]. For{" "}
            <MathFormula
              tex={String.raw`x_t=\log(P_{A,t}/P_{B,t})`}
              after=","
            />{" "}
            window <MathFormula tex={String.raw`w_b`} /> and threshold{" "}
            <MathFormula tex={String.raw`z^\star`} after="," /> define
          </Paragraph>
          <Equation
            tex={String.raw`z_t=\frac{x_t-\bar x_{t-w_b:t-1}}
{\operatorname{sd}(x_{t-w_b:t-1})}.`}
          />
          <Paragraph>
            The window <MathFormula tex={String.raw`w_b`} /> is fixed.
          </Paragraph>
          <Paragraph>
            For a route <MathFormula tex={String.raw`e`} /> with finite inputs,
            signal eligibility is
          </Paragraph>

          <Equation
            tex={String.raw`\begin{aligned}
\mathcal E_t:=\{e:\;&s_t(e)>0,\ g_t(e)>0,\\
&z_t(e)\le z^\star\}.
\end{aligned}`}
          />

          <Paragraph>
            The score uses sample deviation through the preceding bar, requires
            ≥50% valid observations and allows ≤24h of price carry-forward.{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            uses closes and requires a finite score after conversion to single
            precision. Paper uses marks and rejects sample deviations below{" "}
            <MathFormula tex={String.raw`10^{-9}`} /> or a missing score.
            Reversing the pair negates both funding and log basis. The gate
            favors positive funding with the long cheap by its own history{" "}
            {cite("r0")}.
          </Paragraph>
          <Paragraph>
            <strong>Cost.</strong> For positive daily dollar volume{" "}
            <MathFormula tex={String.raw`V_v`} after="," /> leg participation{" "}
            <MathFormula tex={String.raw`x_v=S/V_v`} after="," /> venue{" "}
            <MathFormula tex={String.raw`v`} /> and tier{" "}
            <MathFormula tex={String.raw`j`} after="," /> one-way taker crossing
            in bp is
          </Paragraph>
          <Equation
            tex={String.raw`b^{c}_v(S)=\hat h_{vj}+\hat\alpha_{vj}+\hat\beta^{c}_v x_v.`}
          />
          <Paragraph>
            <strong>Crossing fit [M].</strong> Estimate{" "}
            <MathFormula tex={String.raw`\hat h_{vj}`} /> by mean half-spread
            and subtract each order book’s half-spread from its walk cost. Write{" "}
            <MathFormula tex={String.raw`Q_p`} /> for the quantile at
            probability <MathFormula tex={String.raw`p`} />. For positive
            turnover and <MathFormula tex={String.raw`x_v`} /> up to a fit
            limit, cap residuals at <MathFormula tex={String.raw`Q_{.99}`} />{" "}
            and fit a common slope on all accepted rows by least squares{" "}
            {cite("ols")}. Include indicators only for adequately sampled tiers.
            Floor negative coefficients at zero. Assign other intercepts from
            the pool or the nonnegative clipped mean. Pool sparse venue fits and
            half-spreads at hand-set cutoffs. Sparse Binance half-spreads stay
            absent {cite("cost")}.
          </Paragraph>
          <Paragraph>
            <Identifier>BTC</Identifier>, <Identifier>ETH</Identifier> and{" "}
            <Identifier>SOL</Identifier> form one tier, designated real-world
            assets another. The remaining tickers enter the middle tier at
            ≥$5 million daily volume and the thin tier below it. All 7 public
            snapshots (10:20–12:33 on 2026-12-22) postdate the final 06:00 bar,
            so the calibration is retrospective. Fees use captured low-volume
            schedules {cite("cost")}. Arcus sets maker and taker fees by market
            and tier {cite("arcus-fees")}. Extended request-for-quote orders
            incur taker fees either way {cite("extended-fees")}.
          </Paragraph>
          <Paragraph>
            <strong>Queue fit [M].</strong> Use daily turnover{" "}
            <MathFormula tex={String.raw`V`} /> in USD/day, touch depth{" "}
            <MathFormula tex={String.raw`D_q`} /> in USD (floor 1) and one-sided
            flow <MathFormula tex={String.raw`J_q`} /> in USD/min. Regress{" "}
            <MathFormula tex={String.raw`\log_{10}(D_q/J_q)`} /> in minutes on{" "}
            <MathFormula tex={String.raw`\log_{10} V`} after="." /> With bounds{" "}
            <MathFormula tex={String.raw`T_l,T_h`} after="," /> minutes per day{" "}
            <MathFormula tex={String.raw`m_d`} /> and posting horizon{" "}
            <MathFormula tex={String.raw`t_p`} after="," /> the wait is modeled
            and the fill probability assumed as
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
z_q&=\hat a_0+\hat a_1\log_{10} V,\\
T&=\operatorname{clip}_{[T_l,T_h]}(10^{z_q})+2m_d S/V,\\
p&=1-\exp(-t_p/T).
\end{aligned}`}
          />
          <Paragraph>
            Least squares on 19 markets on 2026-12-21 gives the fitted{" "}
            <MathFormula tex={String.raw`\hat a_0`} /> and{" "}
            <MathFormula tex={String.raw`\hat a_1`} after="." /> Arcus and
            Lighter supply prints, RISEx a turnover proxy. Equal flow per side
            gives <MathFormula tex={String.raw`2m_d=2880`} /> for the order’s
            own wait. The bounds 0.3–300min limit extrapolation; their values
            have no recorded calibration. Treating the geometric prediction as a
            mean wait, imposing an exponential clock {cite("prob")} and pricing
            5min of posting are separate assumptions {cite("cost")}.
          </Paragraph>
          <Paragraph>
            Without a crossing estimate the gate charges a hand-set affine rule
            in <MathFormula tex={String.raw`x_v`} after="." /> Its intercept
            rounds the 19 order books’ median half-spread. Its slope in{" "}
            <MathFormula tex={String.raw`x_v`} /> is set deliberately above the
            estimated impact {cite("cost")}. Paper uses the same gate. The first
            scan uses a measured book walk when available, then a configured
            crossing table when usable. Its static fallback uses a steeper
            affine rule, steepest on Extended and Pacifica. Without usable
            turnover the static fallback charges only the configured half-spread{" "}
            {cite("execution")}. For venue fill probability{" "}
            <MathFormula tex={String.raw`p_v`} /> from the queue model let{" "}
            <MathFormula tex={String.raw`u_v^{c}=b^c_v(S)/10^4`} after="," />{" "}
            <MathFormula tex={String.raw`\varphi_v,t_v`} /> be the venue’s
            fractional maker and taker fees and{" "}
            <MathFormula tex={String.raw`\eta`} /> the passive fill’s adverse
            share of crossing. Posting on <MathFormula tex={String.raw`v`} />{" "}
            and hedging on <MathFormula tex={String.raw`v'`} /> costs
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
c_{v,v'}&=p_v(\varphi_v+\eta u_v^{c})\\
&\quad+(1-p_v)(t_v+u_v^{c})\\
&\quad+t_{v'}+u_{v'}^{c},\\
C_{\rm rt}&=2\min(c_{A,B},c_{B,A}).
\end{aligned}`}
          />
          <Paragraph>
            Equal costs select posting on A. At close deduct 1%/yr on 1 leg for
            elapsed holding time and 8bp on 1 leg once if either venue was
            flagged as proxy-priced at entry. The hedge always crosses. The gate
            prices entry and exit alike, while the simulation reprices each side
            at the selected size and execution hour. Hard exits take both legs.
            Passive adverse selection <MathFormula tex={String.raw`\eta=0.3`} />{" "}
            and a 2bp hard-exit surcharge on 1 leg are assumptions, with no
            private fill estimate {cite("cost", "r0")}.
          </Paragraph>
          <Paragraph>
            <strong>Fill attribution [A].</strong> Paper joins behind displayed
            size. By default 25% of level depletion consumes queue ahead. Any
            excess over that queue can fill the order. The remaining queue ahead
            cannot exceed displayed size. An opposite touch strictly through the
            limit can also fill. The proposed study would compare simulated fill
            fractions with the share of hypothetical quotes that public prints
            trade through within 1, 5 and 15min, by venue, size and depth.
            Prints reveal neither priority nor private fills. Cancellations
            deplete queues and a passive fill can coincide with higher hedge
            cost {cite("execution", "operations")}.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[3]}>
          <Paragraph>
            <strong>Allocation across venues [A].</strong> Route{" "}
            <MathFormula tex={String.raw`e=(A,B)`} /> assigns{" "}
            <MathFormula tex={String.raw`s_e`} />
            &nbsp;USD per side. For ticker{" "}
            <MathFormula tex={String.raw`j`} after="," /> define active routes{" "}
            <MathFormula tex={String.raw`E_j\subseteq\mathcal R_j`} after="," />{" "}
            side total <MathFormula tex={String.raw`S_j`} after="," /> exposure{" "}
            <MathFormula tex={String.raw`T_{jv}`} /> on venue{" "}
            <MathFormula tex={String.raw`v`} /> and side weights in dollars{" "}
            {cite("execution")}.
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
S_j&=\sum_{e\in E_j}s_e,\quad T_{jv}=\sum_{e\in E_j:v\in e}s_e,\\
\omega_{jv}&=T_{jv}/S_j\quad(S_j>0).
\end{aligned}`}
          />
          <Paragraph>
            For <MathFormula tex={String.raw`S_j>0`} /> each side’s dollar
            weights sum to one. They match coin weights at equal mids with exact
            lots. At different mids equal dollars buy unequal quantities.
            Execution requires equal total coins. Joint rounding and handling
            infeasible remainders remain open.
          </Paragraph>
          <Paragraph>
            <strong>Carry at size.</strong> Write{" "}
            <MathFormula tex={String.raw`[x]^+=\max(0,x)`} />. Let{" "}
            <MathFormula tex={String.raw`O_{jv}`} /> be positive open interest
            (OI) in USD, <MathFormula tex={String.raw`m_e`} /> the positive
            hourly spread estimate (trailing trend mean if available, quoted
            carry otherwise) and <MathFormula tex={String.raw`H_e`} /> the
            positive horizon in hours. Charge{" "}
            <MathFormula tex={String.raw`c_e`} /> for both venues’ round-trip
            fees and basis per side dollar. With{" "}
            <MathFormula tex={String.raw`n_e`} /> taker phases, impact
            coefficient <MathFormula tex={String.raw`\kappa`} /> and fractional
            crossing <MathFormula tex={String.raw`l_{jv}`} after="," /> expected
            net USD are
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
p_e&=\left[1-\kappa\sum_{v\in e}T_{jv}/O_{jv}\right]^+,\\
G_e&=s_e\left(H_e m_e p_e-c_e
-n_e\sum_{v\in e}l_{jv}(T_{jv})\right).
\end{aligned}`}
          />
          <Paragraph>
            Price aggregate size by the larger fractional deviation of ask and
            bid volume-weighted average price (VWAP) from mid. Either side short
            of depth rejects the size. Without a ladder use half-spread plus
            impact times size over positive turnover, half-spread alone
            otherwise. Adding A–C reprices A–B at the new total on A, so a
            second short adds capacity only where the common long’s depth and
            collateral permit.
          </Paragraph>
          <Paragraph>
            <strong>Risk charge.</strong> For configured cash{" "}
            <MathFormula tex={String.raw`W_c`} /> in USD and Kelly fraction{" "}
            <MathFormula tex={String.raw`f_K`} /> {cite("kelly")}, penalize
            squared fractional uncertainty <MathFormula tex={String.raw`V_e`} />{" "}
            over the hold. An autoregression supplies sampling interval{" "}
            <MathFormula tex={String.raw`h_e`} /> in hours, persistence{" "}
            <MathFormula tex={String.raw`\hat\phi_e`} /> and innovation
            deviation <MathFormula tex={String.raw`\hat\sigma_e`} /> of hourly
            spreads. Otherwise use hourly prior deviation{" "}
            <MathFormula tex={String.raw`\sigma_0`} after="." /> The factor{" "}
            <MathFormula tex={String.raw`c_m`} /> scales mean estimation error.
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
V_e&=(H_e m_e c_m)^2+\\
&\begin{cases}
\dfrac{h_e H_e\hat\sigma_e^2}{\max(\epsilon_\phi,1-\hat\phi_e)^2}&\text{with fit},\\
(H_e\sigma_0)^2&\text{otherwise},
\end{cases}\\
J_j&=\sum_{e\in E_j}\left(G_e-\frac{s_e^2V_e}{2 f_K W_c}\right).
\end{aligned}`}
          />
          <Paragraph>
            The score sums <MathFormula tex={String.raw`J_j`} /> in USD across
            tickers. It omits covariance even between routes sharing a leg. For
            fractional holding returns, omitting the variance term{" "}
            <MathFormula tex={String.raw`2s_1s_2\operatorname{Cov}(r_1,r_2)`} />{" "}
            understates risk when it is positive {cite("pwl")}. A split can
            score higher without diversifying the common venue{" "}
            {cite("execution")}.
          </Paragraph>
          <Paragraph>
            <strong>Feasible size.</strong> At venue{" "}
            <MathFormula tex={String.raw`v`} after="," />{" "}
            <MathFormula tex={String.raw`N_v^+,N_v^-`} /> are absolute long and
            short dollars. Sum each leg’s notional divided by leverage{" "}
            <MathFormula tex={String.raw`a_{ev}`} /> to obtain margin{" "}
            <MathFormula tex={String.raw`I_v`} after="." /> With stress fraction{" "}
            <MathFormula tex={String.raw`s_b`} after="," /> cash{" "}
            <MathFormula tex={String.raw`W_v`} /> and usable share{" "}
            <MathFormula tex={String.raw`u_v`} after="," /> require
          </Paragraph>
          <Equation tex={String.raw`I_v+s_b\max(N_v^+,N_v^-)\le u_v W_v.`} />
          <Paragraph>
            The constraints include existing positions. New routes need scanner
            eligibility, funded venues, positive OI and feasible integer
            leverage. Exclude held tickers and no-trade intervals{" "}
            <MathFormula tex={String.raw`[t_a,t_b)`} />. Refuse allocation at
            supplied drawdown ≥ its limit. Leverage is bounded by the requested
            ceiling and minimum entry distance after fees and maintenance.
            Ticker and cluster margin are capped separately as fractions of{" "}
            <MathFormula tex={String.raw`W_c`} after="," /> with a separate
            notional cap per ticker side and no aggregate side cap across
            tickers. At each venue aggregate ticker size is tested against the
            venue cap, OI share, observed turnover share and any depth limit.
            Depth is the smaller bid or ask dollar sum inside the band.
          </Paragraph>
          <Paragraph>
            <strong>Allocation algorithm.</strong> Existing tickers stay fixed.
            For an increment <MathFormula tex={String.raw`\delta`} /> to route{" "}
            <MathFormula tex={String.raw`e`} after="," /> its ticker is
            repriced. The incremental margin and score per dollar are
          </Paragraph>
          <Equation
            tex={String.raw`\Delta M_e=\delta(a_{eA}^{-1}+a_{eB}^{-1}),\qquad
R_e=\Delta J_j/\Delta M_e.`}
          />
          <Paragraph>
            Steps that are infeasible or have{" "}
            <MathFormula tex={String.raw`R_e\le0`} /> or{" "}
            <MathFormula tex={String.raw`R_e<h_a H_e/8760`} /> for annual hurdle{" "}
            <MathFormula tex={String.raw`h_a`} /> are discarded. The highest
            remaining score wins, with ties broken by route name, and the
            procedure repeats on survivors until none qualifies. For each split
            ticker in name order, resize each selected route alone, holding all
            other tickers fixed. An infeasible single scores{" "}
            <MathFormula tex={String.raw`-\infty`} after="." /> A split is kept
            only if
          </Paragraph>
          <Equation
            tex={String.raw`J_j^{\rm split}\ge(1+\gamma)\max_{e\in E_j}J_j^{\rm single}(e).`}
          />
          <Paragraph>
            Otherwise take the highest-scoring single, breaking ties by first
            allocation. This greedy search gives no global guarantee. A gain in
            penalized score implies no corresponding return gain.
          </Paragraph>
          <Paragraph>
            <strong>Allocator defaults {cite("execution")}.</strong> Policy sets{" "}
            <MathFormula tex={String.raw`\delta`} /> as a share of the
            ticker-side cap. Defaults allow 1 ticker (
            <Identifier>max_positions</Identifier> = 1) and 1 route per ticker (
            <Identifier>max_slices</Identifier> = 1). Only splits (
            <Identifier>max_slices</Identifier> {">1"} and ≥2 routes selected)
            face the premium <MathFormula tex={String.raw`\gamma`} after="." />{" "}
            The step, <MathFormula tex={String.raw`f_K`} after="," />{" "}
            <MathFormula tex={String.raw`\gamma`} after="," />{" "}
            <MathFormula tex={String.raw`h_a`} after="," />{" "}
            <MathFormula tex={String.raw`s_b`} after="," />{" "}
            <MathFormula tex={String.raw`u_v`} /> and the shares of open
            interest and observed daily turnover are hand-set defaults. The
            floor <MathFormula tex={String.raw`\epsilon_\phi`} /> on{" "}
            <MathFormula tex={String.raw`1-\hat\phi_e`} /> guards numerical
            stability. Assumptions{" "}
            <MathFormula tex={String.raw`\kappa`} after="," />{" "}
            <MathFormula tex={String.raw`c_m`} /> and{" "}
            <MathFormula tex={String.raw`\sigma_0`} /> have no recorded fit.
            Years have 365d of 24h. A synthetic Lighter long against RISEx and
            Arcus shorts tests allocation and the premium vs. one route. It
            measures neither fills nor crash losses.
          </Paragraph>
          <Paragraph>
            <strong>Live sizing {cite("execution")}.</strong> The operator sets
            the USD target per leg and an explicit per-leg maximum on notional.
            The allocator sizes the proposed routes. How its recommendation
            determines the approved target remains open.
          </Paragraph>
          <Paragraph>
            <strong>Hourly pair sizing [P].</strong> This rule sizes pairs only.
          </Paragraph>
          <Paragraph>
            Let <MathFormula tex={String.raw`R_i`} /> be the hourly log return
            of the cross-venue median close. For trailing spans{" "}
            <MathFormula tex={String.raw`d_j`} /> in days and a floor multiplier{" "}
            <MathFormula tex={String.raw`c_f`} after="," /> the heterogeneous
            autoregression (HAR) {cite("har3")} uses
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
v_d^2&=d^{-1}\sum_{\substack{i=t-24d+1\\R_i\ {\rm finite}}}^{t}R_i^2,\\
\hat v_t&=\hat\beta_0+\sum_j\hat\beta_j v_{d_j},\\
\sigma_{\rm HAR}&=\max(c_f v_7,\hat v_t).
\end{aligned}`}
          />
          <Paragraph>
            <strong>Forecast fit [M].</strong> The spans are 1d, 7d and 30d.
            Closes carry forward ≤24h, and each sum requires{" "}
            <MathFormula tex={String.raw`\max(24,6d)`} /> finite returns. The
            target is the square root of summed squared log returns over
            available hours in the next 24h. Daily origins after 720h of warm-up
            are pooled to fit an intercept and 3 slopes by least squares on
            positive targets and complete predictors. The grid [2026-06-24,
            2026-09-22 12:00) retains 238 tickers with {">720"} closes after
            week one. The floor <MathFormula tex={String.raw`c_f`} /> limits
            downward extrapolation; its value has no recorded calibration{" "}
            {cite("r0")}.
          </Paragraph>
          <Paragraph>
            The coefficients <MathFormula tex={String.raw`\hat\beta_{0:3}`} />{" "}
            are frozen in that order. Historical estimates use full precision.
            Refitting surviving candle files on 13,895 rows gives slightly
            different coefficients. The reason for the difference is unresolved.
            Frozen coefficients still give time-varying volatility forecasts. No
            trained classifier decides whether to trade.
          </Paragraph>
          <Paragraph>
            <strong>Excursion fit [M].</strong> Let{" "}
            <MathFormula tex={String.raw`P`} /> be the initial close and{" "}
            <MathFormula tex={String.raw`P^+,P^-`} /> the maximum high and
            minimum low over the next holding block. Set
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
D_x&=\max(P^+/P-1,1-P^-/P),\\
\hat k&=Q_{1-p}(D_x/\sigma_{\rm HAR}).
\end{aligned}`}
          />
          <Paragraph>
            The study uses 96h blocks and 5% exceedance{" "}
            <MathFormula tex={String.raw`p`} after="." /> Highs must cover ≥80%
            of each block. With no observed low use{" "}
            <MathFormula tex={String.raw`D_x=P^+/P-1`} after="." /> Retain only
            positive finite starting closes and forecasts and finite excursions.
            Across 3,500 nonoverlapping ticker blocks in the training window,
            the archived and refitted <MathFormula tex={String.raw`\hat k`} />{" "}
            agree after rounding. Use the rounded policy multiplier{" "}
            <MathFormula tex={String.raw`k_0`} /> in sizing. This individual
            excursion quantile implies neither liquidation probability nor loss.
            Incomplete windows retain the full day divisor. The block length
            differs from the minimum age for a discretionary exit. Tickers share
            shocks {cite("r0")}.
          </Paragraph>
          <Paragraph>
            <strong>Ticket size.</strong> Let{" "}
            <MathFormula tex={String.raw`a_c`} /> be the scenario cap. For venue
            leverage limits <MathFormula tex={String.raw`a_A,a_B`} /> and
            maintenance rates <MathFormula tex={String.raw`\mu_A,\mu_B`} />, let{" "}
            <MathFormula tex={String.raw`a_{\max}`} /> be the joint leverage
            limit, <MathFormula tex={String.raw`\mu`} /> the maintenance rate,{" "}
            <MathFormula tex={String.raw`\delta_E^\star`} /> the equity buffer.
            For treasury cash <MathFormula tex={String.raw`U`} after="," />{" "}
            retained share <MathFormula tex={String.raw`\delta_U`} /> of initial
            capital and participation limit{" "}
            <MathFormula tex={String.raw`\kappa_V^\star`} />, apply{" "}
            <MathFormula tex={String.raw`\mu`} /> to both legs and size as
            follows
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
a_{\max}&=\min(a_A,a_B),\quad \mu=\max(\mu_A,\mu_B),\\
a&=\min\left(a_c,a_{\max},\frac{1}{k_0\sigma_{\rm HAR}+\mu}\right),\\
S_0&=\frac{(1-\delta_E^\star)Ea}{2n^\star},\\
S&=\min\left(S_0,\tfrac a2[U-\delta_U K]^+,\kappa_V^\star V_{\min}\right).
\end{aligned}`}
          />
          <Paragraph>
            Split slot margin equally. Reject{" "}
            <MathFormula tex={String.raw`S<S_{\min}`} />. The ticket floor{" "}
            <MathFormula tex={String.raw`S_{\min}`} /> and retained share are
            fixed. Other participation caps performed worse in the search. The
            utilization search ends before 2026-09-22 {cite("forecasts", "r0")}.{" "}
            <MathFormula tex={String.raw`V_{\min}`} /> is the smallest finite
            daily turnover, or <MathFormula tex={String.raw`+\infty`} /> if
            neither is finite. Cost imputation leaves this cap unchanged.
          </Paragraph>
          <Paragraph>
            Pairs with <MathFormula tex={String.raw`a_{\max}<a_c-10^{-9}`} />{" "}
            are rejected before sizing even if the forecast selects less; the
            tolerance is numerical. Missing maintenance rates are assumed to be
            1.2% for <Identifier>BTC</Identifier>, <Identifier>ETH</Identifier>{" "}
            and <Identifier>SPY</Identifier>, 2.5% otherwise. Undefined
            forecasts and <MathFormula tex={String.raw`a`} /> below a floor{" "}
            <MathFormula tex={String.raw`a_{\min}`} /> are rejected, the latter
            after observed squeezes {cite("r0")}.
          </Paragraph>
          <Paragraph>
            Write{" "}
            <MathFormula tex={String.raw`b=k_0\sigma_{\rm HAR}`} after="." />{" "}
            For an isolated leg without fees at{" "}
            <MathFormula tex={String.raw`1/a=\mu+b`} after="," /> maintenance
            moves with the mark. Solving for zero room gives a short rise of{" "}
            <MathFormula tex={String.raw`b/(1+\mu)`} /> and a long fall of{" "}
            <MathFormula tex={String.raw`b/(1-\mu)`} after="." /> For{" "}
            <MathFormula tex={String.raw`0<\mu<1`} /> and{" "}
            <MathFormula tex={String.raw`b>0`} />, the short reaches maintenance
            first at equal adverse fractions. At{" "}
            <MathFormula tex={String.raw`\mu=0`} /> the distances coincide.
          </Paragraph>
          <Paragraph>
            The gate computes the slot at initial capital and maximum leverage,
            then applies the volume cap before pricing. Uncapped size is{" "}
            <MathFormula
              tex={String.raw`(1-\delta_E^\star)K a_c/(2n^\star)`}
              after="."
            />{" "}
            Gate pricing extrapolates only for capped sizes {">$25k"}. Final
            tickets can be smaller. Pairs passing the same gate can consume
            different liquidity {cite("r0", "cost")}.
          </Paragraph>
          <Paragraph>
            <strong>Paper sizing.</strong> Planning uses continuous leverage
            with venue equity and treasury where configured. Policy floors
            leverage to an integer ≥1 for execution and margin. Venue validation
            separately requires a divisor of 10,000 on Lighter. Plans above a
            hand-set share of{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>{" "}
            are rejected before the optional clamp. The agreement preset caps
            each accepted leg at <MathFormula tex={String.raw`0.10K`} /> and
            records both the planned and capped sizes{" "}
            {cite("execution", "replay")}.
          </Paragraph>
          <Paragraph>
            <strong>Local solvency.</strong> Cash{" "}
            <MathFormula tex={String.raw`B_v`} after="," /> signed unsettled PnL{" "}
            <MathFormula tex={String.raw`\Pi_j^{u}`} /> on leg{" "}
            <MathFormula tex={String.raw`j`} after="," /> current absolute
            notional <MathFormula tex={String.raw`N_j`} /> and maintenance
            fraction <MathFormula tex={String.raw`\mu_j`} /> determine
            cross-margin room{" "}
            <span
              className="scroll-mt-24 target:bg-ink-wash target:outline-2"
              id="term-room"
            >
              <MathFormula tex={String.raw`H_v`} />
            </span>{" "}
            (USD) and distance <MathFormula tex={String.raw`d_v`} /> per gross
            dollar {cite("liq", "extended-liquidation")}. Let{" "}
            <MathFormula tex={String.raw`N_v=\sum_{j\in v}N_j`} /> denote gross
            notional. Superscripts <MathFormula tex={String.raw`c,w`} /> denote
            closing and adverse marks. For{" "}
            <MathFormula tex={String.raw`N_v>0`} /> use
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
H_v&=B_v+\sum_{j\in v}(\Pi_j^{u}-\mu_j N_j),\\
d_v&=\frac{H_v}{N_v}.
\end{aligned}`}
          />
          <Paragraph>
            Positive aggregate room does not cover a local deficit (Figure 1).
          </Paragraph>
          <Paragraph>
            <strong>Adverse marks.</strong> Write{" "}
            <MathFormula tex={String.raw`l_v,h_v,c_v`} /> for hourly low, high
            and close. Forward-fill each close, replace missing extrema by that
            close and expand the range to include it. With positive closes,{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            clips the long low and short high at the other leg’s corresponding
            extreme translated at the closing price ratio.
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
P_A^w&=\max(l_A,l_B c_A/c_B),\\
P_B^w&=\min(h_B,h_A c_B/c_A).
\end{aligned}`}
          />
          <Paragraph>
            Even an imputed opposite extreme can clip a wick. Without valid
            clipping inputs use the local extreme. Use the closing ratio at
            entry or if the local extreme is still missing. Carry the last ratio
            when the close is unavailable. Simultaneous worst marks across
            assets can create a breach. At entry set{" "}
            <MathFormula tex={String.raw`d_v^0=\max(d_v^c,10^{-9})`} /> on both
            venues. Skip flat venues. For zero adverse gross on a held venue set{" "}
            <MathFormula tex={String.raw`d_v^w=1`} after="." />
          </Paragraph>
          <Paragraph>
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            requests collateral at{" "}
            <MathFormula tex={String.raw`d_v^w\leq\theta_T d_v^0`} /> relative
            to reference <MathFormula tex={String.raw`d_v^0`} after="." /> It
            skips late credit at{" "}
            <MathFormula tex={String.raw`d_v^w\leq\theta_D d_v^0`} /> or
            nonpositive room. Both trigger fractions are fixed. Figure 3 gives
            the pass order. For <MathFormula tex={String.raw`N_v^c>0`} /> and
            closing distance &gt;{" "}
            <MathFormula tex={String.raw`\rho^\star d_v^0`} /> release{" "}
            <MathFormula tex={String.raw`X_v`} /> {cite("r0")}
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
I_v&=\sum_{j\in v} S_j^{\rm pair}/a_j,\\
X_v&=\left[\min\left(H_v^c-c_\rho\rho^\star d_v^0 N_v^c,
B_v-I_v\right)\right]^+ .
\end{aligned}`}
          />
          <Paragraph>
            Here <MathFormula tex={String.raw`S_j^{\rm pair}`} /> denotes entry
            USD per leg of held pair <MathFormula tex={String.raw`j`} />,
            distinct from the allocator’s ticker total. The release ratio{" "}
            <MathFormula tex={String.raw`\rho^\star`} /> and hand-set
            coefficient <MathFormula tex={String.raw`c_\rho`} /> scale the
            reference room a venue keeps before releasing cash. Initial margin
            can bind first. Search also tested other values of{" "}
            <MathFormula tex={String.raw`\rho^\star`} after="." />
          </Paragraph>
          <Paragraph>
            <strong>Transfer bound.</strong> At fixed marks without fills, cash{" "}
            <MathFormula tex={String.raw`x`} /> adds{" "}
            <MathFormula tex={String.raw`x`} /> to room. Restoring closing
            distance <MathFormula tex={String.raw`d_v^0`} /> and leaving
            fraction <MathFormula tex={String.raw`u_c`} /> of gross at the
            extreme requires
          </Paragraph>
          <Equation
            tex={String.raw`x\geq\max(0,d_v^0N_v^c-H_v^c,u_c N_v^w-H_v^w).`}
          />
          <Paragraph>
            The chosen <MathFormula tex={String.raw`u_c`} /> is a cushion [A].
            At fixed marks and quantities without fees, treasury funding adds{" "}
            <MathFormula tex={String.raw`x`} /> to summed room and subtracts{" "}
            <MathFormula tex={String.raw`x`} /> from cash, preserving{" "}
            <MathFormula tex={String.raw`U+\sum_v H_v`} after="." /> Transfers
            between venues conserve summed room alone. The engine visits venues
            in sorted order and can exhaust treasury, including entry reserves.
            Neither a partial rescue with negative room nor the sixth pass
            requires a final solvency check.
          </Paragraph>
          <Paragraph>
            With indicator <MathFormula tex={String.raw`\mathbb{1}[\cdot]`} />{" "}
            and actual credit <MathFormula tex={String.raw`x`} /> after the
            lateness check, take the first matching branch.
          </Paragraph>

          <Equation
            tex={String.raw`\begin{aligned}
D_v&=\mathbb{1}[d_v^w\le\theta_D d_v^0\lor H_v^w\le0],\\
\text{action}&=\begin{cases}
\text{reset, end}&x>0,\\
\text{liquidate}&H_v^w\le0,\\
\text{exit, retest}&D_v=1,\\
\text{hold}&\text{otherwise}.
\end{cases}
\end{aligned}`}
          />

          <Figure
            label="A credited transfer ends the pass. With no credit, room determines whether the engine liquidates, exits one pair or holds."
            caption={
              <span className="lining-nums tabular-nums">
                {" "}
                Figure 3. Hourly pair simulation, one venue {cite("r0")}. Any
                credit ends the pass and resets only the recipient’s reference
                to its closing distance, floored as at entry. A flat venue loses
                its reference. A pair exit triggers a retest (≤6 passes).
                Liquidation closes every pair touching the venue.
              </span>
            }
          >
            <RoomFigure />
          </Figure>
          <Paragraph>
            <strong>Exit interpolation.</strong> With positive room, distance{" "}
            <MathFormula
              tex={String.raw`d_v^w\le d_{\rm exit}=\theta_D d_v^0`}
            />{" "}
            and no credit, set{" "}
            <MathFormula tex={String.raw`Z=H_v-d_{\rm exit}N_v`} />. At fixed
            quantities, room and gross are affine from previous mark to adverse
            extreme. The fractional path location is
          </Paragraph>
          <Equation
            tex={String.raw`\lambda_{\rm hit} = \operatorname{clip}_{[0,1]}
\frac{Z_{\rm prev}}{Z_{\rm prev}-Z_w}.`}
          />
          <Paragraph>
            Evaluate <MathFormula tex={String.raw`Z_{\rm prev}`} /> at prior
            marks with current cash, holdings and accrued funding. Use the
            extreme if{" "}
            <MathFormula
              tex={String.raw`|Z_{\rm prev}-Z_w|\le10^{-15}K`}
              after="."
            />{" "}
            Otherwise an interior crossing requires{" "}
            <MathFormula tex={String.raw`Z_{\rm prev}>0>Z_w`} after="." /> Exit
            the pair with the lowest local closing PnL including funding,
            earliest entry first on ties. Scale the partner close by the
            affected leg’s trigger-to-close ratio when its closing ratio is
            positive. Otherwise retain the partner close. On liquidation the
            partner closes at the hourly close. For affected account equity{" "}
            <MathFormula tex={String.raw`E_v^w`} /> at adverse marks, the
            account keeps{" "}
            <MathFormula tex={String.raw`[\min(E_v^w,\hat\chi M_v^w)]^+`} />{" "}
            with maintenance due{" "}
            <MathFormula tex={String.raw`M_v^w`} after="," /> using the study’s
            Lighter calibration of <MathFormula tex={String.raw`\hat\chi`} />{" "}
            across venues [A] {cite("r0")}. Lighter specifies separate market
            fractions and a partial liquidation stage {cite("liq")}. Allocate
            retained cash by entry notional.
          </Paragraph>
          <Paragraph>
            <strong>Look-ahead.</strong> Clipping, transfer size, pair selection
            and partner pricing depend on a close potentially later than the
            interpolated trigger. Changing that close can change an earlier
            rescue or exit. Bars cannot establish the order of breach, transfer
            and fill. The return bias has unknown sign {cite("r0")}.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[4]}>
          <Paragraph>
            At each completed{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            bar with positive logged equity and no entry block, scan{" "}
            <MathFormula tex={String.raw`e\in\mathcal E_t`} /> by descending{" "}
            <Term name="carry">
              <MathFormula tex={String.raw`g_t`} />
            </Term>{" "}
            even at capacity. Reject held or blocked tickers and subminimum
            volume caps. With space, also require a feasible plan (§4). Let{" "}
            <MathFormula tex={String.raw`o_t`} /> be the first survivor, empty
            if none or no scan. Ties have no economic rule.
          </Paragraph>
          <Paragraph>
            Let <MathFormula tex={String.raw`b_t`} /> be the route saved at bar
            end (initially empty). Set <MathFormula tex={String.raw`b_t=o_t`} />{" "}
            if unblocked with a free slot at the entry test and{" "}
            <MathFormula tex={String.raw`b_t=\varnothing`} /> otherwise. Filling
            the last slot saves the route just entered. A scan while full saves
            none.
          </Paragraph>
          <Paragraph>
            At capacity the frozen policy would close the weakest holding that
            has reached its minimum hold only if the leader matched the saved
            route. This switch cannot fire. When the portfolio is full at the
            scan, the preceding bar either saved no route or saved the route
            that filled the last slot. In the second case its ticker is still
            held, so the scan excludes it.
          </Paragraph>
          <Paragraph>
            With <MathFormula tex={String.raw`\Delta t`} />
            &nbsp;h since the last entry (initially{" "}
            <MathFormula tex={String.raw`+\infty`} /> for the spacing test),
            confirmation length <MathFormula tex={String.raw`n_s`} /> and
            portfolio entry spacing <MathFormula tex={String.raw`h_s`} />,
            require
          </Paragraph>

          <div id="entry-rule">
            <div className="text-right font-display text-sm">(1)</div>
            <Equation
              tex={String.raw`\begin{aligned}
\text{enter }e\iff{}& e=o_t\ne\varnothing,\ \Delta t\ge h_s,\\
& b_{t-i}=e\quad (i=1,\ldots,n_s-1),\\
&\text{free slot, no block},\\
&\text{finite closes, valid ticket}.
\end{aligned}`}
            />
          </div>

          <div className="fund-2-loop border-l border-line pl-4 font-mono text-sm leading-6">
            <div>Settle held legs → mark both sides</div>
            <div>
              Run venue passes (
              <a
                href="#sizing-and-the-treasury"
                className="underline underline-offset-4"
              >
                §4
              </a>
              ) → release excess
            </div>
            <div>Exit at loss floor, else at expiry</div>
            <div>Check run loss → drawdown → log equity</div>
            <div>Exit on expired carry after minimum hold</div>
            <div>
              Rank → test entry{" "}
              <a className="underline underline-offset-4" href="#entry-rule">
                (1)
              </a>
            </div>
            <div>Open ≤1 pair → save or clear leader</div>
            <div>At sample end close all → update equity</div>
          </div>

          <Equation
            tex={String.raw`\begin{aligned}
\text{flat}&\xrightarrow{\text{entry (1)}}\text{held},\\
\text{held}&\xrightarrow{\text{exit or run stop}}\text{flat},\\
\text{held}&\xrightarrow{\text{wipe}}\text{survivor}
\xrightarrow{\text{exit}}\text{flat}.
\end{aligned}`}
          />

          <Paragraph>
            From minimum age <MathFormula tex={String.raw`h_m`} /> exit when all
            3 shorter means exist and their minimum is nonpositive. At maximum
            age <MathFormula tex={String.raw`h_x`} /> take a hard exit
            regardless of carry. For closing leg gains including funding{" "}
            <MathFormula tex={String.raw`D_A,D_B`} after="," /> entry plus
            hard-exit costs <MathFormula tex={String.raw`C`} /> and floor{" "}
            <MathFormula tex={String.raw`\ell_f^\star`} after="," /> the pair is
            stopped at{" "}
            <MathFormula
              tex={String.raw`D_A+D_B-C\le-\ell_f^\star S`}
              after="."
            />{" "}
            A breach at hour <MathFormula tex={String.raw`i`} /> blocks entry
            for <MathFormula tex={String.raw`h_p`} /> hours,{" "}
            <MathFormula tex={String.raw`i\le t<i+h_p`} after="." /> Set{" "}
            <MathFormula tex={String.raw`E_{\rm start}=K`} /> initially and
            reset it to equity on restart. On a nonempty portfolio,{" "}
            <MathFormula
              tex={String.raw`E-E_{\rm start}\le-\ell_r\max_j S_j^{\rm pair}`}
            />{" "}
            closes all positions and pauses entry for{" "}
            <MathFormula tex={String.raw`h_r`} />
            &nbsp;hours. With a positive running peak and no active drawdown
            pause, drawdown <MathFormula tex={String.raw`\ge\ell_k`} /> resets
            the peak to equity and pauses entry for{" "}
            <MathFormula tex={String.raw`h_k`} />
            &nbsp;hours without closing holdings {cite("r0")}. Paper orders
            closure at that limit {cite("execution")}.
          </Paragraph>

          <Paragraph>
            Loss and run limits use separate clocks. Search restored the loss
            floor. Shorter maximum holding times in its place, alternative run
            halts, loss pauses and confirmation and spacing rules lost the
            comparison. Other fixed guards have no further recorded calibration{" "}
            {cite("forecasts", "r0", "cost", "overview")}.
          </Paragraph>

          <Paragraph>
            <strong>Portfolio limits.</strong> For configured size{" "}
            <MathFormula tex={String.raw`S_c`} />, leverage{" "}
            <MathFormula tex={String.raw`a_0`} />, slot count{" "}
            <MathFormula tex={String.raw`n_c`} />, reserve share{" "}
            <MathFormula tex={String.raw`r_c`} />, count of existing legs on
            venue <MathFormula tex={String.raw`n_v^{\rm leg}`} /> and candidate
            integer leverage <MathFormula tex={String.raw`a_e`} />, define{" "}
            <MathFormula tex={String.raw`I_0=S_c/a_0`} /> and{" "}
            <MathFormula tex={String.raw`K_s=2n_c I_0/(1-r_c)`} />. At slot
            admission, paper caps the venue margin proxy{" "}
            <MathFormula tex={String.raw`n_v^{\rm leg} I_0+S_c/a_e`} /> at{" "}
            <MathFormula tex={String.raw`\max(I_0,c_s K_s)`} after="." /> The
            hand-set share <MathFormula tex={String.raw`c_s`} /> is larger in
            the agreement preset {cite("execution")}.
          </Paragraph>
          <Paragraph>
            <strong>Concentration [A].</strong> For positive committed margin,
            let <MathFormula tex={String.raw`z_v=I_v/\sum_b I_b`} after="." />{" "}
            The checks bound <MathFormula tex={String.raw`\max_v z_v`} /> and
            the Herfindahl index of fractional shares{" "}
            <MathFormula tex={String.raw`\sum_v z_v^2`} /> {cite("hhi")}.
            Adoption of the proposed one-half ceiling and of the index limit
            remains open. At equal leverage Figure 1 gives shares of ½, ¼ and ¼,
            index <MathFormula tex={String.raw`3/8`} after="." /> Failure of the
            shared account removes the entire long {cite("execution")}.
          </Paragraph>
          <Paragraph>
            <strong>Entry controls [A].</strong> The forecast gate charges error
            measured on settled, nonoverlapping windows of equal horizon. The
            persistence check can reject entry on a spread far above its
            trailing mean. Estimated recent liquidation intensity can cut size,
            widen buffers or pause entry. Thresholds and incremental value
            remain open. The breadth detector remains in shadow mode. Alert
            zones depend on asset class, separately from the entry distance
            limit {cite("execution")}.
          </Paragraph>
          <Paragraph>
            Sessions, delistings, corporate actions and unlocks are checked
            before exposure increases. Depth, order, position and collateral
            limits bind concurrently. Splitting orders or accounts leaves
            aggregate venue exposure unchanged.
          </Paragraph>
          <Paragraph>
            <strong>Order ownership [A].</strong> 1 ticker owns inventory across
            accounts. Hedged runs execute serially. The second short in Figure 1
            adds one coin at A. Each fill updates imbalance{" "}
            <MathFormula tex={String.raw`u=\sum_v q_v`} after="." /> Zero
            imbalance proves neither completion nor absence of resting orders{" "}
            {cite("execution")}.
          </Paragraph>
          <Paragraph>
            <strong>Before placement.</strong> The adapter verifies trading
            status, fee tier, maintenance, leverage mode, realized collateral,
            resting orders and ticket limits. It rechecks the order book after
            reading margin and escalates unknown margin or order status after a
            bounded wait. Unreadable entry prices preclude liquidation
            estimates. Discretionary orders can wait for favorable settlements.
            Protective exits take precedence {cite("execution")}.
          </Paragraph>
          <Paragraph>
            <strong>Paper workflow.</strong> Policy sets the target and the
            engine executes changes. The proposed controls [A] would log
            rejections by status, order book age, depth, session, collateral and
            attempted shorts of the venue’s own token {cite("execution")}.
          </Paragraph>
          <ol className="flex list-decimal flex-col gap-4 pl-5 font-display leading-relaxed">
            <li>
              <strong>Quantize.</strong> For reduced positive steps{" "}
              <MathFormula tex={String.raw`n_i/d_i`} /> use{" "}
              <MathFormula
                tex={String.raw`h_q=\operatorname{lcm}(n_1,n_2)/\gcd(d_1,d_2)`}
                after="."
              />{" "}
              For current long coins{" "}
              <MathFormula tex={String.raw`q`} after="," /> venue mids{" "}
              <MathFormula tex={String.raw`m_A,m_B`} /> and{" "}
              <MathFormula
                tex={String.raw`P_{\rm ref}=(m_A+m_B)/2`}
                after=","
              />{" "}
              reject <MathFormula tex={String.raw`S/P_{\rm ref}<q`} /> and
              otherwise target{" "}
              <MathFormula
                tex={String.raw`q+h_q\lfloor(S/P_{\rm ref}-q)/h_q\rfloor`}
                after="."
              />{" "}
              This rounds the increment down even off the joint grid.
            </li>
            <li>
              <strong>Place.</strong> Journal intent and client order identifier
              (ID) before sending. The manual engine requotes one{" "}
              <Identifier>post-only</Identifier> leg at the touch, hedging each
              fill by <Identifier>IOC</Identifier> within budget{" "}
              {cite("rise-orders", "lighter-orders")}. Two-sided immediate
              orders clip each chunk to both touches. Additional modes [A] rest
              both legs or improve a deep touch by one tick.
            </li>
            <li>
              <strong>Schedule.</strong> Paper doubles the cheaper expected
              one-way cost of posting on either venue and crossing the hedge.
              Entries and discretionary exits can start with limits. By default
              the scheduler requests a stop after 1,800s and abandons fallback
              if the run is still busy 120s later. Otherwise it validates a
              fresh taker ticket for the residual. Risk exits use taker tickets
              once the runner is idle and the pair is ready.{" "}
              <Term name="policy">
                <MathFormula tex={String.raw`R_0`} />
              </Term>{" "}
              uses 5min only to estimate cost {cite("execution", "r0")}.
            </li>
            <li>
              <strong>Resolve.</strong> The engine never retries a placement.
              For an unknown <Identifier>post-only</Identifier> result it
              queries the announced client ID once and resumes tracking on a
              match. A missing ID, miss or lookup failure leaves placement
              unresolved. An unknown market <Identifier>IOC</Identifier> goes
              straight to reconciliation {cite("execution")}.
            </li>
            <li>
              <strong>Reconcile and stop.</strong> Assume exclusive account use
              per market. Require stable positions for 1 settlement timeout,
              waiting ≤4 timeouts. Compare with known fills, cancel known
              resting orders, hedge known limit fills and stop. Hedging after an
              unknown market <Identifier>IOC</Identifier> defaults off. For
              signed positions{" "}
              <MathFormula tex={String.raw`q_A,q_B`} after="," /> residual{" "}
              <MathFormula tex={String.raw`u=q_A+q_B`} /> changes to{" "}
              <MathFormula tex={String.raw`u+\Delta q`} /> on signed fill{" "}
              <MathFormula tex={String.raw`\Delta q`} /> and stays unchanged on
              acknowledgement {cite("execution")}.
            </li>
          </ol>
          <Paragraph>
            <strong>Residuals.</strong> Scale the posting step, hedge step and
            absolute unmatched coins to integers{" "}
            <MathFormula tex={String.raw`a_x,a_y,d`} /> on a common denominator.
            A top-up of <MathFormula tex={String.raw`k_x`} /> steps must satisfy{" "}
            <MathFormula
              tex={String.raw`a_x k_x+d\equiv0\pmod{a_y}`}
              after="."
            />{" "}
            With <MathFormula tex={String.raw`g=\gcd(a_x,a_y)`} /> there is no
            solution unless <MathFormula tex={String.raw`g\mid d`} after="." />{" "}
            Otherwise take the least admissible representative of
          </Paragraph>
          <Equation
            tex={String.raw`k_x\equiv-(d/g)(a_x/g)^{-1}\pmod{a_y/g}.`}
          />
          <Paragraph>
            Modulo 1 the congruence is automatic. Require{" "}
            <MathFormula tex={String.raw`k_x\ge1`} /> and add periods until both
            minima hold. Divide each minimum notional and maximum quote by its
            leg’s order price. Round coin minima up and caps down to the common
            step. Let <MathFormula tex={String.raw`l`} /> be the maximum of 1
            common step and all rounded minima,{" "}
            <MathFormula tex={String.raw`u_{\max}`} /> the smallest rounded size
            or quote cap. Reject the whole remainder below{" "}
            <MathFormula tex={String.raw`l`} />. For any tail{" "}
            <MathFormula tex={String.raw`r`} /> and finite{" "}
            <MathFormula tex={String.raw`u_{\max}>0`} />, set{" "}
            <MathFormula tex={String.raw`n=\lceil r/u_{\max}\rceil`} />. If{" "}
            <MathFormula tex={String.raw`r<nl`} />, shrink the proposed chunk to
            leave enough for the tail. Incompatible hard size limits can reject
            the order. A price-dependent cap, current minimum notional or
            insufficient liquidity can leave the plan waiting. A maximum quote
            below the largest minimum notional turns a wait, cap failure or
            partition failure into a stop.
          </Paragraph>
          <Paragraph>
            <strong>Price checks.</strong> Entry requires{" "}
            <MathFormula tex={String.raw`(P_B-P_A)/P_A\ge-\alpha_p`} /> and mid
            divergence{" "}
            <MathFormula tex={String.raw`|m_B-m_A|/\min(m_A,m_B)\le\alpha_m`} />{" "}
            for leg order prices <MathFormula tex={String.raw`P_A,P_B`} /> and
            common limit <MathFormula tex={String.raw`\alpha_m=\alpha_p`} />. A
            decrease caps the premium at{" "}
            <MathFormula tex={String.raw`+\alpha_p`} after="." /> For estimated
            slippage plus basis cost <MathFormula tex={String.raw`C_b`} /> and
            hourly carry <MathFormula tex={String.raw`c_h`} after="," /> the
            edge budget for holding <MathFormula tex={String.raw`H_o`} /> hours
            is{" "}
            <MathFormula
              tex={String.raw`\operatorname{clip}_{[\alpha_l,\alpha_h]}(C_b+\omega[c_h H_o-C_b]^+)`}
              after="."
            />{" "}
            The default share is{" "}
            <MathFormula tex={String.raw`\omega=1/4`} after="." /> For a fill of{" "}
            <MathFormula tex={String.raw`q_{\rm fill}`} /> coins against{" "}
            <MathFormula tex={String.raw`q_{\rm avail}`} /> available at that
            level, shift the level price against the taker by the spread times{" "}
            <MathFormula
              tex={String.raw`u_s+u_d q_{\rm fill}/q_{\rm avail}`}
              after=","
            />{" "}
            rounding the shift up to a tick and respecting the limit. The
            simulation defaults are{" "}
            <MathFormula tex={String.raw`u_s=1/4,u_d=1/2`} after="." />
          </Paragraph>
          <Paragraph>
            Both execution breakers default off. At equal positions the engine
            stops after two consecutive premium breaches or a breach by the
            quantity-weighted mean of ≥2 chunk premiums from leg VWAPs. On
            throttling (including HTTP 429 {cite("rfc2")}) the engine suspends
            new chunks and cancels quotes until a probe after cooldown. Hedges,
            reductions and cancels remain enabled; stable inventory can hide an
            unacknowledged order and a freeze can prevent reductions. Orders,
            fills and positions are reconciled even after halting increases{" "}
            {cite("execution")}.
          </Paragraph>
          <Paragraph>
            <strong>Repair [A].</strong> Track unmatched coins and their age
            across the ticker. Repair starts at partial fill and escalates at
            the deadline. Liquidation or automatic deleveraging{" "}
            {cite("hyperliquid-reduction")} changes actual inventory first. In
            Figure 1 losing B leaves one coin long. Selling all of A would leave
            one coin short. Losing A leaves two coins short. One instruction
            exits all surviving slices {cite("execution")}.
          </Paragraph>
          <Paragraph>
            The close budget widens in stages to its ceiling. Unanswered
            requests remain unresolved. A position is confirmed flat only with
            reconciled fills, no open orders and zero positions in every
            affected account. Sequence, deadlines and substitute hedging during
            outages remain open. Pair replay gives no split time-to-flat
            distribution {cite("replay")}.
          </Paragraph>
          <Paragraph>
            <strong>A1 in paper.</strong> After a wipe{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            closes the partner at the hourly close. A booked hourly venue wipe
            closing a pair creates an A1 orphan record tracking the unhedged
            leg. The assigned liquidation hour differs from detection time. A1
            attempts <Identifier>reduce-only</Identifier> orders until flat.
            Each <Identifier>IOC</Identifier> walks the simulated ladder to its
            limit. Partial fills leave exposure until confirmed flat. The record
            keeps detection, order and confirmed flat times {cite("replay")}.
          </Paragraph>
          <Paragraph>
            <strong>Controls [A].</strong> Automatic deleveraging also triggers
            repair. The first fill is recorded. Paper acceptance [D] requires an
            alert or entry block on open-leg reads {">60s"} old and a{" "}
            <MathFormula tex={String.raw`Q_{.95}`} /> close time ≤180s over ≥20
            events. The proposed clock runs from detection to confirmed flat [J]{" "}
            {cite("operations")}. The replay starts at liquidation. Its budget
            includes detection and execution. Even fresh reads can predate the
            breach. With 20/20 independent successes the one-sided 95% lower
            success bound {cite("cp")} is only{" "}
            <MathFormula tex={String.raw`0.05^{1/20}=0.861`} after="." />{" "}
            Passing in paper cannot establish the loss budget.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[5]}>
          <Paragraph>
            For a hedge of <MathFormula tex={String.raw`q`} /> coins at{" "}
            <MathFormula tex={String.raw`p`} after="," /> set{" "}
            <MathFormula tex={String.raw`s=+1`} /> on buys,{" "}
            <MathFormula tex={String.raw`s=-1`} /> on sells. Hedge mids{" "}
            <MathFormula tex={String.raw`m_0,m_x,m_h`} /> are sampled at target
            resolution, first-leg fill and hedge execution respectively. Dollar
            shortfall before fees is {cite("execution")}
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
s q(p-m_0)&=s q(p-m_h)\\
&\quad+s q(m_h-m_x)\\
&\quad+s q(m_x-m_0).
\end{aligned}`}
          />
          <Paragraph>
            The three terms are the costs of crossing, legging and timing. For
            non-hedge fills use{" "}
            <MathFormula tex={String.raw`m_h=m_x=m_c`} after="," /> the chunk
            mid. Legging then vanishes. Add net fees and, per leg,{" "}
            <MathFormula
              tex={String.raw`s_0[q_{\rm target}-q_{\rm filled}]^+ (m_{\rm final}-m_0)`}
              after=","
            />{" "}
            where <MathFormula tex={String.raw`s_0`} /> is the intended side’s
            sign, <MathFormula tex={String.raw`q_{\rm filled}`} /> is net coins
            in that direction and{" "}
            <MathFormula tex={String.raw`m_{\rm final}`} /> is the leg mid at
            run end, or the current leg mid while the run is active. The order
            limit bounds adverse spread cost from above {cite("execution")}.
          </Paragraph>
          <Paragraph>
            For predictable residual coins{" "}
            <MathFormula tex={String.raw`u(t)`} /> and a driftless price
            diffusion with constant local variance [A], with{" "}
            <MathFormula
              tex={String.raw`\operatorname E\int u(t)^2\,dt<\infty`}
            />
            , variance in USD squared is
          </Paragraph>
          <Equation
            tex={String.raw`\sigma_P^2\operatorname E\!\int u(t)^2\,dt,\qquad
\sigma_P=m_{\rm pair}\sigma_{\rm frac}.`}
          />
          <Paragraph>
            Use both mids at run start, or both current mids if either is
            missing. Their mean <MathFormula tex={String.raw`m_{\rm pair}`} />{" "}
            is in USD/coin. Take the larger annualized fractional mark
            volatility divided by{" "}
            <MathFormula tex={String.raw`\sqrt{8760\times3600}`} /> for{" "}
            <MathFormula tex={String.raw`\sigma_{\rm frac}`} after="." /> From
            zero at run start, the diagnostic integrates squared cumulative
            signed fills to the run end, or to the current time for an active
            run. A later fill extends the integration to its timestamp. With
            fill and later mids <MathFormula tex={String.raw`m`} /> and{" "}
            <MathFormula tex={String.raw`m'`} after="," /> effective spread{" "}
            <MathFormula tex={String.raw`2s(p-m)/m`} /> equals realized spread{" "}
            <MathFormula tex={String.raw`2s(p-m')/m`} /> plus{" "}
            <MathFormula tex={String.raw`2[s(m'-m)/m]`} /> on the same sample.
            Here the effective spread uses the fill mid. The US equity reporting
            convention generally uses the receipt mid {cite("sec2")}.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[6]}>
          <Paragraph>
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            starts its grid at midnight on 2025-01-01. Each run starts flat and
            may trade before measurement. Measurement begins at midnight on
            2025-02-05 and preserves holdings, cash and stop clocks. Hourly
            changes start at 01:00. Daily equity ends at midnight on 2026-12-22,
            hourly data 6h later at 06:00 {cite("r0")}.
          </Paragraph>
          <Paragraph>
            Each simulation entry uses one route, confirming and pricing at the
            same close without a later executable quote. The simulation uses the
            fee and fill model (
            <a
              href="#signal-and-execution-price"
              className="underline underline-offset-4"
            >
              §3
            </a>
            ). Funding is the only financing flow. Idle yield is zero. Shared
            price proxies suppress basis. Surviving listings and snapshot
            metadata condition the sample {cite("r0", "cost")}. The 2026
            volatility fit and 2026-12 order books price even the 2025 crash. No
            historical run follows paper from data arrival through settlement.
          </Paragraph>
          <Paragraph>
            Volume is trailing 30d mean daily turnover (≥24 finite observations
            for hourly feeds) or a constant. For costs only, carry turnover
            forward ≤30d and use $2 million/d for missing or nonpositive values.
            Zero observed turnover caps size at zero. Paper uses 24h scan
            turnover and checks depth. Turnover cannot guarantee simultaneous
            depth. The comparison changes price and volume sources together.
          </Paragraph>
          <Paragraph>
            <strong>Transfer clock [A].</strong> For latency{" "}
            <MathFormula tex={String.raw`t_v^{\rm lat}`} /> minutes,{" "}
            <MathFormula
              tex={String.raw`p^{\rm late}_v=\min(1,t_v^{\rm lat}/60)`}
            />{" "}
            is the probability of missing the hour boundary under uniform
            timing. The model uses 5min for RISEx and withdrawal proxies of
            28min for Lighter mainnet and 6min for Robinhood Chain. It assumes
            28min for Arcus, 10min for Hyperliquid and 30min elsewhere. Draws
            omit outage correlation {cite("cost")}.
          </Paragraph>
          <Paragraph>
            Only the 100 daily runs use these latencies. Breach can precede the
            hour boundary. Since credit changes later holdings, the fixed
            extremes need not bound the random path.
          </Paragraph>
          <ul className="flex list-disc flex-col gap-4 pl-5 font-display leading-relaxed">
            <li>
              <strong>Brackets.</strong> The 3 staggered starts are crossed with
              both transfer rules at $30k, seed 7 and the reference entry
              spacing. A later start delays eligibility. All 6 cases share
              measurement dates and weight.
            </li>
            <li>
              <strong>Portfolios.</strong> The first 14 of 100 portfolios run
              under both never late and always late (27,095–32,964&nbsp;USD,
              starts and spacing varied). Timing governs funded emergency
              transfers in the critical pass. Both rules allow earlier top-ups.
            </li>
            <li>
              <strong>Daily equity.</strong> Each of 100 runs draws capital and
              seed uniformly on the integers 27,000–33,000&nbsp;USD and
              1–999,999, respectively, and start and spacing uniformly on
              hand-set ranges (generator seed 20261222). The first 14 daily
              paths use their own draws, separately from the fixed pairs{" "}
              {cite("r0", "selection")}.
            </li>
          </ul>
          <h3 className="mt-4 font-sc text-[0.8125rem] leading-relaxed text-ink-deep">
            Funding, basis and costs
          </h3>
          <Paragraph>
            At start 1 with timely credit, trades are assigned to their closing
            quarter. The 8 quarters intersecting the window (first and last
            partial) give, in percent of starting capital [P, IS] {cite("cost")}
            ,
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
\underbrace{28.5952}_{\rm funding}
+\underbrace{6.8869}_{\rm price}
-\underbrace{10.3416}_{\rm costs}\\
=25.1405.
\end{aligned}`}
          />
          <Paragraph>
            Marked equity gains 24.8456% of{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>{" "}
            over the same window (25.6875&nbsp;pp unmasked less 0.8419&nbsp;pp
            in October), 0.2949&nbsp;pp below closed net. A trade already held
            at the start contributes its full life to closed net but only
            subsequent changes to equity. The difference measures neither event
            loss nor execution cost {cite("cost")}.
          </Paragraph>
          <Paragraph>
            On the common window, read calm annual percentage rates (APR, % of{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>
            /yr) in (never late, always late) order, 1 hourly run per value [P,
            IS]. The first 2 starts each give (13.7234, 13.4976), the third
            gives (13.6084, 13.5619). At start 1, lagging basis alone by 1h or
            3h gives (11.79, 10.45) or (10.94, 10.05). Funding and execution
            clocks stay fixed. A <MathFormula tex={String.raw`Q_{.75}`} />{" "}
            half-spread with 2× fitted intercept and slope gives (11.83, 10.95).
            Adding 30bp per round trip outside <Identifier>BTC</Identifier>,{" "}
            <Identifier>ETH</Identifier> and <Identifier>SPY</Identifier> gives
            (6.30, 6.27) {cite("cost")}.
          </Paragraph>
          <Paragraph>
            The calibrated grid averages 13.6021%/yr. The first 2 starts share
            their first entry. The third enters separately under both timings{" "}
            {cite("r0")}.
          </Paragraph>
          <Paragraph>
            Lag, upper-quartile half-spread, doubled impact and flat premium are
            stress choices [A]. Averaged over both timings, 1h of lag costs
            2.49&nbsp;pp/yr and the surcharge 7.33&nbsp;pp/yr. Both reorder the
            portfolio and can change which trades execute. Neither corrects the
            revised 6-case mean {cite("cost")}.
          </Paragraph>
          <h3 className="mt-4 font-sc text-[0.8125rem] leading-relaxed text-ink-deep">
            Loss and event frequency
          </h3>
          <Paragraph>
            Exclude <Identifier>BTC</Identifier> and{" "}
            <Identifier>ETH</Identifier>. Require ≥10 venue-instrument series
            with a finite low and a finite positive previous close. If ≥10% fall
            ≥30% from previous close to low, mask the hour ±24h [A]. This masks
            49 changes centered at 22:00 on 2025-10-10, leaving 16,397 unmasked
            changes {cite("r0")}.
          </Paragraph>
          <Paragraph>
            Let <MathFormula tex={String.raw`\mathcal H`} /> denote the unmasked
            hours, <MathFormula tex={String.raw`\mathcal O`} /> the October
            window and <MathFormula tex={String.raw`e_t=E_t/K`} after="." />{" "}
            With <MathFormula tex={String.raw`A_h`} />
            &nbsp;h/yr, for each portfolio and timing,
          </Paragraph>
          <Equation
            tex={String.raw`r=\frac{A_h}{|\mathcal H|}\sum_{t\in\mathcal H}\Delta e_t,
\qquad L=-\sum_{t\in\mathcal O}\Delta e_t.`}
          />
          <Paragraph>
            Fix <MathFormula tex={String.raw`A_h=24\times365=8760`} after="." />{" "}
            Loss is positive. Telescoping gives{" "}
            <MathFormula
              tex={String.raw`e_{\rm end}-e_{\rm start}=|\mathcal H|r/8760-L`}
              after="."
            />{" "}
            The annual scenario scales calm hours to 1yr and charges{" "}
            <MathFormula tex={String.raw`\lambda L`} after="." /> Even at zero
            frequency, calm returns retain pauses and impaired sizing after the
            event.
          </Paragraph>
          <Paragraph>
            Across 14 portfolios, take separate medians of{" "}
            <MathFormula tex={String.raw`(r,L)`} /> in % of{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>
            /yr and % of{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>{" "}
            [P, IS]. Original inputs give (13.10, 0.90) never late and (12.09,
            12.32) always late. Replacing volume, trade closes and mark extremes
            with Extended data where available gives (14.75, 3.40) never late
            and (12.90, 15.19) always late {cite("r0", "cost")}.
          </Paragraph>
          <Paragraph>
            At $30k the 6-case mean falls from 13.60 to 10.69%/yr when both
            venues supply data where available. Holdings may change. The payout
            projection (§11) uses the joint data substitution and measures
            losses against each portfolio’s initial capital, correcting the
            original pre-event denominator {cite("capacity")}.
          </Paragraph>
          <Figure
            label="The never-late loss lies below the always-late loss in every original pair except portfolio 12."
            caption={
              <span className="lining-nums tabular-nums">
                {" "}
                Figure 4.{" "}
                <Term name="policy">
                  <MathFormula tex={String.raw`R_0`} />
                </Term>{" "}
                hourly simulations, 2025-10-09…2025-10-11 [P, IS]. Each column
                compares both timings at common prices. Loss uses the mask above{" "}
                {cite("r0")}.
              </span>
            }
          >
            <OctoberFigure />
          </Figure>
          <Paragraph>
            Early collateral can keep a loser open. Portfolio 12 reverses again
            under Extended data, where all 14 never-late losses are smaller.
            Neither comparison holds positions fixed {cite("r0", "cost")}.
          </Paragraph>
          <Paragraph>
            For portfolio <MathFormula tex={String.raw`i`} />, timing{" "}
            <MathFormula tex={String.raw`\tau`} /> and assumed event frequency{" "}
            <MathFormula tex={String.raw`\lambda`} /> the scenario is{" "}
            <MathFormula
              tex={String.raw`\operatorname{med}_i(r_{i,\tau}-\lambda L_{i,\tau})`}
              after="."
            />{" "}
            For nonnegative losses this median of lines is continuous,
            nonincreasing and piecewise affine, with slope equal to minus the
            mean loss of the 2 central portfolios between crossings.
          </Paragraph>
          <Figure
            label="The timing gap widens at each higher event frequency on both inputs."
            caption={
              <span className="lining-nums tabular-nums">
                Figure 5. Simulated medians across 14 pair portfolios,
                2025-02-05…2026-12-22 [P, IS]. Each segment joins always-late
                (left) and never-late (right) credit at the assumed event
                frequency [A]. No A1 benefit enters{" "}
                {cite("overview", "r0", "cost")}.
              </span>
            }
          >
            <FrequencyFigure />
          </Figure>
          <Paragraph>
            The 685d event count gives{" "}
            <MathFormula tex={String.raw`365/685\approx0.53`} />
            /yr. At 0.53, combining the unrounded marginal medians for
            always-late credit on original inputs gives 5.56%/yr vs. the
            portfolio median in Figure 5. A longer historical event count uses a
            different universe and fall threshold. Its exposure dates cannot
            justify a FUND 2 confidence interval. Several series can represent
            one asset. Breadth, median fall and basket drawdown identify
            different events {cite("overview", "r0")}.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[7]}>
          <Paragraph>
            Hourly loss <MathFormula tex={String.raw`L`} /> uses October
            holdings. The minute statistic{" "}
            <span
              className="scroll-mt-24 target:bg-ink-wash target:outline-2"
              id="term-tail"
            >
              <MathFormula tex={String.raw`\bar L_{.10}(\Delta)`} />
            </span>{" "}
            applies October prices to holdings from other hours. The transfer
            rule labels the source portfolio; the delay labels the response
            after liquidation {cite("replay")}.
          </Paragraph>
          <Paragraph>
            For each timing, 14 portfolios are sampled at 20 unmasked hours. A
            state is retained only if adjacent snapshots agree on treasury and
            every venue balance to{" "}
            <MathFormula tex={String.raw`10^{-6}K`} after="." /> Without a leg
            cap this leaves 259 never-late and 257 always-late states of 280
            each, selecting against cash movements. If all exclusions were
            worse, the 28th worst of 280 would rank 7th of 259 or 5th of 257.
            Each account is replayed for 400min. Marks trigger maintenance
            breaches. A1 sells surviving longs at minute trade lows and covers
            shorts at highs, charging exit costs and assuming full execution [A]{" "}
            {cite("replay")}. Terminal equity includes transfers in flight.
            Halts, partial fills and gap-dependent delays can leave greater
            losses. Arcus explicitly allows unfilled liquidation orders to leave
            residual positions {cite("arc2")}.
          </Paragraph>
          <Paragraph>
            Let <MathFormula tex={String.raw`X_{i,s}(\Delta)`} /> be the signed
            change in equity divided by{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>{" "}
            on state <MathFormula tex={String.raw`i`} after="," /> venue-gap
            draw <MathFormula tex={String.raw`s`} /> and total close delay in
            minutes <MathFormula tex={String.raw`\Delta`} /> after liquidation.
            For tail probability <MathFormula tex={String.raw`p`} /> and{" "}
            <MathFormula tex={String.raw`J_g`} /> gap draws, define
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
L_{p,s}(\Delta)&=-Q_{p,i}\{X_{i,s}(\Delta)\},\\
\bar L_p(\Delta)&=J_g^{-1}\sum_{s=1}^{J_g} L_{p,s}(\Delta).
\end{aligned}`}
          />
          <Paragraph>
            The registered design fixes{" "}
            <MathFormula tex={String.raw`p=0.10`} after="," />{" "}
            <MathFormula tex={String.raw`J_g=40`} after="," /> the injection
            schedule, 400min window and delays. The 10 in{" "}
            <Term name="tail">
              <MathFormula tex={String.raw`\bar L_{.10}(\Delta)`} />
            </Term>{" "}
            denotes the percentile.
          </Paragraph>
          <Paragraph>
            Pooling state-draw pairs changes the tail. Shared paths impose
            common intrahour moves plus venue gaps. Anchoring constrains the
            same Binance or basket trajectory to available venue hours. Timing
            arms can retain different states. Neither the mean of quantiles nor
            the passing fraction estimates repair success {cite("replay")}.
          </Paragraph>
          <Paragraph>
            <strong>Coverage.</strong> With inverse-capital weights{" "}
            <MathFormula tex={String.raw`S/K^2`} after="," /> anchors cover
            50.1% of leg weight and both legs of 21.2% of pair weight. The
            factor two cancels in the joint ratio. Dollar coverage requires{" "}
            <Term name="ticket">
              <MathFormula tex={String.raw`S`} after="," />
            </Term>{" "}
            portfolio weights <MathFormula tex={String.raw`S/K`} /> once.
            Neither reported share gives dollar coverage. Loss quantiles weight
            states equally {cite("replay")}.
          </Paragraph>
          <Figure
            label="Tail losses at 3min and 15min span 2.48–4.39% and 7.44–9.72% of K."
            caption={
              <span className="lining-nums tabular-nums">
                {" "}
                Figure 6. 2025-10-10 replay,{" "}
                <Term name="policy">
                  <MathFormula tex={String.raw`R_0`} />
                </Term>{" "}
                with A1 and no leg cap [P, IS]. Dashes mark budgets of 3% at
                3min and 6% at 15min [D]. Points average draws for 1 event,
                whiskers span <MathFormula tex={String.raw`Q_{.05}`} />–
                <MathFormula tex={String.raw`Q_{.95}`} /> {cite("replay")}.
              </span>
            }
          >
            <DelayFigure />
          </Figure>
          <Paragraph>
            In the same credit order (
            <a href="#the-experiment" className="underline underline-offset-4">
              §7
            </a>
            ), mean tail losses at (3min, 15min) as % of{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>{" "}
            are (4.39, 9.72) and (3.51, 9.46) on shared paths, (2.99, 7.44) and
            (2.48, 8.13) on anchored paths. Of the draws per case, 0, 2, 19 and
            39 meet the 3min budget respectively. None meets the 15min budget
            [P, IS] {cite("replay")}.
          </Paragraph>
          <Paragraph>
            Reconstruction alone moves both 3min means across budget. The paper
            timing test and fixed-delay replay use different clocks and
            populations. Estimating joint budget compliance requires time and
            loss on the same events from a common origin.
          </Paragraph>
          <Paragraph>
            A1 receives no annual credit. A{" "}
            <MathFormula tex={String.raw`0.10K`} /> leg cap costs
            1.06&nbsp;pp/yr calm under either timing over 5,925 pre-event hours.
            All 14 portfolios lose carry. A second close route [A] is compared
            only after losing a leg, on identical prices by time to flat,
            residual quantity and cost. Assuming full execution precludes that
            choice.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[8]}>
          <Paragraph>
            Each run is normalized by equity on 2025-02-05. For{" "}
            <MathFormula tex={String.raw`A_d`} />
            &nbsp;d/yr and daily equity{" "}
            <MathFormula tex={String.raw`E_0,\ldots,E_n`} /> {cite("sortino")},
            the reported measures are
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
R_{\rm ann}&=\left(\frac{E_n}{E_0}-1\right)\frac{A_d}{n},\\
D_{\max}&=\max_i\left(1-\frac{E_i}{\max_{j\le i}E_j}\right).
\end{aligned}`}
          />
          <Paragraph>
            Fix <MathFormula tex={String.raw`A_d=365`} /> even in leap years.
          </Paragraph>
          <Paragraph>
            Across 100{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            runs (
            <MathFormula tex={String.raw`27{,}020`} />–
            <MathFormula tex={String.raw`32{,}964`} />
            &nbsp;USD) over 685d through 2026-12-22, the minimum,{" "}
            <MathFormula tex={String.raw`Q_{.05}`} />, median,{" "}
            <MathFormula tex={String.raw`Q_{.95}`} /> and maximum are (−1.23,
            1.63, 8.33, 12.92, 13.21)% for simple APR and (0.80, 0.86, 7.29,
            18.09, 22.32)% for maximum daily drawdown from each path’s peak [P,
            IS] {cite("selection")}.
          </Paragraph>
          <Figure
            label="Equity and drawdown snapshots across 100 runs before and after the October crash."
            caption={
              <span className="lining-nums tabular-nums">
                {" "}
                Figure 7. Original inputs, random transfer delays{" "}
                {cite("selection")}. Snapshots at quarter starts, at the
                endpoints and on either side of the 49h event (vertical band).
                Lines connect medians, shading spans{" "}
                <MathFormula tex={String.raw`Q_{.05}`} />–
                <MathFormula tex={String.raw`Q_{.95}`} /> and dashes show simple
                bills. The pre-October band is too thin to distinguish at this
                scale. Drawdown uses daily peaks.
              </span>
            }
          >
            <FanFigure />
          </Figure>
          <Paragraph>
            For run <MathFormula tex={String.raw`i`} /> and annual hurdle{" "}
            <MathFormula tex={String.raw`h`} after="," /> let{" "}
            <MathFormula
              tex={String.raw`y_t=E_{i,t}/E_{i,t-1}-1-h/A_d`}
              after="."
            />{" "}
            For positive downside deviation the annualized Sortino ratio on
            daily excess returns is {cite("overview", "selection", "sortino")}.
          </Paragraph>
          <Equation
            tex={String.raw`\mathcal S_i=\frac{\sqrt{A_d}\,\bar y}
{\sqrt{n^{-1}\sum_t \min(y_t,0)^2}}.`}
          />
          <Paragraph>
            At 4.45%/yr [A] the daily hurdle is constant and the divisor
            includes days above it. Median Sortino is 0.64 (
            <MathFormula tex={String.raw`Q_{.05}`} /> and{" "}
            <MathFormula tex={String.raw`Q_{.95}`} /> −0.14 and 5.92) [P, IS].
            Simple bills accrue on initial principal, so their return on current
            wealth declines.
          </Paragraph>
          <Paragraph>
            Median gain is 15.63% vs. 8.35% on simple bills [A]. Of 100 runs, 82
            beat bills, 34 draw down over 10% and 83 suffer a venue wipe (289
            liquidated positions) [P]. All share one price path and October
            crash. Excess return remains unresolved.
          </Paragraph>
          <Paragraph>
            Let <MathFormula tex={String.raw`x_t`} /> be the equal-weight mean
            across runs of the daily simple returns{" "}
            <MathFormula tex={String.raw`E_{i,t}/E_{i,t-1}-1`} after="." />{" "}
            Write <MathFormula tex={String.raw`\bar x`} /> for its time mean and{" "}
            <MathFormula tex={String.raw`\gamma_k`} /> for the lag-
            <MathFormula tex={String.raw`k`} /> autocovariance of the centered
            series with divisor <MathFormula tex={String.raw`n`} after="." />{" "}
            For bandwidth <MathFormula tex={String.raw`L_H`} /> and Bartlett
            weights {cite("nw3", "hac2")}, additive annualization gives
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
e_{\rm ann} &=A_d\bar x-h,\\
V&=\gamma_0+2\sum_{k=1}^{L_H}\left(1-\frac{k}{L_H+1}\right)\gamma_k,\\
\operatorname{se}(e_{\rm ann})&=A_d\sqrt{V/n}.
\end{aligned}`}
          />
          <Paragraph>
            On original daily paths, Newey–West with{" "}
            <MathFormula tex={String.raw`L_H=30`} /> lags (no fitted bandwidth)
            over <MathFormula tex={String.raw`n=685`} />
            &nbsp;days gives 3.61&nbsp;pp/yr with standard error 4.22&nbsp;pp/yr
            and <MathFormula tex={String.raw`t=0.86`} /> [P, IS]. The error
            accounts for heteroskedasticity and autocorrelation after averaging
            daily returns across runs. It excludes selection and variation
            across crashes.
          </Paragraph>
          <Paragraph>
            The first 14 runs gain a median 17.49% (observed range 1.14–24.23%).
            Over the same dates the adjusted <Identifier>SPY</Identifier> series
            gains 24.34% and the <Identifier>BTC</Identifier> close loses 53.92%
            [M]. The last <Identifier>SPY</Identifier> observation on 2026-12-21
            carries through the endpoint {cite("r0", "selection")}.
          </Paragraph>
          <Paragraph>
            <strong>Selection.</strong> For each of{" "}
            <MathFormula tex={String.raw`J`} /> configurations, average the
            daily changes in equity divided by{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>{" "}
            across 6 brackets. Partition the days into{" "}
            <MathFormula tex={String.raw`2J_b`} /> contiguous blocks. On each
            subset <MathFormula tex={String.raw`I`} /> of{" "}
            <MathFormula tex={String.raw`J_b`} /> blocks select the highest
            Sharpe ratio {cite("sharpe")}{" "}
            <MathFormula tex={String.raw`j_I^\star`} after="." /> The benchmark
            is zero. The denominator is the population standard deviation plus{" "}
            <MathFormula tex={String.raw`10^{-12}`} /> {cite("selection")}. Rank
            the winner on the complement, worst first. Rank equals 1 plus the
            count strictly below, so ties share rank. For odd{" "}
            <MathFormula tex={String.raw`J`} /> count ranks at or below{" "}
            <MathFormula tex={String.raw`r_{\rm mid}=(J+1)/2`} after="." />
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
I_{\rm bad}&=\{I\colon \operatorname{rank}_{I^c}(j_I^\star)\leq r_{\rm mid}\},\\
p_{\rm overfit}&=|I_{\rm bad}|/\binom{2J_b}{J_b}.
\end{aligned}`}
          />
          <Paragraph>
            In 519/924 splits of 12 blocks, the winner ranks ≤21 among 41
            candidates (worst first). Estimated backtest overfitting probability{" "}
            {cite("pbo")} is 0.562 [P, IS] for these candidates and partition.
            Splits overlap and can select on later blocks {cite("selection")}.
          </Paragraph>
          <Paragraph>
            After 2 blocks of 91d an expanding window {cite("walk3")} selects
            the highest prior mean daily gain. Over 6 subsequent blocks
            including the partial last, it earns 19.96% of{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>{" "}
            vs. 20.98% for{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            [P, out of sample for the selector]. Switching existing path columns
            omits inventory reconstruction and transition costs. In both
            selection tests the first configuration in input order wins a tie.
            Neither test adds independent crashes {cite("selection")}.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[9]}>
          <Paragraph>
            <strong>What the models learn.</strong> The models predict mean
            signed spread (bp/h) over a fixed horizon on 11 venues with funding
            history, 2 more than the scanner uses. The comparison across groups
            of pairs (cohorts) starts 2025-10-01, but fitting admits earlier
            observations after a warm-up on the 2025-01-01 grid. For a label of{" "}
            <MathFormula tex={String.raw`H_y`} /> days from day{" "}
            <MathFormula tex={String.raw`d`} after="," /> average days{" "}
            <MathFormula tex={String.raw`d`} /> through{" "}
            <MathFormula tex={String.raw`d+H_y-1`} after="," /> counting missing
            days as zero. For split day{" "}
            <MathFormula tex={String.raw`d_{\rm split}`} /> (2026-09-22), the
            first ridge fit takes{" "}
            <MathFormula tex={String.raw`d<d_{\rm split}-H_y`} /> and the second{" "}
            <MathFormula tex={String.raw`d\le d_{\rm split}-H_y`} after="." />{" "}
            For validation starting on day{" "}
            <MathFormula tex={String.raw`d_{\rm val}`} after="," /> each fit
            trains at <MathFormula tex={String.raw`d<d_{\rm val}-H_y`} />{" "}
            {cite("forecasts")}.
          </Paragraph>
          <Paragraph>
            For <MathFormula tex={String.raw`n`} /> rows of design matrix{" "}
            <MathFormula tex={String.raw`X`} after="," /> response{" "}
            <MathFormula tex={String.raw`y`} /> and penalty{" "}
            <MathFormula tex={String.raw`\alpha_r^\star`} after="," /> the ridge
            coefficients {cite("ridge")} solve
          </Paragraph>
          <Equation
            tex={String.raw`(X^\top X+n\alpha_r^\star I)\hat w_r=X^\top y.`}
          />
          <Paragraph>
            For fixed clipping bounds, clip training targets to{" "}
            <MathFormula tex={String.raw`[-c_y,c_y]`} />
            &nbsp;bp/h. The first fit uses 6 exponential means clipped to the
            same interval without intercept, choosing penalty by validation mean
            squared error. The second orients the target by the trailing mean’s
            sign, clips features to <MathFormula
              tex={String.raw`[-c_X,c_X]`}
            />{" "}
            and substitutes{" "}
            <MathFormula tex={String.raw`Z_j=(X_j-\bar X_j)/(s_j+10^{-9})`} />{" "}
            and <MathFormula tex={String.raw`y-\bar y`} /> using training means
            and population deviations. Prediction{" "}
            <MathFormula tex={String.raw`\bar y+Z\hat w_r`} /> leaves the
            intercept unpenalized. The second fit excludes zero trailing means
            and maximizes mean clipped oriented validation spread over
            predictions ≥ their{" "}
            <MathFormula tex={String.raw`Q_{.90}`} after="." /> A Student
            innovation filter estimates persistence around a slow mean,
            selecting process-noise share by training error. None weights the
            agreement rule.
          </Paragraph>
          <Paragraph>
            For residual <MathFormula tex={String.raw`r=y_{\rm clip}-\hat y`} />{" "}
            (clipped oriented target minus prediction) and probability{" "}
            <MathFormula tex={String.raw`p`} after="," /> minimize mean pinball
            loss {cite("cqr")}{" "}
            <MathFormula tex={String.raw`r(p-\mathbb{1}[r<0])`} /> on sampled
            rows with features and sign-oriented training targets clipped to{" "}
            <MathFormula tex={String.raw`[-c_y,c_y]`} />, at{" "}
            <MathFormula tex={String.raw`Q_{.10}`} />,{" "}
            <MathFormula tex={String.raw`Q_{.50}`} /> and{" "}
            <MathFormula tex={String.raw`Q_{.90}`} />. A zero trailing mean
            takes positive orientation here. For predicted lower and upper
            quantiles <MathFormula tex={String.raw`l,u`} /> and unclipped
            oriented outcome <MathFormula tex={String.raw`y`} after="," /> pool{" "}
            <MathFormula tex={String.raw`N_{\rm cal}`} /> eligible pair scores{" "}
            <MathFormula tex={String.raw`\max(l-y,y-u)`} /> at origins 1 label
            horizon apart near training end. For 80% nominal coverage expand to{" "}
            <MathFormula tex={String.raw`[l-\hat q,u+\hat q]`} /> with the
            type-7 empirical quantile <MathFormula tex={String.raw`\hat q`} />{" "}
            at <MathFormula tex={String.raw`0.8(1+1/N_{\rm cal})`} />. Unlike
            split conformal calibration {cite("cqr")}, these samples overlap the
            fit, leaving the target no independent calibration sample.
          </Paragraph>
          <Paragraph>
            Ridge beat a trailing mean on forecast error, the filter chased
            spikes, and tighter gates left slots vacant, but none beat sign
            agreement on net performance. Choosing agreement and exits after
            seeing the comparison window makes selection in sample{" "}
            {cite("forecasts")}.
          </Paragraph>
          <Paragraph>
            <strong>Forecast vs. portfolio.</strong> The funding study compares
            a fitted filter with a short trailing trend per dollar of leg
            notional. The frozen engine comparator ranks by agreement net carry.
            The alternative changes only rank, retaining{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            agreement, basis gate, costs and exits. For the set{" "}
            <MathFormula tex={String.raw`\mathcal W`} /> of fixed half-lives let{" "}
            <MathFormula tex={String.raw`M_{\tau}`} /> average{" "}
            <MathFormula tex={String.raw`d_i`} /> through the decision hour with
            normalized weights {cite("ew")} proportional to{" "}
            <MathFormula tex={String.raw`2^{-(t-i)/\tau}`} /> over ≥24
            observations.
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
\hat F_t&=\sum_{\tau\in\mathcal W} \hat w_{\tau} M_{\tau},\\
g'_t&=H^\star \hat F_t-C_{\rm rt}.
\end{aligned}`}
          />
          <Paragraph>
            The mean over a shorter label horizon is regressed on means at 5
            half-lives without intercept. Monthly least squares pools eligible
            midnight pairs on 9 venues since 2025-01 with labels ending strictly
            before refit. The 2026-12-01 fit uses 386,545 rows. The weights{" "}
            <MathFormula tex={String.raw`\hat w_{\tau}`} /> are rounded, frozen
            across the comparison [P, IS] and do not sum to one. Normalization
            would reprice execution relative to carry. Missing forecasts revert
            to{" "}
            <Term name="carry">
              <MathFormula tex={String.raw`g_t`} after="." />
            </Term>{" "}
            Pricing the shorter forecast over the original horizon{" "}
            <Term name="horizon">
              <MathFormula tex={String.raw`H^\star`} />
            </Term>{" "}
            assumes persistence beyond the fit {cite("forecasts")}.
          </Paragraph>
          <Paragraph>The preregistration sets 3 tests [D].</Paragraph>
          <Paragraph>
            Across 6 brackets the mean change in calm APR is +0.44&nbsp;pp/yr
            (observed range −0.93 to +1.08), below the required +0.50. Half-year
            changes, including partial endpoints, are +0.36, +0.03, −0.21 and
            +1.62&nbsp;pp/yr. All 4 must be positive. Across 14 portfolios the
            median paired October loss increase is 0.03&nbsp;pp of{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>{" "}
            never late and 1.59&nbsp;pp always late, tolerance 0.05 each. The
            filter fails all 3 tests. A difference of medians can improve while
            the median paired change worsens {cite("forecasts")}.
          </Paragraph>
          <Paragraph>
            <strong>Price exposure.</strong> Holding through a large predicted
            fixing faces adverse perp premium moves in minute data, and
            selecting realized payments looks ahead. Across assets, buying low
            funding and shorting high funding leaves price risk that can exceed
            carry, and new-listing shorts retain direction risk. OI changes
            added little persistence information; spike entries failed initial
            screening {cite("forecasts", "alternatives")}.
          </Paragraph>
          <Paragraph>
            The early basis decomposition mislabeled funding. The venue Extended
            quoted indicative request-for-quote order books on 287 of 336 active
            markets surveyed. Truncation at exclusion froze one held price while
            its partner moved, creating apparent basis PnL. Blocking entries but
            marking both legs removed the gain {cite("cost")}.
          </Paragraph>
          <Paragraph>
            <strong>Alternative hedges.</strong> For short return{" "}
            <MathFormula tex={String.raw`-r_a`} /> and hedge return{" "}
            <MathFormula tex={String.raw`r_b`} /> with positive variance,
            minimizing the variance of{" "}
            <MathFormula tex={String.raw`\beta r_b-r_a`} /> gives{" "}
            <MathFormula
              tex={String.raw`\beta=\operatorname{Cov}(r_a,r_b)/\operatorname{Var}(r_b)`}
            />{" "}
            and minimum residual variance {cite("pwl")}{" "}
            <MathFormula
              tex={String.raw`\sigma_a^2(1-\rho_{ab}^2)`}
              after="."
            />{" "}
            Funding is charged on hedge notional. <Identifier>BTC</Identifier>,{" "}
            <Identifier>ETH</Identifier> and basket hedges failed the
            exploratory rich-funding short screen. Aliases added possible pairs,
            but margin remained the binding constraint. In the second half the
            stock basket lost to the marginal{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            pair per margin dollar. A few trades drove negative-funding crypto
            gains. This subportfolio (sleeve) breached the event criterion and
            remains a forward comparison {cite("forecasts", "alternatives")}.
          </Paragraph>
          <Paragraph>
            Futures–spot carry ties up spot capital {cite("crypto")}. One dollar
            of unlevered spot hedged by a short perp at leverage{" "}
            <MathFormula tex={String.raw`a`} /> ties up{" "}
            <MathFormula tex={String.raw`1+1/a`} /> dollars. For net carry{" "}
            <MathFormula tex={String.raw`f`} /> per spot dollar and{" "}
            <MathFormula tex={String.raw`g`} /> per perp leg dollar over the
            same horizon, the equally levered perp pair wins exactly when
          </Paragraph>
          <Equation
            tex={String.raw`\frac{ag}{2}>\frac{af}{a+1}
\quad\Longleftrightarrow\quad g>\frac{2f}{a+1}.`}
          />
          <Paragraph>
            Positive spot carry can lose a slot. On idle capital the comparison
            subtracts bills on every dollar used, and a short spot leg also
            needs a borrow series. Mixing centralized and decentralized venues
            failed to improve the base at calibrated cost. The mandate excludes
            a centralized sleeve {cite("overview")}.
          </Paragraph>
          <Paragraph>
            <strong>Competing uses of cash [A].</strong> Gold spot hedges must
            withstand a perp-only shock, synthetic collateral a joint shock,
            reserve accounts a transfer delay and deep bids a directional loss.
            A rotation saves crossing costs only on common executable size. The
            Boros test compares implied funding with two benchmarks, realized
            floating settlements {cite("settlement")} and ridge forecasts,
            before charging fees and displaced margin. These sleeves share one
            treasury {cite("alternatives")}. Boros also quotes a single swap on
            the difference between two venues’ funding rates{" "}
            {cite("spread-markets")}.
          </Paragraph>
          <Paragraph>
            <strong>Earlier pair sizing.</strong> The stress reserve
            preallocates cash subject to{" "}
            <MathFormula tex={String.raw`I_v+s\max(S_v^+,S_v^-)\le u B_v`} />{" "}
            per venue including the trade.{" "}
            <MathFormula tex={String.raw`S_v^\pm`} /> sum long and short
            notionals separately. The search uses ≤40 bisections below half the
            product of maximum pair share, leverage and total venue cash. The
            baseline sets <MathFormula tex={String.raw`s`} /> and{" "}
            <MathFormula tex={String.raw`u`} /> by hand. Donors release only
            surplus over reserves. HAR funds accounts at entry {cite("r0")}.
          </Paragraph>
          <Paragraph>
            <strong>Search variants.</strong> A venue limit{" "}
            <MathFormula tex={String.raw`c_v`} /> cuts size to{" "}
            <MathFormula tex={String.raw`a[c_vE-I_v]^+`} /> on each leg.
            Reference leverage can replace actual leverage in the slot budget
            alone. Alternatives take the larger venue HAR, 7d realized
            volatility or exponentially weighted squared returns. The scaling
            arm replaces the run halt with a multiplier{" "}
            <MathFormula
              tex={String.raw`\operatorname{clip}_{[s_l,1]}(1-D_t/d_s)`}
            />{" "}
            for trailing peak drawdown <MathFormula tex={String.raw`D_t`} /> on
            initial capital. Posting both legs prices 4 independent fill
            combinations with probabilities{" "}
            <MathFormula
              tex={String.raw`p_Ap_B,p_A(1-p_B),(1-p_A)p_B,(1-p_A)(1-p_B)`}
            />{" "}
            and takes each miss {cite("forecasts")}.
          </Paragraph>
          <Paragraph>
            The spike arm requires an annualized short-window mean at its
            threshold or above, positive carry over a longer window and
            sufficient gross after the cost gate. It prices part of a fixed hold
            at the short-window mean. Regime yield averages annualized weakest
            means of the best distinct eligible tickers, filling empty slots
            with zero. Breadth averages the eligible count over a trailing
            window. Level annualizes the median long-window mean across admitted
            series {cite("forecasts")}.
          </Paragraph>
          <Paragraph>
            <strong>Exposure before a fall.</strong> Scaling gross by funding
            breadth or level failed the training rule. Hidden Markov classifiers{" "}
            {cite("hmm2")} identified prolonged volatility. Rolling quantiles
            more often flagged the crash bar itself. Crowding screens cost more
            calm carry than estimated savings. Attribution need not precede the
            first breach {cite("alternatives")}.
          </Paragraph>
          <Paragraph>
            The crash screen selects hours with a median altcoin fall of ≥8%
            across ≥20 symbols and merges consecutive hits {"<4h"} apart. The
            minute trigger uses the median 15min mark return of a 20-asset
            basket. In 17/25 Binance events the basket falls ≥15% from its
            trailing hourly high. At −8%, median lead (first drawdown minus
            first trigger) is 2min. Leads ≥3min occur in 7/17 cases (41% vs. 80%
            hypothesized) [M]. Basket drawdown is a proxy. Venue liquidation can
            precede it {cite("alternatives")}.
          </Paragraph>
          <Paragraph>
            <strong>Orders during a fall.</strong> Unit leverage on altcoin
            longs costs carry even on surviving accounts. Local buffers tie up
            capital. Replacing <MathFormula tex={String.raw`k_0`} /> by a
            smaller multiplier in HAR raises unconstrained leverage. In a
            separate higher-leverage October replay, logs permit account
            reconstruction for 17 of 28 runs. In those runs, under both timing
            rules, A1 and resting partner orders each lose {">4%"} of initial
            capital at <MathFormula tex={String.raw`Q_{.90}`} />, breaching
            budget. Higher gross stays outside{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            {cite("alternatives", "replay")}.
          </Paragraph>
          <Paragraph>
            The resting-order rule solves for the common price factor exhausting
            A’s room and posts a <Identifier>reduce-only</Identifier> limit on B
            in advance at its implied price. A local wick can fill B while A
            survives, leaving a long that gains on rebound and loses on
            continuation. Such false fills explain much of the mean gain. Even
            idealized closure at liquidation price missed its registered
            threshold. Deep take-profit rungs failed in October. Fills in
            surviving accounts are charged under every rule{" "}
            {cite("alternatives")}.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[10]}>
          <Paragraph>
            With Extended and Pacifica data where available, average the 6
            uncapped calm rates at each of 16 capital levels {cite("capacity")}.
            At $30k the observed range is 9.59–11.48%/yr [P, IS]. At $20k the
            always-late third start earns 8.00% against 13.17–13.39% for the
            other five. Annual calm profit is{" "}
            <MathFormula tex={String.raw`p(K)`} /> and marginal profit is{" "}
            <MathFormula tex={String.raw`p'(K)`} /> where the derivative exists.
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
p(K)&=K r(K),\\
p'(K)&=r(K)+K r'(K).
\end{aligned}`}
          />
          <Paragraph>
            For differentiable decreasing{" "}
            <MathFormula tex={String.raw`r`} after="," /> the second term
            accounts for the loss of rate on capital already deployed. On the
            discrete grid let <MathFormula tex={String.raw`\hat p_i`} /> denote
            fitted annual profit and{" "}
            <MathFormula
              tex={String.raw`s_i(p)=(p_{i+1}-p_i)/(K_{i+1}-K_i)`}
              after="."
            />{" "}
            The concave fit {cite("pwl")} solves
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
\hat p&=\arg\min_p\sum_i\left(\frac{p_i-K_i r_i}{K_i}\right)^2\\
&\text{s.t.}\quad s_i(p)\ge s_{i+1}(p).
\end{aligned}`}
          />
          <Paragraph>
            Dividing dollar residuals by capital gives a rate error the same
            weight at every capital level. Concavity [A] can transmit
            extrapolation above USD&nbsp;1&nbsp;million to smaller sizes. Order
            books were calibrated only to $25k per leg {cite("capacity")}.
          </Paragraph>
          <Paragraph>
            At annual hurdle <MathFormula tex={String.raw`h`} /> the increments
            of <MathFormula tex={String.raw`\hat p_i-hK_i`} /> have the sign of{" "}
            <MathFormula tex={String.raw`s_i(\hat p)-h`} after="." /> An
            increment qualifies at{" "}
            <MathFormula tex={String.raw`s_i(\hat p)\ge h`} />. Concavity makes
            fitted slopes nonincreasing in capital. Raw slopes can rise back
            above the 8.45%/yr hurdle (bills + 4&nbsp;pp [A]). The last
            qualifying endpoint maximizes fitted profit net of hurdle, allowing
            ties. If none qualifies take the first grid point.
          </Paragraph>
          <Paragraph>
            Equivalently set <MathFormula tex={String.raw`x=K/K_1`} /> and fit
            normalized profit{" "}
            <MathFormula tex={String.raw`P_f(x)=p(K_1x)/K_1`} /> by an affine
            term plus{" "}
            <MathFormula tex={String.raw`\sum_j\hat\delta_j\min(x,x_j)`} /> at
            interior knots <MathFormula tex={String.raw`x_j=K_j/K_1`} />. Each{" "}
            <MathFormula tex={String.raw`\hat\delta_j\ge0`} /> is a slope drop.
            The fitted rate is <MathFormula tex={String.raw`\hat P_f(x)/x`} />.
          </Paragraph>
          <Figure
            label="Mean and marginal calm returns by starting capital."
            caption={
              <span className="lining-nums tabular-nums">
                {" "}
                Figure 8. Extended and Pacifica, 2025-02-05…2026-12-22 [P, IS].
                Points and whiskers show 6-run means and ranges, steps fitted
                marginal profit. Shading marks capital &gt;$1&nbsp;million. Legs
                &gt;$25k exceed order book calibration even at smaller capital{" "}
                {cite("capacity")}.
              </span>
            }
          >
            <CapacityFigure />
          </Figure>
          <Paragraph>
            From $30k to $45k, 6-case mean annual profit rises from 3,207.16 to
            3,557.94&nbsp;USD. The raw increment earns 2.34%/yr, below 4.45%
            bills before events. At $30k the fitted slope is 6.37%/yr on the
            left ($20k–$30k) and 4.80%/yr on the right ($30k–$45k), so the fit
            has no derivative there. Only the first interval ($15k–$20k,
            15.09%/yr) clears the hurdle, putting the grid optimum at $20k. The
            grid excludes zero deployment. Interpolation between geometric
            midpoints is a separate convention {cite("capacity")}.
          </Paragraph>
          <Paragraph>
            <strong>Distribution projection [P].</strong> Equity accrues
            monthly. At quarter end equity above the ceiling goes first to the
            off-venue reserve, then to payouts. The reserve earns bills and
            distributes monthly excess over its target. It never replenishes
            trading equity in this projection. Wealth sums equity, reserve and
            cumulative payouts; the payouts earn zero.
          </Paragraph>
          <Paragraph>
            Interpolate fitted calm profit per equity dollar{" "}
            <MathFormula tex={String.raw`\hat r_f(E)`} /> and gross multiple{" "}
            <MathFormula tex={String.raw`g(E)`} /> relative to $30k in log
            equity, holding endpoint values outside the grid. Rate interpolation
            can change the local dollar slope relative to the plotted secant.
            For <MathFormula tex={String.raw`n_y`} /> equal periods/yr, before
            sweeping,
          </Paragraph>
          <Equation
            tex={String.raw`E'=E\left(1+\frac{\hat r_f(E)-\lambda L g(E)}{n_y}\right).`}
          />
          <Paragraph>
            Set <MathFormula tex={String.raw`n_y=12`} /> and sweep every third
            period. The projection joins fitted calm rates from 6 cases per
            capital level to the median or{" "}
            <MathFormula tex={String.raw`Q_{.90}`} /> loss of 14 uncapped
            always-late portfolios rerun with Extended and Pacifica data [A].
            Scale losses as fractions of{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>{" "}
            by relative gross exposure. Neither wealth path corresponds to a
            simulated portfolio {cite("capacity")}.
          </Paragraph>
          <Paragraph>
            At the $30k start and ceiling,{" "}
            <MathFormula tex={String.raw`\hat r_f=10.38\%`} />
            /yr and <MathFormula tex={String.raw`\lambda=0.53`} />
            /yr. The reserve starts empty and targets ceiling ×{" "}
            <MathFormula tex={String.raw`Q_{.90}`} /> loss, 7,336&nbsp;USD. At
            median loss (6.69% of{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>
            ), initial APR is 6.83% and 5yr wealth is 41,317&nbsp;USD. At{" "}
            <MathFormula tex={String.raw`Q_{.90}`} /> loss (24.45%), APR starts
            at −2.58% and wealth ends at 26,594&nbsp;USD. Horizon and sweep
            schedule are assumptions [A, P] {cite("capacity")}.
          </Paragraph>
          <Paragraph>
            Bills compound monthly at the assumed bill rate (
            <a
              href="#equity-and-selection"
              className="underline underline-offset-4"
            >
              §9
            </a>
            ), giving 37,460&nbsp;USD from{" "}
            <MathFormula
              tex={String.raw`30\,000(1+0.0445/12)^{60}`}
              after="."
            />{" "}
            On unrounded balances the median scenario beats bills by
            3,857&nbsp;USD and the adverse case trails by 10,866&nbsp;USD.
            Neither path estimates a wealth quantile. Gross scaling loses
            carry–loss dependence. Fractional monthly charges omit the forced
            exits and missed sweeps that discrete shocks cause.
          </Paragraph>
          <Paragraph>
            <strong>Reserve policy [A].</strong> Replenishment requires a
            separate transfer. If trading loses fraction{" "}
            <MathFormula tex={String.raw`L`} /> of{" "}
            <Term name="capital">
              <MathFormula tex={String.raw`K`} />
            </Term>{" "}
            while reserve <MathFormula tex={String.raw`R_b`} /> stays intact, a
            combined loss budget <MathFormula tex={String.raw`\epsilon>0`} />{" "}
            requires
          </Paragraph>
          <Equation tex={String.raw`R_b\geq K[L/\epsilon-1]^+.`} />
          <Paragraph>
            Rearrange{" "}
            <MathFormula tex={String.raw`KL\leq\epsilon(K+R_b)`} after="." />{" "}
            The reserve leaves trading loss at{" "}
            <MathFormula tex={String.raw`L`} /> and provides no maintenance
            margin before settlement. It can be empty at first loss. Even with a
            full reserve the larger debit consumes 19.65% of combined capital{" "}
            {cite("capacity")}.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[11]}>
          <Paragraph>
            Terminal and headless driver share policy and journal. Paper and
            public feeds need no signing keys. Adapters verify separate account
            credentials. Logs exclude keys and signatures. Operators see stream
            age, throttles and unresolved positions {cite("execution")}.
          </Paragraph>
          <Paragraph>
            <strong>Admission and custody [A].</strong> The operator releases
            capital in stages on dedicated accounts, each stage with its own
            size, loss limits and criteria for advancing. The first uses minimum
            size to compare fees, rejects, maker fills, adverse selection,
            latency and margin with paper. The review covers permissions, key
            rotation and revocation {cite("custody")}, terms, jurisdiction and
            exit rights. Custody mechanism and numerical ramp remain open{" "}
            {cite("operations")}.
          </Paragraph>
          <Paragraph>
            <strong>Collateral [A].</strong> Cash targets and transfer limits
            apply per venue. The operator tests approved addresses before moving
            size, tracks transfers and credits them only on settlement.
            Unrealized gains stay local. Arcus subaccounts separate collateral
            and positions. Margin mode remains a per-position choice{" "}
            {cite("arcus-accounts")}. Shared-leg account assignment remains
            open. Hourly experiments use their own credit clock{" "}
            {cite("execution", "r0")}.
          </Paragraph>
          <Paragraph>
            <strong>Surveillance [A].</strong> The store retains dated listings,
            units, fee tiers, marks and settlement intervals. The scanner
            distinguishes forecasts from settlements, checks sequences and
            timestamps, alerts on failed reads and rejects new orders above
            venue decoding error limits. The risk register tracks stalled
            chains, stale oracles, OI, withdrawal restrictions and incidents.
            Stale-scan exits outside the paper preset remain open{" "}
            {cite("operations")}.
          </Paragraph>
          <Paragraph>
            <strong>Containment [A].</strong> A persistent halt blocks increases
            across restarts but permits reductions. Timed exclusions hold or
            drain venues, tickers or routes. The system rechecks permissions and
            exposure before each order. A separate guardian reports missing
            heartbeats and unhedged positions. On host failure the operator
            reconciles and flattens directly with each venue, subject to
            supported orders. Cancellation alone leaves inventory{" "}
            {cite("operations")}.
          </Paragraph>
          <Paragraph>
            <strong>Reconciliation [A].</strong> The journal links decisions,
            configuration and expected carry to orders, fills and settlements. A
            restart recovers entry basis and resolves identifiers before adding
            risk. Each day the ledger matches positions, balances, fees, funding
            and fills to venue statements, queues discrepancies and anchors the
            journal chain head externally. Parity analysis starts at the first
            differing input or decision. The daily report separates idle yield,
            trading income, fees and basis changes on total capital, and reports
            basis value at risk, expected shortfall and stressed room.
            Cumulative realized minus expected carry {cite("cus")} can block
            entries pending review. Alert threshold and binding stress limits
            remain policy choices {cite("operations")}.
          </Paragraph>
          <Paragraph>
            <strong>Evaluation [A].</strong> The evaluation freezes data,
            policy, costs and rejected variants, then screens 6 brackets
            followed by paired portfolios. A policy change starts a new forward
            epoch with a fixed endpoint, power and selection correction. Dates
            are resampled jointly across positions {cite("btr")}{" "}
            {cite("selection")}.
          </Paragraph>
          <Paragraph>
            <strong>Stress detection.</strong> For each feature{" "}
            <MathFormula tex={String.raw`x_j`} /> let{" "}
            <MathFormula tex={String.raw`\hat q_j`} /> be its empirical training
            quantile at a common level. Breadth is the maximum over a short
            window of the share of low returns at or below the fall threshold
            relative to the previous close. The remaining features are trailing
            means of median log high to low, absolute median funding deviation
            and median absolute log mark to close. The funding baseline is a
            longer preceding median of nonmissing observations, with a minimum
            count. Replace missing feature inputs by zero in the subsequent
            rolling windows. Hours with insufficient breadth contribute to later
            windows but cannot fit thresholds or vote.
          </Paragraph>
          <Paragraph>
            For a complete row with fitted thresholds, flag if{" "}
            <MathFormula
              tex={String.raw`\sum_{j=1}^4\zeta_j\mathbb{1}[x_j\ge\hat q_j]\ge\zeta_{\rm min}`}
            />{" "}
            for vote weights <MathFormula tex={String.raw`\zeta_j`} /> and pass
            mark <MathFormula tex={String.raw`\zeta_{\rm min}`} after="." />{" "}
            Search selected the quantile level{" "}
            <MathFormula tex={String.raw`\alpha_q^\star`} />. Windows, minimum
            counts, vote weights and the pass mark are set by hand and withheld.
            Only thresholds are empirical. Refits use a trailing window with a
            minimum of complete hourly rows. The flag includes the final hour of
            its fixed hold after a hit and changes no order{" "}
            {cite("alternatives")}.
          </Paragraph>
          <Paragraph>
            Paper cannot establish private queue priority, outage execution or
            collateral recovery.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[12]}>
          <Paragraph>
            Take an asset-neutral matrix{" "}
            <MathFormula tex={String.raw`N_{va}`} /> of short minus long dollar
            notionals at common reference prices. Write{" "}
            <MathFormula tex={String.raw`n_v=\sum_a N_{va}`} /> and decompose
            aligned fractional funding into an asset effect, a venue effect and
            a residual {cite("alternatives")}.
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
f_{va}&=\alpha_a+\beta_v+\epsilon_{va},\\
\sum_{v,a}N_{va}f_{va}
&=\sum_v n_v\beta_v\\
&\quad+\sum_{v,a}N_{va}\epsilon_{va}.
\end{aligned}`}
          />
          <Paragraph>
            Zero column sums eliminate asset effects. A common fractional fall{" "}
            <MathFormula tex={String.raw`\delta_P>0`} /> changes venue{" "}
            <MathFormula tex={String.raw`v`} /> mark equity by{" "}
            <MathFormula tex={String.raw`\delta_P n_v`} /> before fees or
            liquidation, summing to zero. Zeroing every{" "}
            <MathFormula tex={String.raw`n_v`} /> removes venue carry. Residual
            carry can also change as feasible pairs change. Asynchronous
            settlements and unequal funding prices break common weighting.
            Balanced venues still owe gross maintenance. Normalize venue effects
            within each connected asset–venue component.
          </Paragraph>
          <Paragraph>
            <strong>Next slot [A].</strong> Under identical stressed marks,
            incremental carry is compared with additional collateral, or dollars
            directly for zero or negative increments. Entry and rebalancing are
            charged before overlays are compared with an empty slot. Historical
            shocks used in design cannot validate the design. The scenarios
            include isolated rallies, local gaps and simultaneous credit
            freezes. Bills are charged on all capital including reserves{" "}
            {cite("alternatives")}.
          </Paragraph>
          <Paragraph>
            Persistence of venue differentials and residuals is tested
            separately. The low-rank interaction missed its threshold against
            the randomized panel. Synchronous venue spreads for one asset
            telescope to zero around a cycle. On any discrepancy, timestamps,
            units and instrument equivalence are checked. A mechanical link can
            justify a check without authorizing a hedge {cite("alternatives")}.
          </Paragraph>
          <Paragraph>
            <strong>Power [A].</strong> The proposed edge test uses net trading
            return on total capital against zero. The bill comparison is the
            stricter economic test. For independent normal period returns with
            known positive standard deviation{" "}
            <MathFormula tex={String.raw`\sigma`} after="," /> target period
            mean <MathFormula tex={String.raw`\delta>0`} after="," /> one-sided
            size <MathFormula tex={String.raw`\alpha`} /> and power{" "}
            <MathFormula tex={String.raw`1-\beta>\alpha`} after="," /> the
            required number of periods {cite("power")} is {cite("operations")}
          </Paragraph>
          <Equation
            tex={String.raw`n\ge\left(\frac{(z_{1-\alpha}+z_{1-\beta})\sigma}{\delta}\right)^2.`}
          />
          <Paragraph>
            For standard normal quantile{" "}
            <MathFormula tex={String.raw`z_p`} after="," /> the alternative
            shifts the statistic by{" "}
            <MathFormula tex={String.raw`\sqrt n\,\delta/\sigma`} after="." />{" "}
            Under dependence and a central limit assumption replace{" "}
            <MathFormula tex={String.raw`\sigma`} /> by the square root of
            long-run variance. Allocate{" "}
            <MathFormula tex={String.raw`\alpha/J_t`} /> to each of{" "}
            <MathFormula tex={String.raw`J_t`} /> fixed tests {cite("chi")}.
            Reconciled fills alone imply little power on returns. More transfer
            draws refine uncertainty conditional on October. Independent crashes
            inform variation across events.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[13]}>
          <Paragraph>
            The split changes funding, depth and the exposure left after a wipe
            (
            <a
              href="#capital-and-the-two-sides"
              className="underline underline-offset-4"
            >
              §1
            </a>
            ). The pair estimates do not price that residual. Marginal carry
            depends on the shape constraint (
            <a
              href="#capacity-and-distributions"
              className="underline underline-offset-4"
            >
              §11
            </a>
            ), while the 3min repair result depends on reconstruction (
            <a
              href="#liquidation-at-minute-resolution"
              className="underline underline-offset-4"
            >
              §8
            </a>
            ). Neither fitted ranking nor breadth warning passed (
            <a
              href="#which-changes-survive-the-comparison"
              className="underline underline-offset-4"
            >
              §10
            </a>
            ). The next comparison requires timestamped decisions, executable
            quotes and liquidation-to-flat times, including failed closes.
            Independent stress events are needed to test the loss budget{" "}
            {cite(
              "selection",
              "replay",
              "capacity",
              "forecasts",
              "alternatives"
            )}
            .
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[14]}>
          <Paragraph>
            These diagnostics and alternative rankings do not set the reference
            entry score {cite("execution")}.
          </Paragraph>
          <h3 className="mt-4 font-sc text-[0.8125rem] leading-relaxed text-ink-deep">
            Execution
          </h3>
          <Paragraph>
            <strong>Flow.</strong> For old and new bids{" "}
            <MathFormula tex={String.raw`b,b'`} /> with sizes{" "}
            <MathFormula tex={String.raw`B,B'`} /> set{" "}
            <MathFormula
              tex={String.raw`J_b=B'\mathbb{1}[b'\ge b]-B\mathbb{1}[b'\le b]`}
              after="."
            />{" "}
            Reverse inequalities for asks. Regress interval mid changes on
            summed bid minus ask contributions with intercept {cite("ofi")}.
            Time refill from best-price deterioration to recovery or better,
            censoring at horizon or sample end {cite("execution")}.
          </Paragraph>
          <Paragraph>
            <strong>Depth.</strong> At each cumulative size breakpoint on either
            ladder, net edge equals sale proceeds after fees less purchase cost
            including fees. Capacity is the last point before marginal leg
            prices violate the directional premium bound. No point qualifies if
            the first fails. A walk is depth-bound if either ladder falls short.
            Price the remainder at its last level. With both rates known, let{" "}
            <MathFormula tex={String.raw`C_{\rm rem}`} /> be entry and walked
            exit fees plus basis cost less funding received, in USD. Break-even
            takes zero hours for{" "}
            <MathFormula tex={String.raw`C_{\rm rem}\le0`} after="." />{" "}
            Otherwise it takes{" "}
            <MathFormula tex={String.raw`C_{\rm rem}/\dot F`} /> hours for
            positive net funding income <MathFormula tex={String.raw`\dot F`} />{" "}
            in USD/h and is unreachable for{" "}
            <MathFormula tex={String.raw`\dot F\le0`} after="." /> A missing
            rate leaves the estimate unavailable.
          </Paragraph>
          <Paragraph>
            <strong>Mark volatility.</strong> For log return{" "}
            <MathFormula tex={String.raw`r`} /> over{" "}
            <MathFormula tex={String.raw`n`} /> elapsed minutes let{" "}
            <MathFormula tex={String.raw`d=2^{-60n/h_{\rm vol}}`} /> for
            half-life <MathFormula tex={String.raw`h_{\rm vol}`} /> seconds.
            Update <MathFormula tex={String.raw`(V,W)`} /> to{" "}
            <MathFormula tex={String.raw`d(V,W)+(1-d)(r^2/n,1)`} after="." />{" "}
            Hourly volatility is{" "}
            <MathFormula tex={String.raw`\sqrt{60V/W}`} after="." /> The
            defaults use a day, 30 returns and a 120s gap limit.
          </Paragraph>
          <Paragraph>
            Simulated fills are excluded. For{" "}
            <MathFormula tex={String.raw`k`} /> complete{" "}
            <Identifier>IOC</Identifier> fills in{" "}
            <MathFormula tex={String.raw`n`} /> Bernoulli attempts with a common
            probability, a <MathFormula tex={String.raw`\mathrm{Beta}(a,b)`} />{" "}
            prior yields{" "}
            <MathFormula tex={String.raw`\mathrm{Beta}(a+k,b+n-k)`} after="." />{" "}
            Default <MathFormula tex={String.raw`a=b=1`} /> is uniform{" "}
            {cite("bayes")}. By default the logistic fit on order book age uses
            iteratively reweighted least squares {cite("weighted-squares")} and
            requires ≥30 live <Identifier>IOC</Identifier> attempts, including
            ≥5 filled in full and ≥5 filled partially or not at all. No private
            fill estimate enters{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} after="." />
            </Term>
          </Paragraph>
          <Paragraph>
            <strong>Scheduling diagnostic.</strong> Following Almgren and Chriss{" "}
            {cite("ac2")}, divide the horizon into{" "}
            <MathFormula tex={String.raw`N`} /> steps of{" "}
            <MathFormula tex={String.raw`\tau`} /> seconds. Use the current
            run’s positive coin target for{" "}
            <MathFormula tex={String.raw`q`} after="," /> otherwise the absolute
            size of the nonzero long-leg position. Without either, scheduling is
            unavailable. Let <MathFormula tex={String.raw`q_{\rm touch}`} /> be
            the smaller available quantity at the two touches. For positive
            touch depth and <MathFormula tex={String.raw`q\le5q_{\rm touch}`} />{" "}
            the diagnostic reports only the size ratio. For a schedule the
            terminal sets permanent impact and tilt to zero and substitutes zero
            for missing carry. Let <MathFormula tex={String.raw`x_j`} /> be
            remaining coins per leg,{" "}
            <MathFormula tex={String.raw`x_0=q`} after="," />{" "}
            <MathFormula tex={String.raw`x_N=0`} after="." /> Write{" "}
            <MathFormula tex={String.raw`\delta_0`} /> for the current
            fractional basis and <MathFormula tex={String.raw`\theta`} /> for
            its long-run mean. For temporary impact{" "}
            <MathFormula tex={String.raw`\eta`} /> per unit trading speed,
            permanent impact <MathFormula tex={String.raw`\gamma`} /> per coin,
            basis volatility <MathFormula tex={String.raw`\sigma`} /> in USD per
            coin per square root second, risk aversion{" "}
            <MathFormula tex={String.raw`\lambda`} /> per USD and signed drift{" "}
            <MathFormula tex={String.raw`\alpha_d`} /> in USD/(coin·s), define
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
\tilde\eta&=\eta-\gamma\tau/2>0,\\
\bar x&=\alpha_d/(2\lambda\sigma^2),\\
\cosh(\kappa\tau)&=1+\lambda\sigma^2\tau^2/(2\tilde\eta),\\
r_j&=\sinh(j\kappa\tau)/\sinh(N\kappa\tau),\\
x_j&=q r_{N-j}+\bar x(1-r_{N-j}-r_j).
\end{aligned}`}
          />
          <Paragraph>
            With <MathFormula tex={String.raw`u_j=x_{j-1}-x_j`} after="," />{" "}
            linear cost <MathFormula tex={String.raw`\epsilon`} /> per coin and
            direction <MathFormula tex={String.raw`d=+1`} /> for an increase,{" "}
            <MathFormula tex={String.raw`-1`} /> for a decrease, the diagnostic
            reports
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
\alpha_d&=d[\bar m\kappa_o(\theta-\delta_0)-c_o],\\
\operatorname E C&=\gamma q^2/2+\epsilon\sum_j|u_j|\\
&\quad+(\tilde\eta/\tau)\sum_j u_j^2-\alpha_d\tau\sum_j x_j,\\
\operatorname{Var} C&=\sigma^2\tau\sum_j x_j^2.
\end{aligned}`}
          />
          <Paragraph>
            Sum from 1 to <MathFormula tex={String.raw`N`} after="." /> The
            optional tilt prices displacement from the Ornstein–Uhlenbeck mean
            at mid <MathFormula tex={String.raw`\bar m`} /> and speed{" "}
            <MathFormula tex={String.raw`\kappa_o`} after="." /> Carry{" "}
            <MathFormula tex={String.raw`c_o`} /> is in USD/(coin·s). For
            positive{" "}
            <MathFormula tex={String.raw`q,\tau,\lambda,\sigma,\tilde\eta`} />{" "}
            the smooth quadratic is strictly convex with difference roots{" "}
            <MathFormula tex={String.raw`\exp(\pm\kappa\tau)`} after="." /> Its
            path minimizes full penalized cost at{" "}
            <MathFormula tex={String.raw`\epsilon=0`} /> or with positive linear
            cost and monotone liquidation. The diagnostic charges reversals
            after solving.
          </Paragraph>
          <Paragraph>
            For <MathFormula tex={String.raw`N=2`} after="," /> take{" "}
            <MathFormula
              tex={String.raw`q=\tau=\tilde\eta=\lambda\sigma^2=\epsilon=1`}
            />{" "}
            and <MathFormula tex={String.raw`\alpha_d=6`} /> in consistent
            units. With <MathFormula tex={String.raw`x=x_1`} /> the variable
            cost including risk is{" "}
            <MathFormula tex={String.raw`(1-x)^2+2x^2-6x`} /> plus{" "}
            <MathFormula tex={String.raw`|1-x|+|x|`} after="." /> The smooth
            minimizer is <MathFormula tex={String.raw`x=4/3`} after="." /> Above
            one the turnover derivative adds two, so the full minimizer is{" "}
            <MathFormula tex={String.raw`x=1`} after="." /> This diagnostic sets
            no hourly orders.
          </Paragraph>
          <h3 className="mt-4 font-sc text-[0.8125rem] leading-relaxed text-ink-deep">
            Carry conditional on the current spread
          </h3>
          <Paragraph>
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            requires every <MathFormula tex={String.raw`m_w(t)>0`} /> and{" "}
            <MathFormula tex={String.raw`H^\star m_w(t)>C_{\rm rt}`} /> for
            every <MathFormula tex={String.raw`w\in W^\star`} after="." /> The
            library seeks the first horizon where a lower quantile covers
            round-trip cost. A short-lived positive spread can pass the first
            test and never pass the second {cite("execution", "r0")}.
          </Paragraph>
          <Paragraph>
            Write <MathFormula tex={String.raw`c_j`} /> for the oriented
            fractional rate sample on an equally spaced grid {cite("time")},{" "}
            <MathFormula tex={String.raw`\theta`} /> for its long-run mean and{" "}
            <MathFormula tex={String.raw`-1<\phi<1`} /> for persistence. Assume
            independent centered Gaussian innovations{" "}
            <MathFormula tex={String.raw`e_j`} /> of variance{" "}
            <MathFormula tex={String.raw`\sigma_e^2`} /> [A]. Conditional on{" "}
            <MathFormula tex={String.raw`c_0`} after="," /> let{" "}
            <MathFormula tex={String.raw`Y_m`} /> sum the next{" "}
            <MathFormula tex={String.raw`m`} /> rate samples. For hourly rates
            spaced <MathFormula tex={String.raw`d`} />
            &nbsp;hours apart the modeled payment per leg dollar is{" "}
            <MathFormula tex={String.raw`dY_m`} />.
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
c_j-\theta&=\phi(c_{j-1}-\theta)+e_j,\\
Y_m&=\sum_{j=1}^m c_j,\qquad
u_j=\frac{1-\phi^j}{1-\phi}.
\end{aligned}`}
          />
          <Paragraph>
            <strong>Conditional Gaussian moments.</strong>
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
\operatorname E_0 Y_m&=m\theta+(c_0-\theta)\phi u_m,\\
\operatorname{Var}_0 Y_m&=\sigma_e^2\sum_{j=1}^m u_j^2.
\end{aligned}`}
          />
          <details className="fund-2-proof">
            <summary className="cursor-pointer font-display underline underline-offset-4 focus-visible:outline-2">
              Derivation · Conditional moments
            </summary>
            <Paragraph>
              Innovation <MathFormula tex={String.raw`e_i`} /> enters the sum
              with weight <MathFormula tex={String.raw`u_{m-i+1}`} after="," />{" "}
              initial displacement with{" "}
              <MathFormula tex={String.raw`\phi u_m`} after="." /> Independence
              eliminates cross terms. At fixed{" "}
              <MathFormula tex={String.raw`m`} /> as{" "}
              <MathFormula tex={String.raw`\phi`} /> approaches one, variance
              approaches{" "}
              <MathFormula
                tex={String.raw`\sigma_e^2\sum_{j=1}^m j^2`}
                after="."
              />{" "}
              Summing squared weights directly avoids cancellation near this
              limit.
            </Paragraph>
          </details>
          <Paragraph>
            <strong>Persistence uncertainty.</strong> For{" "}
            <MathFormula tex={String.raw`J_m`} /> conditional means{" "}
            <MathFormula tex={String.raw`m_i`} /> and standard deviations{" "}
            <MathFormula tex={String.raw`s_i\ge0`} />, define
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
F_i(y)&=\begin{cases}
\Phi((y-m_i)/s_i)&s_i>0,\\
\mathbb{1}[y\ge m_i]&s_i=0,
\end{cases}\\
F(y)&=J_m^{-1}\sum_{i=1}^{J_m} F_i(y),\\
Q_p&=\inf\{y:F(y)\ge p\}.
\end{aligned}`}
          />
          <Paragraph>
            Here <MathFormula tex={String.raw`\Phi`} /> is the standard normal
            distribution function. For{" "}
            <MathFormula tex={String.raw`0<p<1`} after="," /> bisect for{" "}
            <MathFormula tex={String.raw`Q_p`} /> even at jumps. For{" "}
            <MathFormula tex={String.raw`0\le\phi_l\le\phi_m\le\phi_h<1`} />,
            interpolate linearly through these persistence values at
            probabilities <MathFormula tex={String.raw`(.05,.50,.95)`} />. Use{" "}
            <MathFormula tex={String.raw`J_m=64`} /> equally weighted midpoints
            directly on this interval [A]. Averaging the component quantiles
            generally differs from the mixture quantile.
          </Paragraph>
          <Paragraph>
            <strong>Ranking modes.</strong> For hourly rates sampled every{" "}
            <MathFormula tex={String.raw`d`} />
            &nbsp;hours, notional{" "}
            <Term name="ticket">
              <MathFormula tex={String.raw`S`} />
            </Term>{" "}
            and cost <MathFormula tex={String.raw`C`} />
            &nbsp;USD, seek{" "}
            <MathFormula
              tex={String.raw`Sd Q_p(Y_m\mid c_0)\ge C`}
              after="."
            />{" "}
            Omit <MathFormula tex={String.raw`d`} /> for per-step rates. Library
            default is 720 steps. The scanner returns zero horizon for{" "}
            <MathFormula tex={String.raw`C\le0`} />. Otherwise it searches 1 to{" "}
            <MathFormula tex={String.raw`\max(1,\lfloor720/d\rfloor)`} /> steps
            at <MathFormula tex={String.raw`Q_{.10}`} /> and{" "}
            <MathFormula tex={String.raw`Q_{.25}`} />, ranks lower-quantile net
            income per committed dollar and checks 1d sign risk and recent
            change probability. Trend shrinks the mean of{" "}
            <MathFormula tex={String.raw`n`} /> observations by{" "}
            <MathFormula tex={String.raw`n/(n+\nu)`} /> with prior weight{" "}
            <MathFormula tex={String.raw`\nu`} after="." /> Agreement skips
            shrinkage and both vetoes. Paper multiplies{" "}
            <Term name="carry">
              <MathFormula tex={String.raw`g_t`} />
            </Term>{" "}
            by half the ranking leverage (one at default leverage two),
            independently of ticket leverage. For positive index{" "}
            <MathFormula tex={String.raw`I`} /> clip{" "}
            <MathFormula tex={String.raw`[(P_{\rm mark}-I)/I+\iota]/8`} /> to
            the symmetric venue cap with configured interest{" "}
            <MathFormula tex={String.raw`\iota`} after="." /> An announced rate
            supersedes this fallback. Paper disables the forecast-sign gate.
          </Paragraph>
          <Paragraph>
            The crossing calculation integrates the Gaussian transition kernel
            on the starting side of zero by Gauss–Legendre quadrature{" "}
            {cite("gle")}. Occupation time sums the marginal probabilities of a
            negative spread. A path can cross once and spend many settlements
            below zero.
          </Paragraph>
          <Paragraph>
            <strong>Estimation.</strong> Defaults require ≥48 observations,
            retain ≤4,096 and reject modal share {">20%"}. On regular grids
            apply Andrews median-unbiased inversion {cite("andrews2")} to least
            squares. Interpolate simulated slope quantiles linearly in
            persistence and <MathFormula tex={String.raw`1/n`} after="." />{" "}
            Invert median and tail curves at the observed slope for a separate
            median-unbiased estimate and interval. The central autoregression
            retains the least-squares slope. For unequal gaps{" "}
            <MathFormula tex={String.raw`d`} /> use Ornstein–Uhlenbeck
            persistence <MathFormula tex={String.raw`\exp(-\kappa d)`} /> and
            variance proportional to{" "}
            <MathFormula tex={String.raw`1-\exp(-2\kappa d)`} /> {cite("ou3")}.
            Profile mean and scale at each{" "}
            <MathFormula tex={String.raw`\kappa`} after="." /> Report half-life{" "}
            <MathFormula tex={String.raw`\log(2)/\kappa`} /> only if the
            interval excludes the unit root.
          </Paragraph>
          <Paragraph>
            <strong>Revisions.</strong> For independent unbiased one-step
            estimates <MathFormula tex={String.raw`a,b`} /> of the same rate
            with variances <MathFormula tex={String.raw`V_a,V_b`} /> and{" "}
            <MathFormula tex={String.raw`V_a+V_b>0`} /> [A], minimizing the
            variance of a linear unbiased combination gives
          </Paragraph>
          <Equation
            tex={String.raw`c_{\rm mix}=a+\frac{V_a}{V_a+V_b}(b-a),\qquad
V=\frac{V_a V_b}{V_a+V_b}.`}
          />
          <Paragraph>
            Exchange forecasts and autoregression can use the same prices. The
            independence assumption then needs testing. FUND 2 scores bias, root
            mean squared error and sign agreement against settlement. Divide the
            mean squared-error difference by its long-run standard error for
            Diebold–Mariano {cite("dm4")}. Charge turnover from rank changes
            when comparing policies {cite("selection")}.
          </Paragraph>
          <Paragraph>
            <strong>Change points.</strong> The scanner filters autoregressive
            residuals. With normal–inverse-gamma parameters{" "}
            <MathFormula
              tex={String.raw`(m,\kappa,\alpha_c,\beta)`}
              after=","
            />{" "}
            quantum <MathFormula tex={String.raw`q_f`} /> and residual{" "}
            <MathFormula tex={String.raw`x`} after="," /> the predictive Student
            law {cite("nig")} has <MathFormula tex={String.raw`2\alpha_c`} />{" "}
            degrees of freedom, location <MathFormula tex={String.raw`m`} /> and
            squared scale{" "}
            <MathFormula
              tex={String.raw`\max(q_f^2/12,\beta(\kappa+1)/(\alpha_c\kappa))`}
              after="."
            />{" "}
            Update by {cite("execution")}
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
m'&=(\kappa m+x)/(\kappa+1),\quad \kappa'=\kappa+1,\\
\alpha_c'&=\alpha_c+1/2,\quad
\beta'=\beta+\frac{\kappa(x-m)^2}{2(\kappa+1)}.
\end{aligned}`}
          />
          <Paragraph>
            Assign hazard <MathFormula tex={String.raw`1/168`} /> per
            observation to a fresh run, propagate remaining mass, weight by
            predictive densities and normalize in log space{" "}
            {cite("online-change")}. Run length saturates at 168 observations in
            the scanner, 720 by library default. The terminal bucket absorbs
            overflow probability but updates statistics only from its
            predecessor. Sum recent mass over available indices{" "}
            <MathFormula
              tex={String.raw`1\le r<\max(1,\operatorname{round}(24/d))`}
            />
            , giving 1–23 hourly. These hand-set diagnostics bypass{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} after="." />
            </Term>{" "}
            Prior mean duration is 168 observations (1,344h at 8h spacing){" "}
            {cite("execution")}.
          </Paragraph>
          <h3 className="mt-4 font-sc text-[0.8125rem] leading-relaxed text-ink-deep">
            Liquidation barriers and basis tails
          </h3>
          <Paragraph>
            <strong>One account.</strong> For an isolated linear leg let{" "}
            <MathFormula tex={String.raw`P_0`} /> be entry price,{" "}
            <MathFormula tex={String.raw`a`} /> leverage and{" "}
            <MathFormula tex={String.raw`j`} /> a fee charged as a fraction of
            entry notional. Set equity after the fee equal to maintenance on
            current notional. For long and short, respectively, the boundary
            prices are {cite("execution")}
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
\frac{P_L}{P_0}&=\frac{1-1/a+j}{1-\mu},\\
\frac{P_S}{P_0}&=\frac{1+1/a-j}{1+\mu}.
\end{aligned}`}
          />
          <Paragraph>
            A nonpositive long boundary gives no lower barrier at positive
            prices. A dollar credit <MathFormula tex={String.raw`X`} /> at fixed
            absolute quantity <MathFormula tex={String.raw`q`} /> shifts a
            positive long boundary by{" "}
            <MathFormula tex={String.raw`-X/[q(1-\mu)]`} /> and a short boundary
            by <MathFormula tex={String.raw`X/[q(1+\mu)]`} after="." /> The long
            and short shifts differ as maintenance changes with the mark.
          </Paragraph>
          <Paragraph>
            <strong>After a fill.</strong> At mark{" "}
            <MathFormula tex={String.raw`P`} after="," /> signed position{" "}
            <MathFormula tex={String.raw`Q`} after="," /> room{" "}
            <Term name="room">
              <MathFormula tex={String.raw`H_v`} after="," />
            </Term>{" "}
            signed fill <MathFormula tex={String.raw`\Delta`} /> at{" "}
            <MathFormula tex={String.raw`p`} /> and fee{" "}
            <MathFormula tex={String.raw`F`} after="," /> put{" "}
            <MathFormula tex={String.raw`Q'=Q+\Delta`} after="." /> Holding
            other marks fixed gives the cross-margin root for{" "}
            <MathFormula tex={String.raw`Q'\ne0`} /> by linear revaluation{" "}
            {cite("execution")}.
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
H_v'&=H_v-F+\Delta(P-p)\\
&\quad-\mu P(|Q'|-|Q|),\\
P'_{\rm liq}&=P-H_v'/(Q'-\mu|Q'|).
\end{aligned}`}
          />
          <Paragraph>
            Arcus treats the cross-margin root as an estimate. On Lighter, for a
            long with nonpositive root, a reported zero means no positive
            barrier. Otherwise it requires a positive root and absolute error ≤
            <MathFormula tex={String.raw`10^{-6}`} /> times that root. For
            initial log distance <MathFormula tex={String.raw`b>0`} after="," />{" "}
            annual drift <MathFormula tex={String.raw`\nu`} /> and annualized
            volatility <MathFormula tex={String.raw`\sigma`} after="," /> let{" "}
            <MathFormula tex={String.raw`T`} /> be the first time the distance
            reaches zero. With <MathFormula tex={String.raw`t`} /> in years and{" "}
            <MathFormula tex={String.raw`s=\sigma\sqrt t>0`} after="," />{" "}
            reflection with drift {cite("drift")} gives
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
\Pr(T\le t)&=\Phi((-b-\nu t)/s)\\
&\quad+e^{-2\nu b/\sigma^2}\Phi((\nu t-b)/s).
\end{aligned}`}
          />
          <Paragraph>
            Breach gives probability 1. Otherwise an infinite barrier gives 0.
            At zero variance a finite barrier gives{" "}
            <MathFormula tex={String.raw`\mathbb 1[b+\nu t\le0]`} />. With
            signed annual funding income rate{" "}
            <MathFormula tex={String.raw`r_f`} after="," /> the local drift
            approximation is{" "}
            <MathFormula
              tex={String.raw`\nu=r_f P/[(1\mp\mu)P_{\rm liq}]`}
              after=","
            />{" "}
            minus for a long and plus for a short. Funding received shifts the
            barrier away from the current price.
          </Paragraph>
          <Paragraph>
            <strong>Two barriers.</strong> Assume a common driftless log-price
            increment <MathFormula tex={String.raw`\sigma W_t`} /> with annual
            volatility <MathFormula tex={String.raw`\sigma>0`} /> and time in
            years [A]. Let <MathFormula tex={String.raw`l=\log(P/P_L)`} /> and{" "}
            <MathFormula tex={String.raw`u=\log(P_S/P)`} /> be positive finite
            distances at the current common price{" "}
            <MathFormula tex={String.raw`P`} after="," />{" "}
            <MathFormula tex={String.raw`w=l+u`} /> and{" "}
            <MathFormula tex={String.raw`T`} /> the first exit time. Write{" "}
            <MathFormula tex={String.raw`s=\sigma\sqrt t`} /> and{" "}
            <MathFormula tex={String.raw`\bar\Phi`} /> for Gaussian survival.
            The 2-sided exit probability has two complementary series.
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
\Pr(T\le t)&=2\sum_{j\ge0}(-1)^j A_j,\\
A_j&=\bar\Phi((l+jw)/s)\\
&\quad+\bar\Phi((u+jw)/s).
\end{aligned}`}
          />
          <Equation
            tex={String.raw`\begin{aligned}
\Pr(T>t)&=\sum_{m=1,3,\ldots}
\frac{4}{m\pi}\sin\frac{m\pi l}{w}\,e^{-m^2 z},\\
z&=\frac{\pi^2s^2}{2w^2}.
\end{aligned}`}
          />
          <Paragraph>
            Successive reflections give the first series {cite("barriers")}. For
            the second expand initial survival 1 in sines on{" "}
            <MathFormula tex={String.raw`(0,w)`} /> {cite("dir")}. Even
            coefficients vanish. Odd modes decay at heat equation eigenvalues.
            Use the second for <MathFormula tex={String.raw`s>w`} after="," />{" "}
            otherwise the first. Breach takes precedence. Otherwise exit
            probability is zero at <MathFormula tex={String.raw`s=0`} /> or with
            both barriers infinite, and{" "}
            <MathFormula tex={String.raw`2\bar\Phi(b/s)`} /> with{" "}
            <MathFormula tex={String.raw`s>0`} /> and one finite distance{" "}
            <MathFormula tex={String.raw`b`} /> {cite("hitting")}.
          </Paragraph>
          <Paragraph>
            Mean exit time solves{" "}
            <MathFormula tex={String.raw`\sigma^2 f''/2=-1`} /> with zero
            boundary data, giving{" "}
            <MathFormula tex={String.raw`\operatorname E T=lu/\sigma^2`} />{" "}
            {cite("hitting")}. The diagnostic caps leverage at the largest
            settable integer meeting the horizon exit tolerance, if any. Common
            diffusion and fixed barriers omit cross-margin jumps, funding and
            transfers.{" "}
            <Term name="policy">
              <MathFormula tex={String.raw`R_0`} />
            </Term>{" "}
            uses HAR, while minute replay reprices entire venues{" "}
            {cite("r0", "replay")}.
          </Paragraph>
          <Paragraph>
            <strong>Basis loss.</strong> On a minute series{" "}
            <MathFormula tex={String.raw`x_i`} /> oriented so a fall costs the
            position, set{" "}
            <MathFormula tex={String.raw`y_i=x_i-x_{i+1}`} after="." /> The tail
            fit initializes <MathFormula tex={String.raw`v_0`} /> at the sample
            mean square loss. For decay{" "}
            <MathFormula tex={String.raw`0<\rho_v<1`} /> it standardizes before
            updating {cite("exponential-variance")}.
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
z_i&=y_i/\sqrt{v_i},\\
v_{i+1}&=\rho_v v_i+(1-\rho_v)y_i^2.
\end{aligned}`}
          />
          <Paragraph>
            For tail fraction <MathFormula tex={String.raw`\alpha_T`} /> and{" "}
            <MathFormula tex={String.raw`n`} /> losses take the largest{" "}
            <MathFormula tex={String.raw`k=\lfloor \alpha_T n\rfloor`} />{" "}
            standardized values above or tied with the next order statistic{" "}
            <MathFormula tex={String.raw`u`} after="." /> Fit a generalized
            Pareto law {cite("gpd")} to their excesses by maximum likelihood.
            For positive scale <MathFormula tex={String.raw`\beta`} />, shape{" "}
            <MathFormula tex={String.raw`\xi`} /> and confidence{" "}
            <MathFormula tex={String.raw`p`} /> write{" "}
            <MathFormula tex={String.raw`b=(1-p)n/k\in(0,1)`} after="." /> In
            standardized units the fitted quantile and expected shortfall are{" "}
            {cite("tails", "execution")}
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
Q&=u+\beta(b^{-\xi}-1)/\xi,\\
ES&=(Q+\beta-\xi u)/(1-\xi).
\end{aligned}`}
          />
          <Paragraph>
            Set fitted conditional survival to{" "}
            <MathFormula tex={String.raw`b`} /> and add mean excess above{" "}
            <MathFormula tex={String.raw`Q`} /> for shortfall. At{" "}
            <MathFormula tex={String.raw`\xi=0`} /> use{" "}
            <MathFormula tex={String.raw`Q=u-\beta\log b`} after="." /> Expected
            shortfall requires <MathFormula tex={String.raw`\xi<1`} after="." />{" "}
            The library sets{" "}
            <MathFormula tex={String.raw`\alpha_T=0.10`} after="," /> rejecting
            zero initial mean square loss, {"<50"} excesses,{" "}
            <MathFormula tex={String.raw`b\ge1`} /> or a flat tail.
          </Paragraph>
          <Paragraph>
            Latency uses strictly positive excesses above the empirical{" "}
            <MathFormula tex={String.raw`Q_{.90}`} /> and requires 30 by
            default. Both fits restrict <MathFormula tex={String.raw`\xi`} /> to{" "}
            <MathFormula tex={String.raw`[-1/2,5]`} /> and reject{" "}
            <MathFormula tex={String.raw`6k_{\rm pos}\le5k`} /> for{" "}
            <MathFormula tex={String.raw`k_{\rm pos}`} /> positive excesses. The
            library’s implementation of Grimshaw’s profile method {cite("gpd3")}{" "}
            rescales excesses by their maximum. For scaled excesses{" "}
            <MathFormula tex={String.raw`a_i`} /> set{" "}
            <MathFormula
              tex={String.raw`B(t)=k^{-1}\sum_{i=1}^k\log(1+t a_i)/t`}
              after="."
            />{" "}
            Compare interior candidates for{" "}
            <MathFormula tex={String.raw`\log B(t)+tB(t)+1`} /> with boundary
            fits. Use the continuous limit at zero and restore the scale{" "}
            {cite("execution")}.
          </Paragraph>
          <Paragraph>
            Without mean reversion the horizon multiplier at{" "}
            <MathFormula tex={String.raw`m`} /> minutes is{" "}
            <MathFormula tex={String.raw`\sqrt{m v_n}`} after="." /> With fitted
            one-minute persistence <MathFormula tex={String.raw`0<\phi<1`} />{" "}
            and mean <MathFormula tex={String.raw`\theta`} after="," /> apply
            the following map to either statistic{" "}
            <MathFormula tex={String.raw`r`} /> [A].
          </Paragraph>
          <Equation
            tex={String.raw`r\mapsto (x_n-\theta)(1-\phi^m)
+r\sqrt{v_n\frac{1-\phi^{2m}}{1-\phi^2}}.`}
          />
          <Paragraph>
            The variance factor sums squared innovation responses, but the
            recursion uses raw changes. For stationary first-order
            autoregressive levels with innovation variance{" "}
            <MathFormula tex={String.raw`v_\epsilon`} after="," /> differences
            have variance{" "}
            <MathFormula tex={String.raw`2v_\epsilon/(1+\phi)`} after="." /> The
            diagnostic substitutes raw second moments and tails even at one
            minute and assumes a common standardized tail across horizons. Test
            coverage against <MathFormula tex={String.raw`1-p`} /> and
            independence by comparing one hit probability with two conditional
            on the preceding hit. Sum both likelihood-ratio statistics for
            conditional coverage {cite("lr")}. Initial variance uses the full
            fitting sample, so refit on past windows. Overlap alone can cluster
            hits {cite("execution")}.
          </Paragraph>
          <Paragraph>
            <strong>Liquidation cost.</strong> As in the allocator, convert
            dollars to coins at mid and take the larger buy premium or sell
            discount from the two VWAPs. Insufficient depth on either side
            precludes an estimate. The depth screen sums price times quantity
            per side inside the band.
          </Paragraph>
          <Paragraph>
            For a ladder with midpoint{" "}
            <MathFormula tex={String.raw`M`} after="," /> prices{" "}
            <MathFormula tex={String.raw`p_i`} /> and available quantities{" "}
            <MathFormula tex={String.raw`q_i`} after="," /> widen deviations by
            a factor <MathFormula tex={String.raw`w`} after="," /> so{" "}
            <MathFormula tex={String.raw`p'_i=M+w(p_i-M)`} after="." /> Consume
            levels in execution order with <MathFormula tex={String.raw`u_i`} />{" "}
            the lesser of remaining quantity and{" "}
            <MathFormula tex={String.raw`q_i`} after="." /> At fee rate{" "}
            <MathFormula tex={String.raw`f`} /> the stressed cost is
          </Paragraph>
          <Equation
            tex={String.raw`C=\sum_i u_i\left(|p'_i-M|+fp'_i\right).`}
          />
          <Paragraph>
            Residual quantity after exhaustion precludes a full-size cost
            estimate. Scenarios move both marks, spike one mark or accrue capped
            funding. Venue default loss and concentration use equity. With all
            balances known and positive total, sum squared equity shares. For
            dollar drawdown add funding to value and average the worst tail of
            peak shortfalls {cite("drawdowns")}, weighting the last observation
            fractionally. The equity comparison (
            <a
              href="#equity-and-selection"
              className="underline underline-offset-4"
            >
              §9
            </a>
            ) uses daily percentage drawdown {cite("selection")}.
          </Paragraph>
          <h3 className="mt-4 font-sc text-[0.8125rem] leading-relaxed text-ink-deep">
            Observation and inference
          </h3>
          <Paragraph>
            <strong>Funding decay.</strong> For horizon{" "}
            <MathFormula tex={String.raw`H`} after="," /> integrating an
            exponential gives{" "}
            <MathFormula
              tex={String.raw`A(H,\tau)=\tau(1-e^{-H/\tau})/H`}
              after="."
            />{" "}
            Fit{" "}
            <MathFormula
              tex={String.raw`(1-\hat w_s)A(H,\tau_f)+\hat w_s A(H,\hat\tau_s)`}
            />{" "}
            to two realization fractions. The Rust estimator sets{" "}
            <MathFormula tex={String.raw`\tau_f=\hat t_{1/2}/\ln 2`} />{" "}
            {cite("ew")} with fitted half-life{" "}
            <MathFormula tex={String.raw`\hat t_{1/2}`} /> and probes at 8h and
            24h. Solve for the weight at one horizon and bisect the slow time
            constant over 24–87,600h using the other. Reject endpoint roots and
            brackets without a sign change. Require{" "}
            <MathFormula tex={String.raw`0<\hat w_s\le1`} /> and{" "}
            <MathFormula tex={String.raw`\hat\tau_s`} /> ≤ the identification
            ceiling from input precision. The bounds are fixed{" "}
            {cite("execution")}.
          </Paragraph>
          <Paragraph>
            For period <MathFormula tex={String.raw`p`} /> and unknown phase the
            count lies between floor and ceiling of{" "}
            <MathFormula tex={String.raw`H/p`} after="," /> with expectation{" "}
            <MathFormula tex={String.raw`H/p`} /> for uniform phase. Multiply
            both ends by signed carry and sort. The decimal Gaussian tail
            calculation bounds survival by{" "}
            <MathFormula tex={String.raw`\varphi(x)(x^2+2)/[x(x^2+3)]`} /> for{" "}
            <MathFormula tex={String.raw`2\le x\le24`} after="," /> with{" "}
            <MathFormula tex={String.raw`\varphi`} /> the standard normal
            density. A zero decimal bound reports below floor. Otherwise add{" "}
            <MathFormula tex={String.raw`10^{-28}`} /> and cap at 1.
          </Paragraph>
          <Paragraph>
            <strong>Outages.</strong> Weight observed realizations by inverse
            estimated observation survival {cite("ip")} within entry-gap strata,
            normalizing by summed weights. Assume conditionally independent
            censoring and positive support [A]. For purging {cite("embargo")},
            exclude entries within 1 label horizon of the current fold origin,
            inclusive {cite("execution")}. Test entries precede the next origin,
            but their labels can extend beyond it. The embargo takes the greater
            of the slower settlement interval and memory floor from fitted decay
            or training autocorrelation. Unbounded memory can preclude finite
            embargo [A]. Exact Parquet export {cite("pqt")} preserves decimal
            labels.
          </Paragraph>
          <Paragraph>
            <strong>Ratios.</strong> For <MathFormula tex={String.raw`n\ge2`} />{" "}
            paired observations of numerator <MathFormula tex={String.raw`X`} />{" "}
            and denominator <MathFormula tex={String.raw`Y`} />, set{" "}
            <MathFormula
              tex={String.raw`v_Y=n^{-1}\sum_{i=1}^n(Y_i-\bar Y)^2`}
            />
            . Report <MathFormula tex={String.raw`R=\bar X/\sqrt{v_Y}`} /> only
            for <MathFormula tex={String.raw`v_Y>0`} />. Sharpe uses the same
            series twice. The information ratio uses carry and basis as{" "}
            <MathFormula tex={String.raw`X`} /> and{" "}
            <MathFormula tex={String.raw`Y`} after="." /> Estimate the
            Newey–West long-run covariance {cite("nw3")}{" "}
            <MathFormula tex={String.raw`\Omega`} /> of centered{" "}
            <MathFormula tex={String.raw`X`} /> and squared centered{" "}
            <MathFormula tex={String.raw`Y`} after="." /> The delta method{" "}
            {cite("delta-method")} gives
          </Paragraph>
          <Equation
            tex={String.raw`\begin{aligned}
g&=(v_Y^{-1/2},-\bar X/(2v_Y^{3/2}))^\top,\\
\operatorname{se}(R)&=\sqrt{\max(0,g^\top\Omega g/n)}.
\end{aligned}`}
          />
          <Paragraph>
            Scaling the ratio and its standard error by the square root of
            periods/yr is conventional. Serial covariance changes annual risk.
            For <MathFormula tex={String.raw`n\ge3`} after="," /> positive
            sample variance, per-period Sharpe{" "}
            <MathFormula tex={String.raw`R`} after="," /> benchmark{" "}
            <MathFormula tex={String.raw`R_{\rm ref}`} after="," /> standardized
            third and fourth moments{" "}
            <MathFormula tex={String.raw`\gamma_3,\gamma_4`} /> and positive
            radicand, the Probabilistic Sharpe Ratio {cite("psr")} adjusts for
            neither dependence nor search {cite("execution")}.
          </Paragraph>
          <Equation
            tex={String.raw`\Phi\left(\frac{(R-R_{\rm ref})\sqrt{n-1}}
{\sqrt{1-\gamma_3 R+(\gamma_4-1)R^2/4}}\right).`}
          />
        </ArticleSection>
        {Object.entries(meanings).map(([name, meaning]) => (
          <span
            key={name}
            popover="auto"
            id={"meaning-" + name}
            data-definition={meaning}
            className="fund-2-definition fixed inset-x-4 top-auto bottom-4 mx-auto w-fit max-w-[90vw] border border-line bg-paper px-3 py-2 font-display text-base text-ink before:content-[attr(data-definition)] print:hidden"
          />
        ))}
        <Paragraph>-f</Paragraph>
      </>
    ),
  })
}
