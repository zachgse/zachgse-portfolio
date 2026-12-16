"use client"
import { formatMessage } from "@/utils/helper";
import { Chat } from "@/utils/types";
import { ChatBubble, ChatInput, ChatMessages, ChatSuggestions, ChatTyping } from "@/components/reusable/Chat";
import React from "react";
import { SubmitHandler, useForm, useWatch } from "react-hook-form";

const SUGGESTIONS = [
    "What projects have you built?",
    "What's your work experience?",
    "What certifications do you have?",
    "How can I contact you?",
]

type Inputs = {
    message: string
}

// Chat body of the public Chatbot. Loaded lazily on first open so react-hook-form stays out of the initial bundle.
type ChatbotPanelProps = {
    onError: () => void
    onCanClearChange: (canClear: boolean) => void
}

const ChatbotPanel = ({ onError, onCanClearChange }: ChatbotPanelProps) => {
    const [history,setHistory] = React.useState<Chat[]>([
        {role:"model",message:"Hello this is Zach Estrella. Ask your inquiries here regarding my portfolio."}
    ]);
    const {
        reset,
        handleSubmit,
        register,
        control,
        formState:{errors}
    } = useForm<Inputs>();
    const draft = useWatch({control, name:"message"});
    const [loading,setLoading] = React.useState<boolean>(false);
    const [error,setError] = React.useState<boolean>(false);

    const canClear = !loading && (history.length > 1 || error);
    React.useEffect(() => {
        onCanClearChange(canClear);
    }, [canClear, onCanClearChange]);

    const fail = () => {
        setError(true);
        onError();
    }

    const onSubmit:SubmitHandler<Inputs> = async(data) => {
        if (loading) return;
        reset();
        const newMessage = formatMessage({role:"user",message:data.message});
        setHistory(prev=>[...prev,newMessage]);
        try {
            setLoading(true);
            const response = await fetch("/api/google",{
                method:"POST",
                body:JSON.stringify(data.message)
            });
            if (!response.ok) {
                fail();
                return;
            }
            const result = await response.json();
            const modelMessage = formatMessage({role:"model",message:result.message});
            setHistory(prev=>[...prev,modelMessage]);
        } catch (error) {
            console.error(error);
            fail();
        } finally {
            setLoading(false);
        }
    }

    if (error) {
        return (
            <div className="flex-1 flex flex-col justify-center items-center text-gray-500 text-sm">
                Something went wrong ...
            </div>
        )
    }

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
            <ChatMessages>
                {history.map((chat, index) => (
                    <ChatBubble key={index} role={chat.role}>{chat.message}</ChatBubble>
                ))}
                {history.length === 1 && (
                    <ChatSuggestions items={SUGGESTIONS} onSelect={(message) => void onSubmit({message})} />
                )}
                {loading && <ChatTyping />}
            </ChatMessages>
            <ChatInput
                {...register("message", {required:"A message is required"})}
                aria-label="Message"
                placeholder="Ask about my work or projects"
                sendDisabled={loading || !draft?.trim()}
                invalid={!!errors.message}
            />
        </form>
    )
}

export default ChatbotPanel;
