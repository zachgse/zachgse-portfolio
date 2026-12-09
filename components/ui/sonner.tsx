"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { useTheme } from "next-themes"
// Static import on purpose: sonner also injects these styles at runtime with a <style> tag that
// has no nonce, and the admin's nonce CSP (proxy.ts) blocks it. A bundled stylesheet is 'self'.
import "sonner/dist/styles.css"

const Toaster = ({ ...props }: ToasterProps) => {
    const { theme = "system" } = useTheme()

    return (
        <Sonner
            theme={theme as ToasterProps["theme"]}
            richColors
            className="toaster group"
            style={
                {
                    "--normal-bg": "var(--ui-popover)",
                    "--normal-text": "var(--ui-popover-foreground)",
                    "--normal-border": "var(--ui-border)",
                } as React.CSSProperties
            }
            {...props}
        />
    )
}

export { Toaster }
