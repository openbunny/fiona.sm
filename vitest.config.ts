import path from "node:path"
import { defineConfig } from "vitest/config"

const buildOutputTests = "tests/unit/*.build-output.test.ts"
const integrationTests = [
  "lib/pqc/*.integration.test.ts",
  "tests/unit/*.integration.test.ts",
]

const commonExclude = [
  "**/node_modules/**",
  "**/.git/**",
  "**/*.config.{ts,mts,mjs,js}",
  ".next/**",
  "out/**",
  ".wrangler/**",
  "coverage/**",
  "next-env.d.ts",
  "**/*.d.ts",
  "e2e/**",
  ".claude/worktrees/**",
]

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  test: {
    environment: "node",
    globals: false,
    restoreMocks: true,
    setupFiles: ["./test/node-realm-globals.ts", "./test/setup.ts"],
    coverage: {
      provider: "v8",
      reportsDirectory: "coverage",
      reporter: ["text", "html", "lcov"],
      include: [
        "app/**/*.{ts,tsx}",
        "cli/**/*.ts",
        "components/**/*.{ts,tsx}",
        "lib/**/*.{ts,tsx}",
        "scripts/**/*.ts",
      ],
      exclude: [
        ...commonExclude,
        "scripts/verify-asc.ts",
        "scripts/build-favicons.ts",
        "scripts/canary-renewal-check.ts",
        "scripts/check-pinned-deps.ts",
        "app/layout.tsx",
        "app/fonts.ts",
      ],
      thresholds: {
        statements: 93,
        branches: 85,
        functions: 94,
        lines: 93,
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["**/*.{test,spec}.{ts,tsx}"],
          exclude: [...commonExclude, buildOutputTests, ...integrationTests],
        },
      },
      {
        extends: true,
        test: {
          name: "build-output",
          include: [buildOutputTests],
          exclude: commonExclude,
        },
      },
      ...(process.env["PQC_INTEGRATION"] === "1"
        ? [
            {
              extends: true,
              test: {
                name: "pqc-integration",
                include: integrationTests,
                exclude: commonExclude,
                testTimeout: 300_000,
              },
            },
          ]
        : []),
    ],
  },
})
