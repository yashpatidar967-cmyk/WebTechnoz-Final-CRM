import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  Bot,
  User,
  Copy,
  Check,
  RotateCcw,
  Minimize2,
  Maximize2,
  AlertCircle,
  HelpCircle,
  Clock,
  ArrowRight
} from 'lucide-react';
import { Client, ClientService, Invoice, Prospect } from '../../types';
import { calculateDaysRemaining, formatCurrency } from '../../utils/formatters';
import { auth } from '../../firebase';

const TOKEN_KEY = 'wt_auth_session_token';

async function getChatBearerToken(forceRefresh = false): Promise<string | null> {
  const fbUser = auth.currentUser;
  if (fbUser) {
    try {
      return await fbUser.getIdToken(forceRefresh);
    } catch {
      // fall through to local session token if not forcing Firebase refresh
      if (forceRefresh) {
        return null;
      }
    }
  }
  if (!forceRefresh && typeof window !== 'undefined') {
    return localStorage.getItem(TOKEN_KEY);
  }
  return null;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
}

interface ChatbotWidgetProps {
  clients: Client[];
  services: ClientService[];
  invoices: Invoice[];
  prospects: Prospect[];
  isOpen?: boolean;
  onClose?: () => void;
  onOpen?: () => void;
}

const SUGGESTED_PROMPTS = [
  'Which renewals are due in the next 7 days?',
  'Summarize our outstanding invoices & pending dues',
  'Draft a polite renewal reminder for an overdue service',
  'What is the current status of our prospect pipeline?',
  'Suggest strategies to upsell annual maintenance (AMC) contracts',
];

