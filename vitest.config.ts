import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

const root = fileURLToPath(new URL("./", import.meta.url))

export default defineConfig({
    resolve: {
        alias: [
            { find: /^@\//, replacement: root },
            // `server-only` throws outside a React Server environment; stub it as an empty module.
            { find: /^server-only$/, replacement: fileURLToPath(new URL("./tests/stubs/server-only.ts", import.meta.url)) },
        ],
    },
    // Pin the root with a canonical drive-letter case; a lowercase "c:" cwd (Git Bash) makes vitest load itself twice.
    root,
    test: {
        environment: "node",
        include: ["**/*.test.ts", "**/*.test.tsx"],
        exclude: ["node_modules/**", ".next/**"],
        setupFiles: ["./tests/setup.ts"],
        restoreMocks: false,
        clearMocks: true,
    },
})
