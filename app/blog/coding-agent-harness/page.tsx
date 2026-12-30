import type { Metadata } from "next"
import type { ReactElement } from "react"

import {
  CalibrationFigure,
  CpuFigure,
  FinishFigure,
  MapFigure,
  SystemFigure,
  TraceFigure,
  WaitFigure,
} from "@/components/blog/harness-figures"
import { Figure, MathRow, Table } from "@/components/blog/harness-layout"
import { MathFormula } from "@/components/blog/math-formula"
import {
  ArticleSection,
  Derivation,
  Paragraph,
  PostArticle,
} from "@/components/blog/post-article"
import { postMetadata } from "@/lib/blog/post-metadata"
import type { Reference } from "@/lib/content-types"

const slug = "coding-agent-harness"

export const metadata: Metadata = postMetadata(slug)

const references: readonly Reference[] = [
  {
    id: "dolstra",
    authors: "E. Dolstra",
    year: 2006,
    title: "The purely functional software deployment model",
    venue: "PhD thesis, Utrecht University",
    url: "https://edolstra.github.io/pubs/phd-thesis.pdf",
  },
  {
    id: "nix-darwin",
    authors: "nix-darwin contributors",
    year: 2026,
    title: "nix-darwin",
    venue: "GitHub",
    url: "https://github.com/nix-darwin/nix-darwin",
  },
  {
    id: "home-manager",
    authors: "Home Manager contributors",
    year: 2026,
    title: "Home Manager",
    venue: "GitHub",
    url: "https://github.com/nix-community/home-manager",
  },
  {
    id: "hooks",
    authors: "Anthropic",
    year: 2026,
    title: "Hooks reference",
    venue: "Claude Code documentation",
    url: "https://code.claude.com/docs/en/hooks",
  },
  {
    id: "ast-grep",
    authors: "ast-grep contributors",
    year: 2026,
    title: "ast-grep",
    venue: "Project documentation",
    url: "https://ast-grep.github.io/",
  },
  {
    id: "tla",
    authors: "TLA+ Foundation",
    year: 2026,
    title: "TLA+ Foundation",
    venue: "Project site",
    url: "https://foundation.tlapl.us/",
  },
  {
    id: "flock",
    authors: "FreeBSD Project",
    year: 2026,
    title: "flock(2)",
    venue: "FreeBSD System Calls Manual",
    url: "https://man.freebsd.org/cgi/man.cgi?query=flock&sektion=2",
  },
  {
    id: "paseo",
    authors: "Paseo contributors",
    year: 2026,
    title: "Paseo",
    venue: "GitHub",
    url: "https://github.com/getpaseo/paseo",
  },
  {
    id: "posix-write",
    authors: "IEEE and The Open Group",
    year: 2024,
    title: "write, pwrite",
    venue: "POSIX.1-2024",
    url: "https://pubs.opengroup.org/onlinepubs/9799919799/functions/write.html",
  },
  {
    id: "git-push",
    authors: "Git contributors",
    year: 2026,
    title: "git-push",
    venue: "Git documentation",
    url: "https://git-scm.com/docs/git-push",
  },
  {
    id: "graham",
    authors: "R. L. Graham",
    year: 1969,
    title: "Bounds on multiprocessing timing anomalies",
    venue: "SIAM Journal on Applied Mathematics 17(2)",
    url: "https://mathweb.ucsd.edu/~ronspubs/69_02_multiprocessing.pdf",
  },
  {
    id: "brown",
    authors: "L. D. Brown, T. T. Cai and A. DasGupta",
    year: 2001,
    title: "Interval estimation for a binomial proportion",
    venue: "Statistical Science 16(2)",
    url: "https://projecteuclid.org/journals/statistical-science/volume-16/issue-2/Interval-Estimation-for-a-Binomial-Proportion/10.1214/ss/1009213286.full",
  },
]

const headings = [
  { id: "structure", title: "Structure" },
  { id: "trace", title: "One change from commit to main" },
  { id: "parts", title: "Adopted and written parts" },
  { id: "machines", title: "Machines from one declaration" },
  { id: "instructions", title: "Standards and hooks" },
  { id: "gates", title: "Gates" },
  { id: "cache", title: "The verdict cache" },
  { id: "slots", title: "The slot pool" },
  { id: "placement", title: "Placement across machines" },
  { id: "routing", title: "Model routing" },
  { id: "orchestration", title: "Orchestration" },
  { id: "landing", title: "Landing changes on main" },
  { id: "forecasts", title: "Forecasts" },
  { id: "security", title: "Security principles" },
  { id: "limits", title: "Limits" },
  { id: "conclusion", title: "Conclusion" },
] as const

const listClass =
  "flex flex-col gap-2 pl-6 font-display text-[1rem] leading-[1.85] sm:text-[1.125rem]"

