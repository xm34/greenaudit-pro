import React from "react";
import ReactMarkdown from "react-markdown";

export default function ChatMessage({ message }) {
  const isUser = message.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm leading-relaxed ${
        isUser ? "bg-slate-800 text-white" : "bg-white border border-slate-200"
      }`}>
        {message.content && (
          isUser ? (
            <p>{message.content}</p>
          ) : (
            <ReactMarkdown className="prose prose-sm prose-slate max-w-none">
              {message.content}
            </ReactMarkdown>
          )
        )}
      </div>
    </div>
  );
}