"use client"
import { ChatWidget } from "@/components/reusable/Chat";
import { MessageCircleMore } from "lucide-react";
import dynamic from "next/dynamic";
import React from "react";

// The chat body (and react-hook-form) is only downloaded the first time the chat is opened.
const ChatbotPanel = dynamic(() => import("@/components/features/ChatbotPanel"), {
    ssr: false,
    loading: () => (
        <div className="flex-1 flex flex-col justify-center items-center text-gray-500 text-sm">Loading ...</div>
    ),
});

const Chatbot = () => {
    const [loaded,setLoaded] = React.useState<boolean>(false);
    const [error,setError] = React.useState<boolean>(false);
    const [canClear,setCanClear] = React.useState<boolean>(false);
    const [session,setSession] = React.useState<number>(0);

    return (
        <ChatWidget
            title="Portfolio Assistant"
            clearDisabled={!canClear}
            onClear={() => {
                setSession(s=>s+1);
                setError(false);
            }}
            icon={<MessageCircleMore />}
            footer={error ? undefined : "AI-powered chatbot with Google Gemini"}
            onOpenChange={(open) => { if (open) setLoaded(true) }}
        >
            {loaded && <ChatbotPanel key={session} onError={() => setError(true)} onCanClearChange={setCanClear}/>}
        </ChatWidget>
    )
}

export default Chatbot;