export default async function CodingAgentHarnessPage(): Promise<ReactElement> {
  const article = await PostArticle({
    slug,
    references,
    contents: headings,
    body: (cite) => (
      <>
        <Paragraph>
          A coding agent is a stochastic process with write access to a
          repository. The harness described here is a small distributed
          computing system that runs many of them for one person, the owner, on{" "}
          <MathFormula tex={String.raw`n`} /> machines, so far a MacBook and a
          Mac Studio, to do the work of <MathFormula tex={String.raw`n`} />{" "}
          other projects; changing the harness or a machine is only a step on
          the way. Deterministic programs, collected in one library called the
          kit, select the agents&apos; instructions, refuse some of their
          commands, check their output, schedule their load and decide which
          commits reach main.
        </Paragraph>
        <Paragraph>
          Measured: the desktop took 80% of the 1,181 completed runs sent
          through the placement command; 78% of repeated gate passes (same gate,
          same tree) were recomputed, not served from the cache; the 36 pull
          requests (PRs) opened and merged on 27 Dec took a median of 77 min
          from opening to main; and none of 17 forecast ranges with nominal
          coverage 80% contained the actual finish. Dates are in December 2026,
          times in UTC. The harness was itself the main project on the recorded
          days, a heavier load than ordinary use.
        </Paragraph>
        <ArticleSection heading={headings[0]}>
          <Paragraph>
            The harness connects <MathFormula tex={String.raw`n`} /> machines,{" "}
            <MathFormula tex={String.raw`n`} /> projects,{" "}
            <MathFormula tex={String.raw`n`} /> leads,{" "}
            <MathFormula tex={String.raw`n`} /> workers and{" "}
            <MathFormula tex={String.raw`n`} /> models, where{" "}
            <MathFormula tex={String.raw`n`} /> stands for any number, not the
            same one each time. The machines are the nodes of a shared-nothing
            system: each has its own agents, worktrees, slot pool, caches and
            event stream, and apart from the repositories on GitHub they share
            no memory, disk or state; they exchange commits, commands and their
            output, receipts, load reports, messages and, for remote builds, Nix
            store paths. All measurements come from the two there are today.
            Terms and notation:
          </Paragraph>
          <ul className={`list-disc ${listClass}`}>
            <li>
              <strong>Machines.</strong> The laptop (MacBook) and the desktop
              (Mac Studio) have <MathFormula tex={String.raw`C=12`} /> cores
              each and memory <MathFormula tex={String.raw`G=64`} /> and 32 GB,
              resp.
            </li>
            <li>
              <strong>Gates.</strong> A gate{" "}
              <MathFormula tex={String.raw`g=(A_g,\varphi_g,v_g)`} /> is one
              automatic check: the set <MathFormula tex={String.raw`A_g(T)`} />{" "}
              of files of a tree <MathFormula tex={String.raw`T`} /> that it
              examines, a check <MathFormula tex={String.raw`\varphi_g`} /> with
              exit status, and a planted violation{" "}
              <MathFormula tex={String.raw`v_g`} after="," /> a small tree that{" "}
              <MathFormula tex={String.raw`\varphi_g`} /> must reject. The gate
              judges the files, whoever wrote them. A repository&apos;s{" "}
              <strong>manifest</strong> declares its gates.
            </li>
            <li>
              <strong>Landing check.</strong>{" "}
              <MathFormula tex={String.raw`L(T)`} /> states that a commit with
              tree <MathFormula tex={String.raw`T`} /> passes every gate
              required before main moves to it; gates that read history or the
              network depend on more than{" "}
              <MathFormula tex={String.raw`T`} after="." />
            </li>
            <li>
              <strong>Receipts.</strong> A receipt records that a check passed
              on a tree with a given content hash.
            </li>
            <li>
              <strong>Agents.</strong> A lead plans and assigns work; a worker
              performs one task from its brief, the written statement of that
              task. The page is the owner&apos;s web view of chats, plan and
              questions.
            </li>
            <li>
              <strong>Quantiles.</strong> <MathFormula tex={String.raw`Q_p`} />{" "}
              is the nearest-rank <MathFormula tex={String.raw`p`} />
              -quantile of a sample or distribution; medians are{" "}
              <MathFormula tex={String.raw`Q_{.5}`} after="." />
            </li>
          </ul>
          <Figure
            label="System diagram"
            caption="Figure 1. Structure of the harness. Solid boxes were written for it; dashed boxes are a person, third-party software or the projects worked on."
          >
            <SystemFigure />
          </Figure>
          <Paragraph>
            A project joins by pinning a revision of the kit, declaring its
            gates in the manifest and recording its existing findings as a
            baseline. The kit is itself one of the{" "}
            <MathFormula tex={String.raw`n`} /> projects, so its changed
            standards land like code and, once delivered to a machine, govern
            later sessions there. Five rules hold throughout.
          </Paragraph>
          <ol className={`list-decimal ${listClass}`}>
            <li>
              A verdict belongs to a content hash, never to a branch name or an
              agent&apos;s report.
            </li>
            <li>
              The merge train moves main only to a commit whose exact tree
              passed <MathFormula tex={String.raw`L`} after="." />
            </li>
            <li>
              A gate that examined nothing fails, as does one that accepts{" "}
              <MathFormula tex={String.raw`v_g`} after="." />
            </li>
            <li>
              State needed after a session ends lives in files and events, never
              only in a conversation.
            </li>
            <li>
              Prohibitions are installed with the machine configuration; other
              instructions change through the same gates as code.
            </li>
          </ol>
          <Paragraph>
            The system is recursive and partly self-learning at the level of
            harness and project, not of the model: work leaves events, findings
            and measurements, these change the harness or a project&apos;s
            gates, and later work, on the harness included, runs under the
            result. Some steps are automatic. Slot counts, up to the
            owner&apos;s ceiling, follow the measured demand of recent jobs.
            Forecasts resample recent runs and are built to widen the range of a
            measured kind once 20 of its finished items show coverage below 70%,
            which no kind has reached yet. Others are not. A landed standard
            reaches later sessions on a machine only after an update command has
            run there. An agent or the owner must recognize a gap and write the
            new standard or gate, which must pass the same check as code and a
            separate review, and the owner sets the scope. No model is trained,
            and no measurement shows any gain, let alone a compounding one.
          </Paragraph>
        </ArticleSection>

        <ArticleSection heading={headings[1]}>
          <Paragraph>
            Figure 2 follows one change to the kit on 27 Dec. After the first
            failure the worker reproduces it on the laptop before repairing it;
            at the end the change is checked and lands in one tree with a second
            change.
          </Paragraph>
          <Figure
            label="Sequence diagram of one change"
            caption="Figure 2. One recorded change, 27 Dec. Times count from the first commit in minutes and seconds; vertical distances are not to scale. Red points are failures. The records hold no time for the review."
          >
            <TraceFigure />
          </Figure>
          <Paragraph>
            Of the 82.8 min, the two passing landing checks took 26 and the
            three waits for a desktop slot 6.8. The worker&apos;s edits, the
            review and pauses share the rest, which the records do not separate.
          </Paragraph>
        </ArticleSection>

        <ArticleSection heading={headings[2]}>
          <Paragraph>
            An existing tool is preferred, and code is written only for the
            gaps. Compilers, linters, sandboxes and the agents themselves are
            third-party. Nix is the common substrate: a build is a function of
            its declared inputs, from which its output path is derived{" "}
            {cite("dolstra")}.
          </Paragraph>
          <Table
            label="Adopted and written parts"
            head={["Concern", "Third-party", "Written here"]}
            rows={[
              [
                "Agents",
                "Claude Code as the main agent; Codex, Grok Build and OpenCode supported; Paseo as the agent service",
                "Hooks, worker types, routing table, page, agent command",
              ],
              [
                "Machines and environments",
                "Nix, nix-darwin, Home Manager, Homebrew, OrbStack",
                "Machine declarations and the command that verifies and activates them",
              ],
              [
                "Checks",
                "ruff, basedpyright, pytest, Clippy, nextest, ast-grep, Vale, typos, gitleaks, TLA+",
                "Gate engine, planted violations, ratchets, structural rules, receipts",
              ],
              [
                "Execution",
                "The Nix daemon and its remote builds, kernel file locks",
                "Slot pool, verdict cache, placement",
              ],
              [
                "Integration",
                "Git, GitHub, lefthook, justfiles",
                "Landing tool, merge train",
              ],
              [
                "Coordination",
                "None",
                "Plan, leases, event stream, reports, forecasts, alarms, moves between machines",
              ],
            ]}
            caption="Table 1. Division between adopted and written parts."
          />
        </ArticleSection>

        <ArticleSection heading={headings[3]}>
          <Paragraph>
            The owner works at the laptop, which holds the editor. Agents run on
            every machine; the desktop also takes checks from the laptop and
            serves as a remote Nix builder.
          </Paragraph>
          <Paragraph>
            One flake declares all machines, including applications, preferences
            and background services, through nix-darwin for the system{" "}
            {cite("nix-darwin")} and Home Manager for the user environment{" "}
            {cite("home-manager")}. Activation builds the declared system, diffs
            it against the running one, and requires the running commit to be an
            ancestor of the new one, so a stale checkout does not silently
            revert the machine. A separate verification then reads the actual
            state, since macOS keeps state that no build output controls. Tools
            come from one lock file, so a commit can be checked on any machine
            and a receipt from one is usable on the others.
          </Paragraph>
        </ArticleSection>

        <ArticleSection heading={headings[4]}>
          <Paragraph>
            Instructions compete for a finite context, so the kit loads them on
            demand:
          </Paragraph>
          <ul className={`list-disc ${listClass}`}>
            <li>
              <strong>Standards</strong>, 45 language and file-type modules plus
              topics, e.g. numerical correctness or deployment safety, enter
              when the agent&apos;s file tools read or edit a file matching
              their path pattern; a short index routes those without one.
            </li>
            <li>
              <strong>Skills</strong>, procedures for particular tasks, e.g. a
              dependency review, enter when a task matches their description.
            </li>
          </ul>
          <Paragraph>
            A standard can be ignored, so rules that a program can decide are
            also <strong>hooks</strong>. Claude Code calls them at defined
            points of a session {cite("hooks")}. Before a shell command, rules
            match the parsed command, not its text. After an edit, structural
            rules for ast-grep, which matches patterns on syntax trees{" "}
            {cite("ast-grep")}, return findings while the edit is still in
            context. Hooks reduce accidents and make deviations visible; they
            are not a security boundary.
          </Paragraph>
          <Paragraph>
            Standards and skills have one source, the kit&apos;s repository.
            From a revision of its main that passed the full check they are
            delivered, with the worker types, to a directory{" "}
            <code>harness/profile</code> on each machine, outside every project
            and apart from the machine configuration, so a correction reaches
            later sessions without an activation. Claude Code sessions in all
            projects on a machine read that one copy. A project holds only its
            own instructions; its pinned kit revision fixes the gates it runs. A
            session reports at its start when the delivered version differs from
            the expected one.
          </Paragraph>
        </ArticleSection>

        <ArticleSection heading={headings[5]}>
          <MathRow
            tex={String.raw`\begin{aligned}\mathrm{pass}(g,T)&\iff A_g(T)\neq\varnothing\;\wedge\;\varphi_g(T)=0,\\ \mathrm{self}(g)&\iff \varphi_g(v_g)\neq 0.\end{aligned}`}
          >
            <Paragraph>
              Pass conditions of a gate and of its self-test:
            </Paragraph>
          </MathRow>
          <Paragraph>
            The engine also requires the expected message in the output. The
            condition <MathFormula tex={String.raw`A_g(T)\neq\varnothing`} />{" "}
            catches a path pattern that matches nothing after a directory moved;{" "}
            <MathFormula tex={String.raw`\mathrm{self}(g)`} /> catches a linter
            whose supplied configuration no longer loads its rules. Together
            they show only that <MathFormula tex={String.raw`\varphi_g`} /> is
            not constant and do not bound its power against violations of
            another shape.
          </Paragraph>
          <Paragraph>
            The same idea tests other evidence. Say that{" "}
            <MathFormula tex={String.raw`\varphi`} /> separates{" "}
            <MathFormula tex={String.raw`a`} /> from{" "}
            <MathFormula tex={String.raw`v`} /> iff{" "}
            <MathFormula
              tex={String.raw`\varphi(a)=0\neq\varphi(v)`}
              after="."
            />{" "}
            Every structural rule must separate supplied good code from bad, and
            the test that accompanies a fix must separate the fix from its
            parent commit. A TLA+ model {cite("tla")} must come with its own{" "}
            <MathFormula tex={String.raw`v`} after=":" /> a broken configuration
            that the model checker rejects.
          </Paragraph>
          <MathRow
            tex={String.raw`e_\rho(x,T)=b_\rho(x)\quad\text{for all }\rho,x.`}
          >
            <Paragraph>
              Each gate declares a tier (fast, full or exhaustive) and the state
              it reads (tree, history, local, network or GitHub). Fast gates are
              cheap enough to run on the whole tree before each push; the hook
              after an edit examines only the edited files. A ratchet handles
              existing debt: with <MathFormula tex={String.raw`e_\rho(x,T)`} />{" "}
              findings of rule <MathFormula tex={String.raw`\rho`} /> in file{" "}
              <MathFormula tex={String.raw`x`} /> and a recorded baseline{" "}
              <MathFormula tex={String.raw`b_\rho(x)`} after="," /> a tree
              passes when
            </Paragraph>
          </MathRow>
          <Paragraph>
            A new finding fails. Equality, unlike{" "}
            <MathFormula tex={String.raw`\le`} after="," /> also forces a change
            that removes findings to lower{" "}
            <MathFormula tex={String.raw`b_\rho(x)`} after="," /> so removed
            debt counts as new if it returns. A stricter variant adds{" "}
            <MathFormula tex={String.raw`e_\rho(x,T)=0`} /> for every edited{" "}
            <MathFormula tex={String.raw`x`} after="." /> Coverage has a floor
            on changed lines in the Go and OCaml modules, and of 91.5% on the
            whole suite in the kit&apos;s own Python.
          </Paragraph>
          <Figure
            label="CPU time by gate"
            caption="Figure 3. CPU time logged by gates over 24 hours from 25 Dec, 07:00; 2,534 CPU-minutes on the two machines. Work done inside the Nix daemon is not included."
          >
            <CpuFigure />
          </Figure>
          <Paragraph>
            The two test suites in Figure 3 took 82.7% of the logged CPU time.
            The landing check therefore runs the larger one once instead of both
            in the shell and in a Nix build, which saves about 340 of 788 s.
            Light gates start first, and a failure among them stops the heavy
            ones: 5 of 10 failed runs examined on 27 Dec had failed in light
            gates alone. Both changes landed after 20:00 on 27 Dec, so the
            durations in section 12 and Figure 2 largely predate them.
          </Paragraph>
        </ArticleSection>

        <ArticleSection heading={headings[6]}>
          <MathRow
            tex={String.raw`\kappa(g,T)=H\bigl(I(T),\,\varepsilon,\,m_g,\,m_\ast\bigr),`}
          >
            <Paragraph>
              Verdicts are content-addressed: for a cryptographic hash{" "}
              <MathFormula tex={String.raw`H`} after="," /> the key of gate{" "}
              <MathFormula tex={String.raw`g`} /> on tree{" "}
              <MathFormula tex={String.raw`T`} /> is
            </Paragraph>
          </MathRow>
          <Paragraph>
            where <MathFormula tex={String.raw`I(T)`} /> covers the content,
            executable bit and link target of every file that Git does not
            ignore, with tracked status and submodule commits;{" "}
            <MathFormula tex={String.raw`\varepsilon`} /> is the check engine
            with its interpreter; <MathFormula tex={String.raw`m_g`} /> is the
            gate&apos;s manifest entry; and{" "}
            <MathFormula tex={String.raw`m_\ast`} /> holds the shared manifest
            fields. The self-test key omits{" "}
            <MathFormula tex={String.raw`I(T)`} after="," /> on which{" "}
            <MathFormula tex={String.raw`v_g`} /> does not depend. In this cache
            only gates that read nothing but the tree are candidates. Failures,
            skips and runs whose tree differs at the end are not stored; each
            gate keeps its 64 most recently used passes.
          </Paragraph>
          <Derivation question="When is a cache hit correct?">
            <Paragraph>
              Suppose that (i) the verdict of a tree gate is a function{" "}
              <MathFormula
                tex={String.raw`V(I(T),\varepsilon,m_g,m_\ast)`}
                after=","
              />{" "}
              (ii) <MathFormula tex={String.raw`T`} /> did not change during the
              stored run, and (iii) <MathFormula tex={String.raw`H`} /> has no
              collision between the tuple looked up and a stored one. Then equal
              keys imply equal arguments, hence equal{" "}
              <MathFormula tex={String.raw`V`} after="," /> and a hit returns
              what a run would return.
            </Paragraph>
            <Paragraph>
              Hypothesis (i) fails for a gate that reads the clock, the network,
              an ignored file or an environment variable that changes its
              result, and for a nondeterministic test, whose lucky pass persists
              until some argument changes. Hypothesis (ii) is tested by hashing
              the tree before and after the run, which misses an edit reverted
              in between.
            </Paragraph>
          </Derivation>
          <Table
            label="Verdict cache by day"
            head={[
              "Day",
              "Passes of tree gates",
              "Repeats",
              "Served from cache",
              "Repeats served from cache, %",
            ]}
            rows={[
              ["23 Dec", "21,617", "9,433", "838", "9"],
              ["24 Dec", "40,863", "16,519", "6,514", "39"],
              ["25 Dec", "49,072", "25,592", "3,098", "12"],
              ["26 Dec", "54,484", "25,106", "6,426", "26"],
              ["27 Dec (partial)", "30,865", "15,311", "3,605", "24"],
            ]}
            caption="Table 2. Verdict reuse in the kit's own checks, 23 to 27 Dec, self-tests excluded. A repeat is a pass of a gate on a tree where that gate had already passed."
          />

          <Paragraph>
            In total 20,481 of 91,961 repeats (22%) came from the cache. Until
            26 Dec, 13:00, the key held the whole manifest with the kit&apos;s
            revision, so a new revision invalidated every entry; the formula
            above describes the key since then. The records do not attribute the
            individual misses. One changed byte in{" "}
            <MathFormula tex={String.raw`I(T)`} /> invalidates{" "}
            <MathFormula tex={String.raw`\kappa(g,T)`} /> for all{" "}
            <MathFormula tex={String.raw`g`} after="." /> A smaller input set
            per gate would admit more hits but must contain everything that{" "}
            <MathFormula tex={String.raw`g`} /> reads, dynamic imports and data
            files included; an omission yields a false pass.
          </Paragraph>
          <Paragraph>
            A second mechanism reuses whole checks, including gates that read
            history or the network: a passing receipt with the same (tree,
            manifest, tier, commit, merge base) replaces the run. It did so 217
            times from 24 to 27 Dec.
          </Paragraph>
        </ArticleSection>

        <ArticleSection heading={headings[7]}>
          <MathRow
            tex={String.raw`\begin{aligned}s&=\max\left\{1,\ \left\lfloor\min\left(\frac{U}{c},\ \frac{G(1-r)}{\mu}\right)\right\rfloor\right\},\\ w&=\lfloor U/s\rfloor,\end{aligned}`}
          >
            <Paragraph>
              Agents start builds without knowledge of one another, so heavy
              commands take a slot from a pool on their machine. A reserve{" "}
              <MathFormula tex={String.raw`r`} /> leaves{" "}
              <MathFormula tex={String.raw`U=C(1-r)`} /> cores. For measured
              demand per job of <MathFormula tex={String.raw`c`} /> cores and{" "}
              <MathFormula tex={String.raw`\mu`} /> memory, the numbers of slots
              and of parallel processes per job are
            </Paragraph>
          </MathRow>
          <Paragraph>
            unless the owner sets a lower ceiling on{" "}
            <MathFormula tex={String.raw`s`} after="." /> One further slot
            admits priority jobs. Demand is{" "}
            <MathFormula tex={String.raw`Q_{.9}`} /> over the newest 20 measured
            jobs that ran for at least 60 s, busy at least half of that time:{" "}
            <MathFormula tex={String.raw`c`} /> is taken from each job&apos;s
            CPU time over wall time (floor one core),{" "}
            <MathFormula tex={String.raw`\mu`} /> from the peak resident memory
            of its largest process. The reserve defaults to{" "}
            <MathFormula tex={String.raw`r=0.25`} after="," /> is settable per
            machine, and rises with owner activity, thermal or memory pressure,
            and battery power.
          </Paragraph>
          <Derivation question="Why does a compliant job never reduce the slot count?">
            <Paragraph>
              Fix <MathFormula tex={String.raw`r`} after="," /> let the CPU term
              bind and no ceiling apply, so that{" "}
              <MathFormula tex={String.raw`s=\lfloor U/c\rfloor\ge 1`} /> and{" "}
              <MathFormula tex={String.raw`c\le U/s`} after="." /> Since{" "}
              <MathFormula tex={String.raw`c`} /> is a nearest-rank percentile,
              at least <MathFormula tex={String.raw`\lceil 0.9k\rceil`} /> of
              the <MathFormula tex={String.raw`k`} /> values in the window are{" "}
              <MathFormula tex={String.raw`\le U/s`} after="." />
            </Paragraph>
            <Paragraph>
              A job that keeps to its <MathFormula tex={String.raw`w`} />{" "}
              processes adds a value{" "}
              <MathFormula tex={String.raw`\le w\le U/s`} /> and removes at most
              one older value. The bound on the count still holds, so the new
              percentile satisfies <MathFormula tex={String.raw`c'\le U/s`} />{" "}
              and{" "}
              <MathFormula
                tex={String.raw`\lfloor U/c'\rfloor\ge s`}
                after="."
              />{" "}
              Hence <MathFormula tex={String.raw`s`} /> is nondecreasing until
              the memory term binds, a job exceeds{" "}
              <MathFormula tex={String.raw`w`} after="," /> or{" "}
              <MathFormula tex={String.raw`r`} /> changes.
            </Paragraph>
          </Derivation>
          <Paragraph>
            A reading of the laptop on 27 Dec gave{" "}
            <MathFormula tex={String.raw`c=1.17`} /> and{" "}
            <MathFormula tex={String.raw`\mu=1.24`} /> GiB with{" "}
            <MathFormula tex={String.raw`r=0`} /> set for that machine, for
            which the formula yields 10 slots; the binding constraint was the
            owner&apos;s ceiling of 2, plus the priority slot. One reason for a
            ceiling is that the measurement sees only the job&apos;s own
            processes and misses compilation inside the Nix daemon.
          </Paragraph>
          <Paragraph>
            Each slot is a kernel file lock to which child processes inherit a
            reference {cite("flock")}. The pool unlocks it when the job ends,
            even if a child lives on. If the pool&apos;s own process is killed,
            the slot stays taken until the job and the children that hold the
            descriptor have ended, so a crash needs no timeout or cleanup.
            Waiting jobs are ordered lexicographically by class, a manual skip
            flag, length of the critical path behind them, and arrival. When a
            slot is already in use, the first waiter also samples the cores and
            starts only if enough are idle; with none in use it starts at any
            load. While a priority job holds a slot, no other waiting job
            starts. Outside load can thus slow the queue but not stop it. Short
            Python test runs that an agent starts by hand use a separate pool
            with one place per four cores, at reduced CPU priority.
          </Paragraph>
          <Figure
            label="Distribution of slot waits"
            caption="Figure 4. Empirical distribution of 1,005 slot waits on the laptop, 24 to 27 Dec. Waits below 0.01 seconds are drawn at the left edge."
          >
            <WaitFigure />
          </Figure>
          <Paragraph>
            The waits have <MathFormula tex={String.raw`Q_{.5}=3`} /> ms,{" "}
            <MathFormula tex={String.raw`Q_{.99}=72`} /> min and maximum 114
            min. Most requests find the pool idle and a minority find it
            congested, so a mean would describe neither group.
          </Paragraph>
        </ArticleSection>

        <ArticleSection heading={headings[8]}>
          <MathRow
            tex={String.raw`\begin{aligned}\sigma&=\min\left(f,\ \left\lfloor s\left(1-\frac{\ell}{C}\right)\right\rfloor\right)-q,\\ d&=\frac{\max(0,\,1-\sigma)}{s}.\end{aligned}`}
          >
            <Paragraph>
              Scheduling has two levels: placement picks a node, and the
              node&apos;s slot pool picks the time. Agents are placed over all{" "}
              <MathFormula tex={String.raw`n`} /> machines (section 11), but
              checks not yet: a check runs on the calling machine or on its one
              configured offload host, here the desktop, so the rule below
              compares two machines whatever <MathFormula tex={String.raw`n`} />{" "}
              is. With <MathFormula tex={String.raw`f`} /> of its{" "}
              <MathFormula tex={String.raw`s`} /> slots free, queue length{" "}
              <MathFormula tex={String.raw`q`} /> and load average{" "}
              <MathFormula tex={String.raw`\ell`} after="," /> a machine has
              spare capacity <MathFormula tex={String.raw`\sigma`} /> and a
              delay estimate <MathFormula tex={String.raw`d`} after="," /> in
              units of one job&apos;s duration:
            </Paragraph>
          </MathRow>
          <Paragraph>
            With <MathFormula tex={String.raw`m`} /> the median duration of the
            command&apos;s passing runs on a machine, the job goes to the
            machine with the smallest expected time{" "}
            <MathFormula tex={String.raw`m(1+d)`} after="," /> on a tie to the
            offload host. While either machine has fewer than three such runs
            among the repository&apos;s last 400, the lexicographically smallest{" "}
            <MathFormula tex={String.raw`(d,-\sigma)`} /> decides instead.
            Division by <MathFormula tex={String.raw`s`} /> accounts for the
            rate at which a queue drains:{" "}
            <MathFormula tex={String.raw`(s,\sigma)=(4,-2)`} after="," /> with{" "}
            <MathFormula tex={String.raw`d=3/4`} after="," /> precedes{" "}
            <MathFormula tex={String.raw`(2,-1)`} after="," /> with{" "}
            <MathFormula tex={String.raw`d=1`} after="." /> The term in{" "}
            <MathFormula tex={String.raw`\ell`} /> covers work outside the pool,
            which on 27 Dec drove the laptop to{" "}
            <MathFormula tex={String.raw`\ell=66`} /> while its slots were free.
            Some conditions override the rule, among them uncommitted changes
            and an unreachable host, for which the check runs on the calling
            machine.
          </Paragraph>
          <Paragraph>
            The remote run takes a slot and executes in the repository&apos;s
            own development shell on a detached worktree of the exact commit.
            Its exit status separates a finding from a failure to set up the
            run, so an unreachable desktop is not reported as a failing test.
            The receipt returns to the laptop and joins the cache.
          </Paragraph>
          <Paragraph>
            From 24 to 27 Dec, before the rule used{" "}
            <MathFormula tex={String.raw`m`} after="," /> 939 of the 1,181
            completed runs went to the desktop; of all 1,390 requests, 797 named
            it explicitly. Over the 24 h of Figure 3, the kit&apos;s test suite
            had a median of 165 s on the desktop and 753 s on the laptop. The
            core counts are equal, so the laptop&apos;s other load is the likely
            reason; the chips were not compared under equal load.
          </Paragraph>
        </ArticleSection>

        <ArticleSection heading={headings[9]}>
          <Paragraph>
            A task is described before a model is chosen: routing maps its
            difficulty and the check that would catch a wrong result to a cell
            of Table 3. A third field, the stakes, raises the independent review
            required and leaves the model unchanged. The policy names no model;
            a separate lock file maps each cell to one, so a new release changes
            data and not policy.
          </Paragraph>
          <Table
            label="Model routing"
            head={["Difficulty", "Decisive check", "Partial check", "No check"]}
            rows={[
              [
                "Lookup",
                "Haiku low → Sonnet medium",
                "Haiku low → Sonnet medium",
                "Haiku low → Sonnet medium",
              ],
              [
                "Specified: the steps are known",
                "Sonnet medium → Opus medium",
                "Sonnet medium → Opus medium",
                "Opus medium → Opus high",
              ],
              [
                "Judgment: several valid approaches",
                "Sonnet medium → Opus medium",
                "Opus medium → Opus high",
                "Opus high",
              ],
              ["Open: no known method", "Opus high", "Opus high", "Opus high"],
            ]}
            caption="Table 3. The default grid: first start and single escalation, as model and reasoning effort, in the lock reviewed on 25 Dec. The names refer to Haiku 5.5, Sonnet 5.6 and Opus 5.6. Some task types, such as reviews, have rows of their own. A cell without an arrow has no escalation."
          />

          <MathRow
            tex={String.raw`\alpha+(1-\pi)\beta<\beta\iff \pi>\alpha/\beta.`}
          >
            <Paragraph>
              A comparison of costs motivates the first column. Let a start of
              the cheaper and the stronger model cost{" "}
              <MathFormula tex={String.raw`\alpha<\beta`} after="," /> and let
              the cheaper one succeed with probability{" "}
              <MathFormula tex={String.raw`\pi`} after="." /> If the check is
              free and never accepts a wrong result, and the stronger model
              always succeeds, trying the cheaper model first pays in
              expectation:
            </Paragraph>
          </MathRow>
          <Paragraph>
            This does not derive the column: the entries were set by review, and
            no measured <MathFormula tex={String.raw`\pi`} /> supports them.
          </Paragraph>
          <Paragraph>
            Without a decisive check, a wrong result may pass unobserved and the
            comparison does not apply. Harder tasks in the other columns start
            on a stronger model, and escalation there is triggered by the event
            that the brief names, e.g. a rejection by the reviewer. It happens
            once, in a fresh session that receives the brief, the changes, the
            failure and the approaches ruled out; after it, the task is split or
            respecified.
          </Paragraph>
          <Paragraph>
            An omitted field takes its cautious value, and a hook refuses a
            start that names a model without an effort. Before that rule, 353 of
            391 starts that named a model had named no effort, by a count of 25
            Dec. For the starts it sees, the hook also records the model and
            effort and warns when they differ from the table without a stated
            reason.
          </Paragraph>
        </ArticleSection>

        <ArticleSection heading={headings[10]}>
          <Paragraph>
            The unit of parallel work is one worker with one task, one brief and
            one branch in its own worktree. The owner sets the scope; leads
            admit tasks, write briefs and verify results. One command,{" "}
            <code>kit agents</code>, starts, messages and stops every agent on
            every machine; the page uses it too. The command drives Paseo, an
            open-source service that runs agent sessions {cite("paseo")}.
            Callers of <code>kit agents</code> may crash and retry and a machine
            may be unreachable, so Table 4 states for each exchange what follows
            it, failures included: a start is idempotent, a message is delivered
            at most once, and a lease detects silence, which is not proof of a
            crash.
          </Paragraph>
          <Table
            label="Agent protocol"
            head={["Exchange", "Contents", "What follows"]}
            rows={[
              [
                "Start",
                "A launch identifier",
                "A repeated start returns the existing agent",
              ],
              [
                "Message",
                "A named sender; the acknowledgement is queued, sent, refused or unclear",
                "An unclear message is not resent automatically, because the agent may have received it",
              ],
              [
                "Request from another machine",
                "Any start, message or stop",
                "The receiving machine applies its own checks",
              ],
              [
                "Listing",
                "Each machine's agents",
                "Those of an unreachable machine are unknown, never omitted",
              ],
              [
                "Brief",
                "Objective, permitted paths, the check that decides completion, model route",
                "On failure or the event it names, one escalation; then the task is split or respecified",
              ],
              [
                "Report",
                "Fixed JSON schema: task, revision, status, a verdict with evidence per criterion of the brief, omissions, partial effects",
                "The lead confirms receipt and tests the claims against the revision",
              ],
              [
                "Question to the owner",
                "Options, a recommendation, a deadline",
                "At the deadline an ordinary question proceeds on the recommendation; a protected one, on security, money or a removal, waits; a question of unstated kind counts as protected",
              ],
              [
                "Lease",
                "15 minutes, renewed by the worker",
                "Expiry shows that a worker is silent, not that it has stopped; the lead inspects its worktree before reassigning the task",
              ],
              [
                "Stop order",
                "A file with a deadline, read before each step",
                "The worker writes a checkpoint, ends its jobs and closes",
              ],
            ]}
            caption="Table 4. Exchanges between agents, machines and the owner."
          />

          <Paragraph>
            A worker may start subagents for bounded subtasks, whose type can
            limit their tools: the type that reads web pages has no access to
            local files, and the type that reads untrusted files has no network.
          </Paragraph>
          <Paragraph>
            A machine runs at most{" "}
            <MathFormula tex={String.raw`N=\tfrac34\,G/(6\text{ GB})`} />{" "}
            agents, 8 on the laptop, 4 on the desktop, and automatic placement
            chooses the reachable machine that uses the smallest share of its{" "}
            <MathFormula tex={String.raw`N`} after="." /> More than one agent
            can run per slot because an agent mostly waits for its model.
          </Paragraph>
          <Paragraph>
            A lane, which is an agent with its worktrees, chat and notes, can
            move between the laptop and the desktop while it is idle. The move
            keeps no journal: it compares both machines, copies what differs and
            looks again, so a move that was cut short continues with the same
            command. Uncommitted changes, commits not yet pushed, a file that
            may hold a secret or a chat that both machines wrote to hold the
            lane where it is.
          </Paragraph>
          <Paragraph>
            On the page the owner messages the agents of both machines, finds
            older chats of the machine that serves it and continues an idle one
            as an agent.
          </Paragraph>
          <Paragraph>
            Three written rules keep tasks independent. A PR contains one
            concept and normally fewer than 500 changed lines, which 21 of the
            36 opened and merged on 27 Dec met. A file that many tasks would
            touch has one owner at a time. A plan with more than three workers
            is checked by a second agent before work starts.
          </Paragraph>
          <Paragraph>
            Events from all processes on a machine go to one stream of JSON
            lines of at most 4,096 bytes, each written by a single call on a
            descriptor opened for appending. POSIX makes the seek to the end and
            the write one step w.r.t. other writes {cite("posix-write")}. That a
            line is never split is an observation about the local file system,
            tested with 8,000 lines from 8 concurrent processes. The stream
            yields Figure 4, the counts of runs and, with the commit times,
            Figure 2. Table 2 reads the stored receipts, Figure 6 a calibration
            file, and Figures 3 and 7 the data of two written reports.
          </Paragraph>
        </ArticleSection>

        <ArticleSection heading={headings[11]}>
          <MathRow
            tex={String.raw`L(M\oplus\Delta_1)\wedge L(M\oplus\Delta_2)\;\not\Rightarrow\; L(M\oplus\Delta_1\oplus\Delta_2),`}
          >
            <Paragraph>
              Write <MathFormula tex={String.raw`M\oplus\Delta`} /> for the tree
              of main <MathFormula tex={String.raw`M`} /> after change{" "}
              <MathFormula tex={String.raw`\Delta`} after="." /> Passing does
              not compose:
            </Paragraph>
          </MathRow>
          <Paragraph>
            so the tree to test is the one that main will have. Main on GitHub
            is the one state that every change must pass, and work on it
            proceeds without a lock. The landing tool first prepares a change on
            its own.
          </Paragraph>
          <ol className={`list-decimal ${listClass}`}>
            <li>
              Rebase the PR onto main; refuse it if it conflicts with main or a
              queued PR, or if another open PR already holds the same patch.
            </li>
            <li>
              Run the check that the project names for this step, for the kit
              only its fast gates, on the machine chosen by the placement rule.
              Where the project uses the kit&apos;s standard check command, a
              receipt for the same tree, manifest and tier replaces the run;
              unlike in section 7 the commit may differ, since the rebase has
              just made a new one, and the train&apos;s check follows.
            </li>
            <li>
              Push the rebased branch by compare-and-swap, Git&apos;s lease,
              which refuses the update if the remote branch is not at the commit
              read earlier {cite("git-push")}, and queue the PR.
            </li>
          </ol>
          <Paragraph>
            The kit lands its queue through a merge train, a process that takes
            queued PRs in batches; another repository can run a train of its
            own.
          </Paragraph>
          <ol className={`list-decimal ${listClass}`}>
            <li>
              Stack up to five queued PRs on main, each squashed to one commit.
              A PR that conflicts only with those before it waits for a later
              batch.
            </li>
            <li>
              Run the landing check on the whole stack and on its longest
              prefixes, for the kit two at a time, until one passes:{" "}
              <MathFormula
                tex={String.raw`L(M\oplus\Delta_1\oplus\dots\oplus\Delta_j)`}
                after=","
              />{" "}
              where <MathFormula tex={String.raw`\Delta_i`} /> is the{" "}
              <MathFormula tex={String.raw`i`} />
              -th PR of the stack and <MathFormula tex={String.raw`j`} /> the
              length of the prefix.
            </li>
            <li>
              Record the intended landing on disk, move each PR&apos;s branch to
              its squashed commit, then move main to the commit that passed.
              Both pushes are compare-and-swap: if main has moved, the branches
              go back and a later batch stacks the PRs again. After a crash the
              train reads from main whether the recorded landing happened.
            </li>
          </ol>
          <Paragraph>
            A passing batch thus shares its checks among up to five changes, and
            a failure must be attributed. If the stack fails with a change and
            passes without it, and the log names a failed gate, the change
            leaves the queue with a comment. A failure that names no gate, such
            as a lost connection, blames no change; what passed lands, and the
            rest is tried again. When the first prefixes fail, a change for
            which a receipt of a full check already exists may be checked alone
            on main and land by itself.
          </Paragraph>
          <Paragraph>
            Before the merge, an agent that did not write the change reviews it
            in a fresh session from the diff and the brief&apos;s criteria and
            edits nothing; findings return to the worker, and the repaired
            commit is rechecked. For a change to the agents&apos; own standards,
            skills or worker types, the landing tool and the train also refuse
            to land without a recorded passing review of that patch. The train
            compares the gate log with that of an earlier landing and, where
            both logs exist, names on the PR the gates that are gone, no longer
            run or have fewer tests, which informs and blocks nothing.
          </Paragraph>
          <Paragraph>
            The train did not run on 27 Dec: changes landed one at a time, each
            after a full check of its own, apart from combined changes such as
            the pair in Figure 2. Of the completed landing checks that day from
            14:00 to 21:45, 58 passed with a median of 790 s and 34 failed with
            a median of 351 s; the passing runs had first waited a median of 212
            s for a slot. That day&apos;s 36 PRs took{" "}
            <MathFormula tex={String.raw`(Q_{.5},Q_{.9})=(77,229)`} /> min from
            opening to main. One passing check with its wait thus accounts for
            about a fifth of the median delay; the records do not divide the
            rest among review, repair and waiting for other changes.
          </Paragraph>
        </ArticleSection>

        <ArticleSection heading={headings[12]}>
          <Paragraph>
            The plan is a DAG of items with owners, kinds and dependencies. Each
            of 500 forecast draws gives every item a duration and list-schedules{" "}
            {cite("graham")} ready items onto the available slots, running items
            first; work by agents and the owner occupies none. The reported
            range is <MathFormula tex={String.raw`[Q_{.1},Q_{.9}]`} /> of the
            finish.
          </Paragraph>
          <MathRow
            tex={String.raw`R\sim\begin{cases}(X-t)\mid (X>t),\ X\sim\widehat F & \text{if }\widehat F(t)<1,\\ t/4 & \text{otherwise.}\end{cases}`}
          >
            <Paragraph>
              An agent or owner item that has not started draws from a
              triangular distribution over a declared low, mode and high.
              Landings resample the delays of the last 14 days, other kinds the
              successful runs among the newest 30 of that period. For an item
              that has run for a known time{" "}
              <MathFormula tex={String.raw`t`} after="," /> with{" "}
              <MathFormula tex={String.raw`\widehat F`} /> the empirical
              distribution of measured runs of its kind, the remaining time is
            </Paragraph>
          </MathRow>
          <Paragraph>
            The second case also applies when no run of the kind has been
            measured; a linked agent item then loses its declared range. Each
            run fails with the observed frequency of its kind; a failure adds a
            repair and another run, at most three times. The random seed is a
            hash of the inputs, so an estimate changes only when an input does.
          </Paragraph>
          <Figure
            label="Live map of the plan"
            caption="Figure 5. The live map of a plan on 27 Dec, redrawn from recorded data with item names replaced. Narrow screens show the six items with recorded agent answers."
          >
            <MapFigure />
          </Figure>
          <Paragraph>
            The page draws the plan as in Figure 5, with one row per open item.
            Left of the present, over the last 3 h, light columns count an
            agent&apos;s answers per 5 min, hatching marks a slot wait, and dark
            blue and red mark passed and failed checks. On the right a bar runs
            from median start to median finish (time printed beside it) and a
            thin line to <MathFormula tex={String.raw`Q_{.9}`} after="." /> In
            the full figure, the top row&apos;s darker bar lies on the median
            draw&apos;s critical path. Past the dashed line at 12 h the axis is
            compressed up to the target.
          </Paragraph>
          <Paragraph>
            These forecasts were not calibrated: of the 17 finished items, each
            scored on its last forecast before the finish, about 14 should have
            finished inside the 80% range, but 16 finished before it and one
            after.
          </Paragraph>
          <Figure
            label="Forecast ranges against the actual finish"
            caption="Figure 6. The 10th to 90th percentile range and the median for the 17 finished items, relative to the actual finish, 27 Dec. No range contains zero."
          >
            <CalibrationFigure />
          </Figure>
          <Paragraph>
            Sixteen of the 17 errors have one sign and one known cause; the
            seventeenth, a late finish, is not explained by it.{" "}
            <MathFormula tex={String.raw`R`} /> needs the elapsed time{" "}
            <MathFormula tex={String.raw`t`} after="," /> read from the process
            that performs the item, and when these ranges were recorded none of
            the 41 agent items in the plan was linked to one. Each forecast
            therefore restarted the full declared duration at the present
            moment, and the predicted finish receded as work advanced. No
            calibration of linked items has been measured.
          </Paragraph>
          <Paragraph>
            A separate study of 26 Dec asked which finish times are predictable
            at all. It scored the first forecast of each item on later days than
            those used for fitting; a hit is an error within 20 min.
          </Paragraph>
          <Figure
            label="Forecast hit rates by kind of work"
            caption="Figure 7. Share of first forecasts within 20 minutes of the finish, with 95% Wilson intervals and the number of forecasts at the right. Circles: kinds for which the study's rule gave a single finish time, which it did only while that kind's latest forecasts kept hitting. Squares: kinds for which it never did and gave only a range. The dashed line is 80%. Records up to 26 Dec, 14:36, under the landing procedure of that time; kinds specific to it are omitted."
          >
            <FinishFigure />
          </Figure>
          <Paragraph>
            Wilson intervals are a sound choice for small samples{" "}
            {cite("brown")}, apart from dips in coverage when the true
            proportion is very near 0 or 1, but assume independent trials. Items
            in one batch share causes of delay, so the intervals are too narrow.
            On the days studied, started runs and short briefs finished close to
            their forecast; build tasks, whole tasks and PRs that still awaited
            their turn did not. A log-linear model with 21 features put 67.7% of
            387 agent briefs within 20 min, below the 72.9% of an empirical rule
            over recent runs.
          </Paragraph>
        </ArticleSection>

        <ArticleSection heading={headings[13]}>
          <Paragraph>
            The design treats an agent as a capable collaborator that may be
            mistaken or misled by what it reads. Four principles follow.
          </Paragraph>
          <ul className={`list-disc ${listClass}`}>
            <li>
              Authority is separated. Agents act under an identity of their own,
              with less authority than the owner&apos;s. This is the control
              meant to hold when hooks and command rules fail.
            </li>
            <li>
              Some operations need the owner&apos;s presence. The owner&apos;s
              key is in hardware and needs a touch, and agents may not start an
              operation that uses it.
            </li>
            <li>
              Policy is installed apart from the work (rule 5). A
              repository&apos;s own instructions may add constraints to the
              installed prohibitions but not relax them.
            </li>
            <li>
              Absence of evidence is not a pass. A check that could not run is
              reported as such.
            </li>
          </ul>
        </ArticleSection>

        <ArticleSection heading={headings[14]}>
          <Paragraph>
            The measurements come from one owner, two machines and six days, and
            no comparison with the same work done without a harness exists. This
            bounds what can be claimed. Not measured are the owner&apos;s time,
            the cost in money and the rate at which defects pass every gate and
            the review.
          </Paragraph>
          <Paragraph>
            Model use is known only for worker sessions. From 22 to 24 Dec, 71
            of them read about 4.5 billion input tokens and wrote about 14
            million, while about 132 PRs merged: at most about 34 million worker
            input tokens per merged PR, with cached input counted in full.
          </Paragraph>
        </ArticleSection>

        <ArticleSection heading={headings[15]}>
          <Paragraph>
            For work on <MathFormula tex={String.raw`n`} /> projects the design
            gives agents their standards, gates and landing rules from one
            source, the kit, and runs them as a distributed system: independent
            nodes, two-level scheduling, content-addressed results and one state
            that every change must pass, main. Placement covers{" "}
            <MathFormula tex={String.raw`n`} /> machines for agents and, so far,
            one offload host for checks. What reaches main is decided by a check
            of the exact tree, and the process adds a separate review; the
            report of the agent that wrote the change decides neither.
          </Paragraph>
          <Paragraph>
            The measurements support statements about mechanisms on the recorded
            days: the desktop took most of the runs sent through the placement
            command, often because the caller named it; stored verdicts and
            receipts replaced some work; and most requests for a slot on the
            laptop started within a second, while passing landing checks on 27
            Dec first waited a median of 212 s. They do not show that the
            harness makes work faster, cheaper or more correct, and since it was
            itself the main project on those days, they say little about
            ordinary work on the others.
          </Paragraph>
          <Paragraph>
            Open are a comparison without the harness, the quantities that
            Limits lists as not measured, the success probability{" "}
            <MathFormula tex={String.raw`\pi`} /> behind the routing table, the
            causes of the remaining cache misses, the behavior of the system
            beyond two machines, and the calibration of forecasts for items
            linked to their processes.
          </Paragraph>
          <Paragraph>
            Questions? Contact me at{" "}
            <a href="mailto:mail@fiona.sm" className="link">
              mail@fiona.sm
            </a>
          </Paragraph>
          <Paragraph>-f</Paragraph>
        </ArticleSection>
      </>
    ),
  })

  return <div className="contents [&_article_code]:italic">{article}</div>
}