export const ChatbotWidget: React.FC<ChatbotWidgetProps> = ({
  clients,
  services,
  invoices,
  prospects,
  isOpen: controlledIsOpen,
  onClose: controlledOnClose,
  onOpen: controlledOnOpen,
}) => {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;
  const setIsOpen = (open: boolean) => {
    if (open) {
      if (controlledOnOpen) controlledOnOpen();
      setInternalIsOpen(true);
    } else {
      if (controlledOnClose) controlledOnClose();
      setInternalIsOpen(false);
    }
  };

  const [isMinimized, setIsMinimized] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      role: 'model',
      text: `Hello! I am your **WebTechnoz AI Assistant**\n\nI can analyze your active clients, upcoming service renewals, pending invoices, and draft ready-to-send messages for WhatsApp or email. How can I help you today?`,
      timestamp: new Date(),
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom of chat
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen && !isMinimized) {
      scrollToBottom();
      // Auto-focus input on open
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen, isMinimized, messages]);

  // Construct a concise, live CRM summary for the assistant
  const getCrmContextSnapshot = () => {
    const upcomingRenewals = services
      .filter((s) => s.billingFrequency !== 'one-time' && s.nextRenewalDate && s.status !== 'cancelled')
      .map((s) => ({
        service: s.serviceName,
        client: s.clientName,
        billingFrequency: s.billingFrequency,
        nextRenewal: s.nextRenewalDate,
        daysRemaining: calculateDaysRemaining(s.nextRenewalDate!),
        price: s.price,
        status: s.status,
      }))
      .filter((s) => (s.billingFrequency === 'monthly' ? s.daysRemaining <= 0 : s.daysRemaining <= 30))
      .sort((a, b) => a.daysRemaining - b.daysRemaining)
      .slice(0, 15);

    const unpaidInvoices = invoices
      .filter((inv) => inv.status !== 'paid' && inv.status !== 'cancelled')
      .map((inv) => ({
        invoiceNumber: inv.invoiceNumber,
        client: inv.clientName,
        total: inv.total,
        dueDate: inv.dueDate,
        status: inv.status,
      }))
      .slice(0, 10);

    const activeProspects = prospects
      .filter((p) => p.status !== 'closed' && p.status !== 'converted')
      .map((p) => ({
        company: p.companyName || p.name,
        contact: p.name,
        status: p.status,
        requirement: p.requirement,
        estimatedBudget: p.estimatedBudget,
        nextFollowupDate: p.nextFollowupDate,
      }))
      .slice(0, 10);

    return {
      overview: {
        totalClients: clients.length,
        totalServices: services.length,
        totalInvoices: invoices.length,
        urgentRenewalsCount: upcomingRenewals.filter((r) =>
          r.billingFrequency === 'monthly' ? r.daysRemaining <= 0 : r.daysRemaining <= 7
        ).length,
        activeProspectsCount: activeProspects.length,
      },
      upcomingRenewals,
      unpaidInvoices,
      activeProspects,
    };
  };

  const handleSendMessage = async (textToSend?: string) => {
    const messageContent = (textToSend || input).trim();
    if (!messageContent || loading) return;

    setError(null);
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: messageContent,
      timestamp: new Date(),
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      const crmContext = getCrmContextSnapshot();

      // Format payload for server-side /api/chat (respecting 20-message server limit)
      const payloadMessages = newMessages.slice(-20).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      // Helper to post to an endpoint with Bearer auth, 401 Firebase token refresh, and safe JSON inspection
      const sendRequest = async (endpoint: string) => {
        const executeFetch = async (bearerToken: string) => {
          return fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${bearerToken}`,
            },
            body: JSON.stringify({
              messages: payloadMessages,
              crmContext,
            }),
          });
        };

        const initialToken = await getChatBearerToken(false);
        if (!initialToken) {
          const authErr: any = new Error('Please sign in to use the AI CRM Assistant.');
          authErr.status = 401;
          throw authErr;
        }

        let response = await executeFetch(initialToken);

        // If a Firebase ID token expired during the session, force-refresh once and retry
        if (response.status === 401 && auth.currentUser) {
          const refreshedToken = await getChatBearerToken(true);
          if (refreshedToken) {
            response = await executeFetch(refreshedToken);
          }
        }

        const contentType = response.headers.get('content-type') || '';
        const rawText = await response.text();

        // Check if response is HTML (e.g. <!doctype html> from static SPA fallback)
        const isHtml =
          contentType.includes('text/html') ||
          rawText.trim().startsWith('<!') ||
          rawText.trim().startsWith('<html');

        if (isHtml) {
          throw new Error('API_RETURNED_HTML');
        }

        let jsonData: any;
        try {
          jsonData = JSON.parse(rawText);
        } catch {
          throw new Error(rawText || `Invalid server response (${response.status})`);
        }

        if (!response.ok) {
          const apiErr: any = new Error(jsonData.error || `Server responded with ${response.status}`);
          apiErr.status = response.status;
          throw apiErr;
        }

        return jsonData;
      };

      // Candidate API endpoints
      const configuredApiUrl = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
      const primaryEndpoint = configuredApiUrl ? `${configuredApiUrl}/api/chat` : '/api/chat';

      let data;
      try {
        data = await sendRequest(primaryEndpoint);
      } catch (primaryErr: any) {
        // If primary was local /api/chat and it returned HTML (static host or Hostinger without Node.js), try /api/chat.php
        const isStaticHostIssue =
          !configuredApiUrl &&
          (primaryErr?.message === 'API_RETURNED_HTML' ||
            primaryErr?.message?.includes('404') ||
            primaryErr?.message?.includes('<!doctype'));

        if (isStaticHostIssue) {
          try {
            // Attempt Hostinger native PHP proxy endpoint
            data = await sendRequest('/api/chat.php');
          } catch (phpErr: any) {
            // If PHP proxy gave a specific error (e.g. missing API key), surface that error
            if (phpErr?.message && !phpErr.message.includes('API_RETURNED_HTML') && !phpErr.message.includes('404')) {
              throw phpErr;
            }
            throw primaryErr;
          }
        } else {
          throw primaryErr;
        }
      }

      const botReply: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'model',
        text: data?.reply || 'No response generated.',
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, botReply]);
    } catch (err: any) {
      console.error('Chatbot error:', err);
      const isHtmlErr = err?.message === 'API_RETURNED_HTML' || err?.message?.includes('<!doctype');
      const is404 = err?.message?.includes('404');
      const is401 = err?.status === 401;
      setError(
        is401
          ? 'Session expired or not signed in. Please sign in again.'
          : isHtmlErr
            ? 'Web host returned HTML instead of API JSON.'
            : (err.message || 'Server error')
      );

      let errorText = `⚠️ **Unable to complete request**: ${err.message || 'Server error'}. Please verify that the Gemini API is accessible.`;
      if (is401) {
        errorText = `🔒 **Sign-In Required**\n\nYour authentication session has expired or is missing. Please sign in again to continue using the WebTechnoz AI Assistant.`;
      } else if (err?.message?.includes('GEMINI_API_KEY')) {
        errorText = `⚠️ **Gemini API Key Required on Hostinger**\n\n${err.message}\n\n**Quick Fix on Hostinger:**\n1. Open Hostinger File Manager → \`public_html\`.\n2. Create a file named \`.env\` (or edit existing).\n3. Add your key: \`GEMINI_API_KEY="your_google_gemini_api_key"\`\n4. Save the file.`;
      } else if (isHtmlErr || is404) {
        errorText = `⚠️ **Backend Service Not Active on Web Host**\n\nThe web host responded with an HTML document instead of the Gemini API JSON response.\n\n**To enable the Gemini AI Chatbot on Hostinger:**\n• **Option 1 (Hostinger Web / Shared Hosting):** When uploading \`dist/\`, ensure the \`api/\` folder (containing \`chat.php\`) is present, and add a \`.env\` file in \`public_html\` with \`GEMINI_API_KEY="your_key"\`.\n• **Option 2 (Hostinger Node.js):** In Hostinger hPanel → Node.js, ensure status is Running with startup file \`server.js\` and \`GEMINI_API_KEY\` set in Environment Variables.\n\nTest your endpoint anytime by opening \`/api/health.php\` or \`/api/health\` in your browser.`;
      }

      const errorMessage: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'model',
        text: errorText,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'model',
        text: `Conversation cleared. How can I assist you with WebTechnoz CRM?`,
        timestamp: new Date(),
      },
    ]);
    setError(null);
  };

  // Helper to render basic markdown formatting cleanly
  const renderFormattedText = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      // Process bold markers **text**
      const parts = line.split(/(\*\*.*?\*\*)/g);
      const formattedParts = parts.map((part, pIdx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={pIdx} className="font-semibold text-[#0F172A]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return part;
      });

      // Bullet line
      if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
        const content = line.trim().substring(2);
        return (
          <div key={idx} className="flex items-start gap-2 my-1 pl-1">
            <span className="text-[#2563EB] font-bold text-sm sm:text-xs mt-0.5">•</span>
            <span className="flex-1 text-sm sm:text-xs text-slate-700 leading-relaxed">
              {content.split(/(\*\*.*?\*\*)/g).map((sub, sIdx) =>
                sub.startsWith('**') && sub.endsWith('**') ? (
                  <strong key={sIdx} className="font-semibold text-[#0F172A]">
                    {sub.slice(2, -2)}
                  </strong>
                ) : (
                  sub
                )
              )}
            </span>
          </div>
        );
      }

      // Empty line
      if (!line.trim()) {
        return <div key={idx} className="h-2" />;
      }

      return (
        <p key={idx} className="text-sm sm:text-xs text-slate-700 dark:text-slate-200 leading-relaxed my-0.5">
          {formattedParts}
        </p>
      );
    });
  };

  return (
    <>
      {/* Floating Toggle Button (visible when closed) */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          data-crm-chatbot-fab="true"
          className="fixed bottom-20 lg:bottom-6 right-5 z-40 p-3.5 sm:px-4 sm:py-3 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white shadow-xl shadow-blue-500/25 hover:shadow-blue-500/40 hover:scale-105 transition-all duration-200 flex items-center gap-2.5 cursor-pointer group border border-blue-400/30"
          title="Open AI CRM Assistant"
        >
          <div className="relative">
            <Sparkles className="w-5 h-5 text-yellow-300 animate-pulse" />
          </div>
          <span className="hidden sm:inline text-xs font-bold tracking-wide">
            WebTechnoz AI
          </span>
          <span className="sm:hidden text-xs font-bold">AI</span>
          <span className="w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-blue-600 animate-ping absolute -top-0.5 -right-0.5" />
        </button>
      )}

      {/* Main Chatbot Window */}
      {isOpen && (
        <div
          data-crm-chatbot-window="true"
          className={`fixed z-50 transition-all duration-200 flex flex-col shadow-2xl rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] overflow-hidden ${
            isMinimized
              ? 'bottom-[4.5rem] lg:bottom-6 right-3 sm:right-6 w-72 h-14'
              : 'inset-x-3 bottom-[4.5rem] lg:inset-auto lg:bottom-6 lg:right-6 w-auto sm:w-[420px] sm:left-auto max-w-[460px] h-[72dvh] sm:h-[580px] max-h-[78dvh]'
          }`}
        >
          {/* Header Bar */}
          <div className="px-4 py-3 bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0F172A] text-white flex items-center justify-between shrink-0 select-none border-b border-slate-700/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#2563EB] to-[#60A5FA] flex items-center justify-center text-white shadow-sm shadow-blue-500/30 shrink-0">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-xs font-bold tracking-tight !text-white truncate" style={{ color: '#FFFFFF' }}>
                    WebTechnoz Assistant
                  </h3>
                </div>
                {!isMinimized && (
                  <p className="text-xs sm:text-[10px] text-slate-300 flex items-center gap-1.5 mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Connected to CRM data
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {!isMinimized && (
                <button
                  onClick={handleResetChat}
                  title="Clear chat history"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                </button>
              )}
              <button
                onClick={() => setIsMinimized(!isMinimized)}
                title={isMinimized ? 'Expand' : 'Minimize'}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                {isMinimized ? <Maximize2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" /> : <Minimize2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                title="Close chat"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body Content (hidden when minimized) */}
          {!isMinimized && (
            <>
              {/* Message List */}
              <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5 bg-[#F8FAFC] dark:bg-[#0F172A]/85">
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isUser && (
                        <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 border border-blue-100 dark:border-blue-500/30 flex items-center justify-center shrink-0 mt-0.5">
                          <Bot className="w-4 h-4" />
                        </div>
                      )}

                      <div
                        className={`group relative max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm sm:text-xs shadow-xs transition-all ${
                          isUser
                            ? 'bg-[#2563EB] text-white rounded-br-xs'
                            : 'bg-white dark:bg-[#1E293B] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-xs'
                        }`}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                        ) : (
                          <div>{renderFormattedText(msg.text)}</div>
                        )}

                        <div
                          className={`mt-1.5 flex items-center justify-between text-xs sm:text-[10px] ${
                            isUser ? 'text-blue-200' : 'text-slate-400'
                          }`}
                        >
                          <span>
                            {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>

                          {!isUser && (
                            <button
                              onClick={() => handleCopyText(msg.text, msg.id)}
                              className="sm:opacity-0 sm:group-hover:opacity-100 transition-opacity ml-2 px-1.5 py-1 hover:text-[#2563EB] dark:hover:text-blue-400 cursor-pointer flex items-center gap-1"
                              title="Copy response"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                  <span className="text-xs sm:text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span className="text-xs sm:text-[10px]">Copy</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {isUser && (
                        <div className="w-7 h-7 rounded-lg bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-center shrink-0 mt-0.5">
                          <User className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Loading state indicator */}
                {loading && (
                  <div className="flex gap-2.5 justify-start">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 border border-blue-100 dark:border-blue-500/30 flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4 animate-spin" />
                    </div>
                    <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl rounded-bl-xs px-4 py-3 shadow-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-bounce" />
                        <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-bounce [animation-delay:0.2s]" />
                        <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-bounce [animation-delay:0.4s]" />
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium ml-2">
                          Analyzing CRM records...
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Quick suggestion chips (visible when only 1 or 2 messages) */}
              {messages.length <= 2 && !loading && (
                <div className="p-3 bg-white dark:bg-[#1E293B] border-t border-slate-100 dark:border-slate-700/70 shrink-0">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#2563EB] dark:text-blue-400" /> Suggested queries
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {SUGGESTED_PROMPTS.map((prompt, i) => (
                      <button
                        key={i}
                        onClick={() => handleSendMessage(prompt)}
                        className="text-xs sm:text-[11px] text-left px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-full bg-slate-50 dark:bg-[#0F172A]/70 hover:bg-blue-50 dark:hover:bg-blue-500/15 text-slate-700 dark:text-slate-200 hover:text-[#2563EB] dark:hover:text-blue-300 border border-slate-200 dark:border-slate-700 hover:border-blue-200 dark:hover:border-blue-500/40 transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <ArrowRight className="w-3 h-3 opacity-60 shrink-0" />
                        <span>{prompt}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Input Area */}
              <div className="p-3 bg-white dark:bg-[#1E293B] border-t border-slate-200 dark:border-slate-700 shrink-0">
                {error && (
                  <div className="mb-2 px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/35 text-red-700 dark:text-red-300 text-xs sm:text-[11px] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{error}</span>
                  </div>
                )}

                <div className="flex items-end gap-2 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-300 dark:border-slate-700 focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-blue-100 dark:focus-within:ring-blue-500/20 rounded-xl p-2 transition-all">
                  <textarea
                    ref={inputRef}
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask about clients, renewals, or draft reminders..."
                    className="flex-1 bg-transparent dark:!bg-transparent dark:!border-0 text-base sm:text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 resize-none outline-none max-h-24 min-h-[24px] py-1 sm:py-0.5"
                  />
                  <button
                    onClick={() => handleSendMessage()}
                    disabled={!input.trim() || loading}
                    className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 dark:disabled:bg-slate-700 text-white disabled:text-slate-400 transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed shadow-xs"
                    title="Send message"
                  >
                    <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between mt-1.5 px-1">
                  <span className="text-[11px] sm:text-[10px] text-slate-400">
                    Shift+Enter for new line
                  </span>
                  <span className="text-[11px] sm:text-[10px] text-slate-400">
                    WebTechnoz AI Assistant
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
};
