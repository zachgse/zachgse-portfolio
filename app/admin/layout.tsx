import type { Metadata } from "next"

export const metadata: Metadata = {
    title: {
        template: "Zach Estrella | Admin | %s",
        default: "Zach Estrella | Admin",
    },
    robots: { index: false, follow: false },
}

const AdminLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => (
    <div className="mx-auto w-full max-w-5xl">{children}</div>
)

export default AdminLayout
