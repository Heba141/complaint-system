"use client";

import React, { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { API_URL, api, getSession } from "../lib/api";

interface ChatMessage {
  id?: number;
  complaintId: number;
  senderId?: number;
  senderRole: "ADMIN" | "STUDENT";
  content: string;
  createdAt?: string;
}

interface LiveChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticketId: number | null;
  referenceCode?: string;
  participantName?: string;
  currentRole: "ADMIN" | "STUDENT";
}

export default function LiveChatModal({
  isOpen,
  onClose,
  ticketId,
  referenceCode,
  participantName = "الطالب",
  currentRole,
}: LiveChatModalProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!isOpen || !ticketId) return;

    const token = getSession()?.token || "";

    const fetchHistory = async () => {
      setLoading(true);
      try {
        const data = await api<ChatMessage[] | { messages: ChatMessage[] }>(
          `/api/complaints/${ticketId}/messages`
        );
        setMessages(Array.isArray(data) ? data : data.messages || []);
      } catch (err) {
        console.error("Failed to fetch chat history:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();

    const socket = io(API_URL, {
      auth: { token },
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("join_chat", { complaintId: ticketId });
    });

    socket.on("receive_message", (incoming: ChatMessage) => {
      if (Number(incoming.complaintId) === Number(ticketId)) {
        setMessages((prev) => [...prev, incoming]);
      }
    });

    return () => {
      socket.emit("leave_chat", { complaintId: ticketId });
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isOpen, ticketId]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const content = inputValue.trim();
    if (!content || !ticketId || !socketRef.current) return;

    socketRef.current.emit("send_message", {
      complaintId: ticketId,
      content,
      senderRole: currentRole,
    });

    setInputValue("");
  };

  if (!isOpen || !ticketId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        dir="ltr"
        onClick={(e) => e.stopPropagation()}
        className="flex h-[630px] w-full max-w-[400px] flex-col overflow-hidden rounded-[28px] border border-neutral-800 bg-[#000000] text-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-900 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-200 text-neutral-700">
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
                  <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
                </svg>
              </div>
              <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-black bg-[#22c55e]" />
            </div>
            <div className="text-left">
              <div className="text-sm font-semibold leading-tight text-white">
                {participantName}
              </div>
              <div className="text-[11px] text-neutral-400">
                {referenceCode ? `Ticket #${referenceCode}` : "Active now"} •{" "}
                <span className="text-indigo-400">
                  {currentRole === "ADMIN" ? "وضع المشرف (Admin)" : "وضع الطالب (Student)"}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-900 text-neutral-400 transition hover:bg-neutral-800 hover:text-white"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-4">
          <div className="mb-3 flex flex-col items-center">
            <span className="rounded-full bg-[#262626] px-4 py-1 text-[11px] font-bold tracking-wider text-white uppercase">
              {referenceCode ? `TICKET #${referenceCode}` : `TICKET #${ticketId}`}
            </span>
            <span className="mt-2 text-[11px] text-neutral-500">
              {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs text-neutral-500">
              Loading conversation...
            </div>
          ) : messages.length === 0 ? (
            <div className="py-10 text-center text-xs text-neutral-500">
              No messages yet. Send a message below to start chatting.
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isAdminMsg = String(msg.senderRole).toUpperCase() === "ADMIN";
              const isMine = (isAdminMsg && currentRole === "ADMIN") || (!isAdminMsg && currentRole === "STUDENT");
              const nextMsg = messages[idx + 1];
              const isLastInGroup = !nextMsg || nextMsg.senderRole !== msg.senderRole;

              const gradientBg =
                idx % 3 === 0
                  ? "bg-gradient-to-r from-[#7c3aed] to-[#6366f1]"
                  : idx % 3 === 1
                  ? "bg-gradient-to-r from-[#5b46f6] to-[#3b82f6]"
                  : "bg-gradient-to-r from-[#3b82f6] to-[#1d6ff2]";

              if (isMine) {
                return (
                  <div key={msg.id || idx} className="flex flex-col items-end gap-0.5">
                    <span className="mr-1 text-[10px] font-semibold text-indigo-300">
                      {isAdminMsg ? "🛡️ المشرف (Admin)" : "🎓 الطالب (Student)"}
                    </span>
                    <div
                      dir="auto"
                      className={`max-w-[74%] px-4 py-2.5 text-[14px] leading-snug text-white shadow-sm ${gradientBg} ${
                        isLastInGroup ? "rounded-[22px] rounded-br-[6px]" : "rounded-[22px]"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id || idx} className="flex flex-col items-start gap-0.5">
                  <span className="ml-9 text-[10px] font-semibold text-neutral-400">
                    {isAdminMsg ? "🛡️ المشرف (Admin)" : `🎓 ${participantName}`}
                  </span>
                  <div className="flex items-end justify-start gap-2">
                    <div className="w-7 shrink-0">
                      {isLastInGroup && (
                        <div className="relative h-7 w-7">
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-200 text-neutral-700">
                            <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                              <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
                            </svg>
                          </div>
                          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-[1.5px] border-black bg-[#22c55e]" />
                        </div>
                      )}
                    </div>
                    <div
                      dir="auto"
                      className={`max-w-[74%] bg-[#262626] px-4 py-2.5 text-[14px] leading-snug text-white ${
                        isLastInGroup ? "rounded-[22px] rounded-bl-[6px]" : "rounded-[22px]"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <form onSubmit={handleSend} className="border-t border-neutral-900 bg-black px-3 py-3">
          <div className="flex items-center rounded-full border border-neutral-800 bg-[#121212] px-4 py-1.5">
            <input
              type="text"
              dir="auto"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Message..."
              className="flex-1 bg-transparent text-sm text-white placeholder-neutral-500 outline-none"
            />
            {inputValue.trim() && (
              <button
                type="submit"
                className="ml-2 text-sm font-semibold text-[#3b82f6] transition hover:text-[#60a5fa]"
              >
                Send
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
