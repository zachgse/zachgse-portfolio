"use client"

import { useState, useTransition } from "react"
import clsx from "clsx"
import { Bot, RefreshCw } from "lucide-react"
import Card from "@/components/reusable/Card"
import { Button } from "@/components/ui/button"
import { resyncChatbot, type ResyncResult } from "@/app/admin/(dashboard)/resync-actions"

const describe = (result: ResyncResult): { text: string; isError: boolean } => {
    if (!result.ok) return { text: result.error, isError: true }
    const { upserted, deleted, failed } = result
    if (upserted === 0 && deleted === 0 && failed === 0) return { text: "Already up to date.", isError: false }
    return { text: `${upserted} updated, ${deleted} removed, ${failed} failed.`, isError: failed > 0 }
}

const ResyncChatbot = () => {
    const [pending, startTransition] = useTransition()
    const [result, setResult] = useState<ResyncResult | null>(null)

    const resync = () => {
        setResult(null)
        startTransition(async () => {
            try {
                setResult(await resyncChatbot())
            } catch {
                setResult({ ok: false, error: "Could not reach the server. Please try again." })
            }
        })
    }

    const status = pending
        ? { text: "Resyncing… this can take up to a minute.", isError: false }
        : result && describe(result)

    return (
        <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
                <div className="flex items-center gap-2">
                    <Bot size={20} />
                    <h2 className="font-bold text-2xl">Chatbot</h2>
                </div>
                <p className="mt-1 text-sm opacity-70">
                    The chatbot&apos;s knowledge updates after content changes. Resync to rebuild it now.
                </p>
                <p
                    role="status"
                    className={clsx(
                        "text-sm",
                        status && "mt-1",
                        status?.isError ? "text-red-600 dark:text-red-400" : "text-gray-600 dark:text-gray-300",
                    )}
                >
                    {status?.text}
                </p>
            </div>
            <Button
                type="button"
                variant="outline"
                size="lg"
                className="self-start sm:self-auto dark:hover:bg-white/10"
                onClick={resync}
                disabled={pending}
                aria-busy={pending}
            >
                <RefreshCw className={clsx(pending && "animate-spin motion-reduce:animate-none")} />
                Resync chatbot
            </Button>
        </Card>
    )
}

export default ResyncChatbot
