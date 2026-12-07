import React, { useState, useEffect } from "react";
import {
  Bot,
  X,
  Send,
  Sparkles,
  ShieldAlert,
  User,
  MessageSquare,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { useApp } from "../../context/AppState";
import { AIChatMessage } from "../../types";
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import { authedFetch } from "../../utils/authedFetch";
import { SimpleMarkdown } from "../common/SimpleMarkdown";

export const AIGuardianDrawer: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  const { t } = useTranslation();
  const { userProfile, effectiveUserName, telemetry, isProfileLoading, sosRecipientCount } = useApp();
  const guardianCount = sosRecipientCount;

  const [messages, setMessages] = useState<AIChatMessage[]>([]);

  useEffect(() => {
    if (isOpen && !isProfileLoading && messages.length === 0) {
      setMessages([
        {
          id: "msg_1",
          role: "assistant",
          content: effectiveUserName ? t("aiDrawer.initialGreeting", { name: effectiveUserName }) : t("aiDrawer.initialGreetingNeutral"),
          timestamp: t("aiDrawer.justNow"),
        },
      ]);
    }
  }, [isOpen, isProfileLoading, effectiveUserName, messages.length]);

  useEffect(() => {
    const handleLangChange = () => {
      setMessages((prev) => {
        if (prev.length === 1 && prev[0].role === "assistant") {
          return [
            {
              ...prev[0],
              content: effectiveUserName ? t("aiDrawer.initialGreeting", { name: effectiveUserName }) : t("aiDrawer.initialGreetingNeutral"),
            },
          ];
        }
        return prev;
      });
    };
    i18n.on('languageChanged', handleLangChange);
    return () => {
      i18n.off('languageChanged', handleLangChange);
    };
  }, [effectiveUserName, t]);

  const [inputPrompt, setInputPrompt] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  // AI chat is gated on per-user consent. If the user declined during signup,
  // every chat send is short-circuited with an inline explanation message —
  // no request reaches Gemini.
  const aiChatEnabled = userProfile.consentPreferences?.shareAiConversations !== false;

  const handleSend = async (textToSend?: string) => {
    const prompt = textToSend || inputPrompt;
    if (!prompt.trim() || loading) return;

    if (!aiChatEnabled) {
      const blockedMsg: AIChatMessage = {
        id: "ai_blocked_" + Date.now().toString(36),
        role: "assistant",
        content:
          t("aiDrawer.chatDisabledMessage"),
        timestamp: t("aiDrawer.justNow"),
      };
      setMessages((prev) => [...prev, blockedMsg]);
      setInputPrompt("");
      return;
    }

    const userMsg: AIChatMessage = {
      id: "usr_" + Date.now().toString(36),
      role: "user",
      content: prompt,
      timestamp: t("aiDrawer.justNow"),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputPrompt("");
    setLoading(true);

    try {
      const res = await authedFetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, userMsg],
          userRole: userProfile.role,
          userName: userProfile.name,
          guardianCount,
          context: {
            battery: telemetry.batteryLevel,
            location: telemetry.lastLocationName,
            address: telemetry.currentAddress,
            cityState: telemetry.cityState,
            isNight: telemetry.isNightTime,
            lat: telemetry.currentLat,
            lng: telemetry.currentLng,
            guardianCount,
          },
          language: i18n.language,
        }),
      });

      if (res.ok) {
        let data: { reply?: string };
        try {
          const responseData: unknown = await res.json();
          if (!responseData || typeof responseData !== "object" || Array.isArray(responseData)) {
            throw new Error("Chat response was not a JSON object.");
          }
          data = {
            reply: "reply" in responseData && typeof responseData.reply === "string"
              ? responseData.reply
              : undefined,
          };
        } catch (error) {
          console.error("AI Chat response parse error:", error);
          const invalidResponseMsg: AIChatMessage = {
            id: "ai_err_" + Date.now().toString(36),
            role: "assistant",
            content: t("aiAgents.chatResponseFailed", { status: res.status }),
            timestamp: t("aiDrawer.justNow"),
          };
          setMessages((prev) => [...prev, invalidResponseMsg]);
          return;
        }
        const aiMsg: AIChatMessage = {
          id: "ai_" + Date.now().toString(36),
          role: "assistant",
          content: data.reply || t("aiDrawer.defaultReply"),
          timestamp: t("aiDrawer.justNow"),
        };
        setMessages((prev) => [...prev, aiMsg]);
      } else {
        let errData: any = {};
        try { errData = await res.json(); } catch {}
        const isDailyLimit = res.status === 429 && errData.code === "AI_DAILY_LIMIT";
        const isBusyOrLimited =
          [408, 429, 502, 503, 504].includes(res.status) ||
          errData.code === "AI_BUSY";
        const content = isDailyLimit
          ? t("aiAgents.dailyLimitChat")
          : isBusyOrLimited
            ? t("aiAgents.busyChat")
            : t("aiAgents.chatRequestFailed", { status: res.status });
        const errChatMsg: AIChatMessage = {
          id: "ai_err_" + Date.now().toString(36),
          role: "assistant",
          content,
          timestamp: t("aiDrawer.justNow"),
        };
        setMessages((prev) => [...prev, errChatMsg]);
        return;
      }
    } catch (err) {
      console.error("AI Chat Error:", err);
      const fallbackMsg: AIChatMessage = {
        id: "ai_err_" + Date.now().toString(36),
        role: "assistant",
        content: t("aiAgents.chatConnectionFailed"),
        timestamp: t("aiDrawer.justNow"),
      };
      setMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    t("aiDrawer.prompts.route"),
    t("aiDrawer.prompts.unsafe"),
    t("aiDrawer.prompts.silentSos"),
    t("aiDrawer.prompts.policy"),
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-primary/40 dark:bg-slate-950/70 backdrop-blur-sm">
      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-surface dark:bg-surface border-l border-default dark:border-default text-primary dark:text-on-surface shadow-2xl flex flex-col justify-between">
          
          {/* Drawer Header */}
          <div className="p-4 border-b border-default dark:border-default flex items-center justify-between bg-blue-50 dark:bg-blue-950">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-800 border border-default flex items-center justify-center text-accent">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm tracking-tight text-on-surface flex items-center gap-1.5">
                  {t("aiDrawer.title")}
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-blue-100 dark:bg-blue-800 text-muted border border-default">
                    Gemini 3.6
                  </span>
                </h3>
                <p className="text-[10px] text-muted">{t("aiDrawer.subtitle")}</p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-muted hover:text-primary dark:text-muted dark:hover:text-on-surface rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages Body */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3.5 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-2.5 ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {m.role === "assistant" && (
                  <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center text-on-accent shrink-0 mt-0.5 shadow">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] p-3.5 rounded-xl leading-relaxed text-start ${
                    m.role === "user"
                      ? "bg-blue-100 dark:bg-blue-900 text-on-surface dark:text-on-surface rounded-tr-none font-medium border border-blue-200 dark:border-blue-800"
                      : "bg-blue-50 dark:bg-blue-950 text-primary dark:text-on-surface border border-blue-100 dark:border-blue-900 rounded-tl-none"
                  }`}
                  dir="auto"
                  style={{ textAlign: "start" }}
                >
                  {m.role === "assistant" ? (
                    <div dir="auto" className="text-start" style={{ textAlign: "start" }}>
                      <SimpleMarkdown content={m.content} />
                    </div>
                  ) : (
                    <p className="text-start" dir="auto" style={{ textAlign: "start" }}>{m.content}</p>
                  )}
                </div>

                {m.role === "user" && (
                  <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-800 flex items-center justify-center text-muted shrink-0 mt-0.5 border border-default">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center space-x-2 text-muted text-xs py-2">
                <RefreshCw className="w-4 h-4 animate-spin text-accent" />
                <span>{t("aiDrawer.analyzing")}</span>
              </div>
            )}
          </div>

          {/* Quick Prompts Bar */}
          <div className="p-3 border-t border-default dark:border-default bg-blue-50 dark:bg-blue-950">
            <span className="text-[10px] font-bold text-muted uppercase tracking-wider block mb-1.5">
              {t("aiDrawer.suggestedQueries")}:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {quickPrompts.map((qp, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(qp)}
                  className="px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-800 hover:border-accent/50 text-blue-700 dark:text-blue-200 hover:text-on-surface text-[10px] font-semibold border border-blue-200 dark:border-blue-700 transition"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>

          {/* Input Box */}
          <div className="p-4 border-t border-default dark:border-default bg-blue-50 dark:bg-blue-950">
            {!aiChatEnabled && (
              <div className="mb-2 px-3 py-2 rounded-xl bg-amber-950/40 border border-amber-700/50 text-amber-200 text-[10px] leading-snug">
                {t("aiDrawer.chatDisabledShort")}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center space-x-2"
            >
              <input
                type="text"
                dir="auto"
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                disabled={!aiChatEnabled}
                placeholder={aiChatEnabled ? t("aiDrawer.inputPlaceholder") : t("aiDrawer.disabledPlaceholder")}
                className="flex-1 px-3.5 py-2.5 text-start bg-surface dark:bg-surface border border-default dark:border-default rounded-xl text-xs text-primary dark:text-on-surface placeholder-muted dark:placeholder-muted focus:outline-none focus:border-accent disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={loading || !inputPrompt.trim() || !aiChatEnabled}
                className="p-2.5 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-40 text-on-accent shadow transition"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>

        </div>
      </div>
    </div>
  );
};
