import React, { useEffect, useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ChatMessage from "../components/agent/ChatMessage";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function EnergyAssistant() {
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);
  const unsubscribeRef = useRef(null);

  useEffect(() => {
    const init = async () => {
      // Reuse last conversation if exists, otherwise create a new one
      const existing = await base44.agents.listConversations({ agent_name: "energy_expert" });
      const conv = existing?.[0] || await base44.agents.createConversation({
        agent_name: "energy_expert",
        metadata: { name: "Energy Assistant" },
      });
      setConversation(conv);
      setMessages(conv.messages || []);

      // (Re)subscribe
      if (unsubscribeRef.current) unsubscribeRef.current();
      unsubscribeRef.current = base44.agents.subscribeToConversation(conv.id, (data) => {
        setMessages(data.messages || []);
        // Auto-scroll
        setTimeout(() => {
          scrollRef.current?.scrollIntoView({ behavior: "smooth" });
        }, 50);
      });
    };

    init();
    return () => { if (unsubscribeRef.current) unsubscribeRef.current(); };
  }, []);

  const sendMessage = async () => {
    if (!input.trim() || !conversation) return;
    setSending(true);
    await base44.agents.addMessage(conversation, { role: "user", content: input.trim() });
    setInput("");
    setSending(false);
  };

  const clearChat = async () => {
    if (unsubscribeRef.current) unsubscribeRef.current();
    const newConv = await base44.agents.createConversation({
      agent_name: "energy_expert",
      metadata: { name: "Energy Assistant" },
    });
    setConversation(newConv);
    setMessages([]);
    unsubscribeRef.current = base44.agents.subscribeToConversation(newConv.id, (data) => {
      setMessages(data.messages || []);
      setTimeout(() => {
        scrollRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 50);
    });
  };

  const whatsappUrl = base44.agents.getWhatsAppConnectURL("energy_expert");

  return (
    <div className="p-4 md:p-6">
      <div className="max-w-4xl mx-auto">
        <Card className="shadow-md">
          <CardHeader className="border-b">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xl font-bold">Energy Assistant</CardTitle>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={clearChat}>Clear Chat</Button>
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">
                  Use on WhatsApp
                </a>
              </div>
            </div>
            <p className="text-sm text-slate-500 mt-2">
              Ask anything about energy use, ECMs, HVAC, lighting, envelope, codes, or how to navigate this app (e.g., “Where do I add a new audit?”).
            </p>
          </CardHeader>
          <CardContent className="space-y-4 h-[65vh] overflow-auto bg-slate-50">
            {messages.map((m, i) => (
              <ChatMessage key={i} message={m} />
            ))}
            <div ref={scrollRef} />
          </CardContent>
          <CardFooter className="gap-2">
            <Input
              placeholder="Type your question..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') sendMessage(); }}
            />
            <Button onClick={sendMessage} disabled={sending || !input.trim()}>
              {sending ? "Sending..." : "Send"}
            </Button>
          </CardFooter>
        </Card>
        <div className="text-xs text-slate-500 mt-3">
          Tips: Create a new project in New Audit, run deeper analysis in Measurement Verification, or view reports in Reports.
        </div>
      </div>
    </div>
  );
}