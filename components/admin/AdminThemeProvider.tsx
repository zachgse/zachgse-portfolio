"use client"

import { ThemeProvider } from "next-themes"

const AdminThemeProvider = ({ nonce, children }: { nonce?: string; children: React.ReactNode }) => (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem nonce={nonce}>
        {children}
    </ThemeProvider>
)

export default AdminThemeProvider
