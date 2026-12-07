import { vi } from "vitest"

/** Thenable, chainable stand-in for a drizzle query builder. Every method returns the same builder. */
export function makeChain(result: unknown) {
    const calls: Record<string, unknown[][]> = {}
    const chain: Record<string, unknown> = {}
    const methods = ["select", "from", "where", "orderBy", "$dynamic", "limit", "offset", "values", "returning", "set", "insert", "update"]
    for (const m of methods) {
        chain[m] = vi.fn((...args: unknown[]) => {
            ;(calls[m] ??= []).push(args)
            return chain
        })
    }
    chain.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
        (result instanceof Error ? Promise.reject(result) : Promise.resolve(result)).then(resolve, reject)
    return { chain: chain as Record<string, ReturnType<typeof vi.fn>> & { then: unknown }, calls }
}

export const req = (url: string, init: RequestInit & { headers?: Record<string, string> } = {}) =>
    new Request(url, init)

export const validProject = {
    name: "My Project",
    slug: "my-project",
    description: "A description",
    developed_at: "2025-01-31",
}
export const validCert = {
    title: "Cert",
    issuer: "Issuer",
    url: "https://example.com/c",
    icon: "/assets/img/i.png",
    image: "https://example.com/i.png",
    achieved_at: "2024-12-01",
}
