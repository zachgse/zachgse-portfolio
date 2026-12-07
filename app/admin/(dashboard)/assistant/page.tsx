import type { Metadata } from "next"
import AssistantChat from "@/components/admin/AssistantChat"

export const metadata: Metadata = { title: "Assistant" }

const AssistantPage = () => (
    <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Assistant</h1>
        <AssistantChat />
    </div>
)

export default AssistantPage
