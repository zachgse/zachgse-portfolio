"use client"

import { useTheme } from "next-themes"
import { useSyncExternalStore } from "react"

const subscribe = () => () => {}

const ThemeToggle = () => {
    const { resolvedTheme, setTheme } = useTheme()
    const mounted = useSyncExternalStore(subscribe, () => true, () => false)
    const dark = mounted && resolvedTheme === "dark"

    return (
        <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setTheme(dark ? "light" : "dark")}
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
        >
            {dark ? "Light" : "Dark"}
        </button>
    )
}

export default ThemeToggle
