"use client"
import { formatMessage } from "@/utils/helper";
import { Chat } from "@/utils/types";
import { ChatBubble, ChatInput, ChatMessages, ChatTyping, ChatWidget } from "@/components/reusable/Chat";
import { MessageCircleMore } from "lucide-react";
import React from "react";
import { SubmitHandler, useForm } from "react-hook-form";

type Inputs = {
    message: string
}

const Chatbot = () => {
    const [history,setHistory] = React.useState<Chat[]>([
        {role:"model",message:"Hello this is Zach Estrella. Ask your inquiries here regarding my portfolio."}
    ]);
    const {
        reset,
        handleSubmit,
        register,
        formState:{errors}
    } = useForm<Inputs>();
    const [loading,setLoading] = React.useState<boolean>(false);
    const [error,setError] = React.useState<boolean>(false);

    const onSubmit:SubmitHandler<Inputs> = async(data) => {
        reset();
        const newMessage = formatMessage({role:"user",message:data.message});
        setHistory(prev=>[...prev,newMessage]);
        try {
            setLoading(true);
            const response = await fetch("/api/google",{
                method:"POST",
                body:JSON.stringify(data.message)
            });
            if (!response.ok) setError(true);
            const result = await response.json();
            const modelMessage = formatMessage({role:"model",message:result.message});
            setHistory(prev=>[...prev,modelMessage]);
        } catch (error) {
            console.error(error);
            setError(true);
        } finally {
            setLoading(false);
        }
    }

    return (
        <ChatWidget
            label="chat"
            icon={<MessageCircleMore />}
            footer={error ? undefined : "AI-powered chatbot with Google Gemini"}
        >
            {error ? (
                <div className="flex-1 flex flex-col justify-center items-center text-gray-500 text-sm">
                    Something went wrong ...
                </div>
            ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col gap-2">
                    <ChatMessages>
                        {history.map((chat, index) => (
                            <ChatBubble key={index} role={chat.role}>{chat.message}</ChatBubble>
                        ))}
                        {loading && <ChatTyping />}
                    </ChatMessages>
                    <ChatInput
                        {...register("message", {required:"A message is required"})}
                        aria-label="Message"
                        invalid={!!errors.message}
                    />
                </form>
            )}
        </ChatWidget>
    )
}

export default Chatbot;
