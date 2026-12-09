import { errorMessage } from "@/lib/error-message"
import { buildCv, cvPdfPath, stampLabel } from "@/lib/publish/cv-build"

try {
  const { stamp } = await buildCv(process.cwd())
  process.stdout.write(`${cvPdfPath} ${stampLabel(stamp)}\n`)
} catch (error) {
  process.stderr.write(`${errorMessage(error)}\n`)
  process.exit(1)
}
