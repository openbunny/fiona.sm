import { loadAnchor, loadRoot } from "@/lib/pqc/anchor"
import { sopChecker } from "@/lib/pqc/checker"
import { awaitRelease, verifyRelease } from "@/lib/pqc/release"
import { localSite } from "@/lib/pqc/site"

const pin = loadAnchor()
const root = loadRoot()
const expected = localSite("out")
const checker = sopChecker()
const deadline = AbortSignal.timeout(300_000)
const result = await awaitRelease(() =>
  verifyRelease({
    expected,
    root,
    pin,
    checker,
    now: new Date(),
    request: (path, accept) =>
      fetch(new URL(path, pin.policy.origin), {
        headers: { accept, "cache-control": "no-cache" },
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.any([deadline, AbortSignal.timeout(15_000)]),
      }),
  })
)
process.stdout.write(`${JSON.stringify(result)}\n`)
