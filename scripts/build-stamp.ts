import { buildStampPath, writeBuildStamp } from "@/lib/build/build-stamp"

const { digest } = writeBuildStamp(process.cwd())
process.stdout.write(`${buildStampPath} ${digest}\n`)
