import { useState, useEffect } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Badge } from "../../components/ui/badge";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import {
  MessageSquare,
  Send,
  Plus,
  History,
  Trash2,
  X,
  LogIn,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { getUserProfileImage, escapeHtml } from "../../lib/utils";
import { useChat } from "../../hooks/useChat";

export function DoubtSolving() {
  const { user, userProfile, loading: authLoading } = useAuth();
  const [sessionToDelete, setSessionToDelete] = useState(null);
  
  const {
    messages,
    currentMessage,
    setCurrentMessage,
    isTyping,
    chatSessions,
    currentSessionId,
    isHistoryOpen,
    setIsHistoryOpen,
    isLoading,
    messagesEndRef,
    inputRef,
    createNewSession,
    switchToSession,
    deleteSession,
    handleSendMessage,
  } = useChat(user, authLoading);


  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleMessageContainerClick = (e) => {
    const copyBtn = e.target.closest("[data-copy-code-id]");
    if (!copyBtn) return;
    const codeId = copyBtn.getAttribute("data-copy-code-id");
    const codeEl = document.getElementById(codeId);
    if (!codeEl || !navigator.clipboard) return;
    navigator.clipboard.writeText(codeEl.innerText).then(() => {
      const prevHtml = copyBtn.innerHTML;
      copyBtn.textContent = "Copied!";
      setTimeout(() => {
        copyBtn.innerHTML = prevHtml;
      }, 1200);
    }).catch((err) => {
      console.error("Failed to copy code:", err);
    });
  };

  // Close chat history modal on Escape key
  useEffect(() => {
    if (!isHistoryOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsHistoryOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isHistoryOpen, setIsHistoryOpen]);

  const formatUserContent = (content) => {
    if (!content || typeof content !== "string") return "";
    // Simplified formatting for user messages with explicit white text and XSS escaping
    return `<p class="text-white break-words [overflow-wrap:anywhere]">${escapeHtml(content).replace(/\n/g, "<br>")}</p>`;
  };

  const formatContent = (content) => {
    if (!content || typeof content !== "string") return "";
    // Enhanced markdown formatting for AI responses, with improved code block handling and XSS protection
    // 1. Handle code blocks first to avoid interfering with inline code/markdown
    let formatted = content;

    // Store code blocks temporarily to avoid double-formatting
    const codeBlocks = [];
    formatted = formatted.replace(
      /```(\w+)?\n([\s\S]*?)```/g,
      (match, lang, code) => {
        const idx = codeBlocks.length;
        codeBlocks.push({
          lang: lang || "",
          code: escapeHtml(code),
          raw: code,
        });
        return `[[CODEBLOCK_${idx}]]`;
      }
    );

    // Escape raw HTML entities in the remaining text
    formatted = escapeHtml(formatted);

    // Bold (**text**)
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    // Italic (*text*)
    formatted = formatted.replace(/\*(.*?)\*/g, "<em>$1</em>");

    // Inline code (`code`)
    formatted = formatted.replace(
      /`([^`]+)`/g,
      '<code class="bg-gray-100 px-1 rounded text-primary-700 break-all">$1</code>'
    );
    // Headings
    formatted = formatted.replace(
      /^### (.*?)$/gm,
      '<h3 class="text-lg font-bold my-2 text-gray-800">$1</h3>'
    );
    formatted = formatted.replace(
      /^## (.*?)$/gm,
      '<h2 class="text-xl font-bold my-3 text-gray-800">$1</h2>'
    );
    formatted = formatted.replace(
      /^# (.*?)$/gm,
      '<h1 class="text-2xl font-bold my-3 text-gray-900">$1</h1>'
    );
    // Bullet points
    formatted = formatted.replace(
      /^- (.*?)$/gm,
      '<li class="ml-4 list-disc">$1</li>'
    );
    formatted = formatted.replace(
      /^• (.*?)$/gm,
      '<li class="ml-4 list-disc">$1</li>'
    );
    // Numbered lists
    formatted = formatted.replace(
      /^(\d+)\. (.*?)$/gm,
      '<li class="ml-4 list-decimal">$2</li>'
    );
    // Blockquotes
    formatted = formatted.replace(
      /^> (.*?)$/gm,
      '<blockquote class="border-l-4 border-gray-300 pl-3 italic text-gray-700 my-2">$1</blockquote>'
    );
    // Links
    formatted = formatted.replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      (match, label, href) => {
        const isSafe = /^https?:\/\//i.test(href) || /^mailto:/i.test(href) || href.startsWith('/');
        const safeUrl = isSafe ? href : '#';
        return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="text-primary-700 underline hover:text-primary-800 [overflow-wrap:anywhere]">${label}</a>`;
      }
    );
    // Horizontal rule
    formatted = formatted.replace(
      /^---$/gm,
      '<hr class="my-3 border-t border-gray-300">'
    );
    // Tables (simple support)
    formatted = formatted.replace(
      /\n\n\|(.+)\|\n\|(?:[-:]+\|)+\n((.*\n)+?)\n/g,
      function (match, headers, rows) {
        const headerCells = headers
          .split("|")
          .map((header) => header.trim())
          .filter(Boolean);
        const headerRow =
          "<tr>" +
          headerCells
            .map((cell) => `<th class="border p-2 bg-gray-100">${cell}</th>`)
            .join("") +
          "</tr>";

        const tableRows = rows
          .trim()
          .split("\n")
          .map((row) => {
            const cells = row
              .split("|")
              .map((cell) => cell.trim())
              .filter(Boolean);
            return (
              "<tr>" +
              cells
                .map((cell) => `<td class="border p-2">${cell}</td>`)
                .join("") +
              "</tr>"
            );
          })
          .join("");

        return `<div class="overflow-x-auto my-3"><table class="min-w-full border-collapse border border-gray-300"><thead>${headerRow}</thead><tbody>${tableRows}</tbody></table></div>`;
      }
    );
    // Ensure paragraphs have proper spacing
    formatted = formatted.replace(/\n\n/g, '</p><p class="my-2">');
    // Convert list items to proper lists (group consecutive <li>)
    formatted = formatted.replace(
      /((?:<li[^>]*>.*?<\/li>\s*)+)/gs,
      (match) => `<ul class="my-2">${match.trim()}</ul>`
    );
    // Fix any unmatched paragraph tags
    formatted = formatted.replace(/<\/p>(\s*)<p/g, "</p>$1<p");
    // Wrap content in paragraph if not already wrapped
    formatted = formatted.replace(/^(.+)(?!<\/p>)$/gm, function (match) {
      if (!match.includes("<")) return `<p>${match}</p>`;
      return match;
    });

    // Restore code blocks with copy to clipboard button
    formatted = formatted.replace(/\[\[CODEBLOCK_(\d+)\]\]/g, (match, idx) => {
      const { lang, code } = codeBlocks[idx];
      const codeId = `codeblock-${Math.random()
        .toString(36)
        .slice(2, 10)}-${idx}`;
      return `
        <div class="relative group my-2">
          <button
            class="absolute top-2 right-2 z-10 bg-white/90 hover:bg-gray-200 cursor-pointer border border-gray-200 rounded px-2 py-1 text-xs text-gray-700 flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
            data-copy-code-id="${codeId}"
            type="button"
            title="Copy to clipboard"
            aria-label="Copy code to clipboard"
          >
            <svg xmlns="http://www.w3.org/2000/svg" class="inline w-5 h-5 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16h8a2 2 0 002-2V8a2 2 0 00-2-2H8a2 2 0 00-2 2v6a2 2 0 002 2z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" /></svg>
          </button>
          <pre class="bg-gray-100 p-3 rounded-lg overflow-x-auto my-2"><code id="${codeId}" class="language-${lang}">${code}</code></pre>
        </div>
      `;
    });

    return formatted;
  };

  const formatExactTimestamp = (timestamp) => {
    if (!timestamp) return "Unknown time";

    try {
      const date = new Date(timestamp);

      // Format as: "Sep 4, 2025 at 2:34:56 PM"
      const dateOptions = {
        year: "numeric",
        month: "short",
        day: "numeric",
      };

      const timeOptions = {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      };

      const dateStr = date.toLocaleDateString("en-US", dateOptions);
      const timeStr = date.toLocaleTimeString("en-US", timeOptions);

      return `${dateStr} at ${timeStr}`;
    } catch (error) {
      console.error("Error formatting timestamp:", error);
      return "Invalid timestamp";
    }
  };

  if (authLoading || isLoading) {
    return (
      <div className="min-h-[calc(100dvh-8rem)] flex items-center justify-center p-4">
        <div className="text-center">
          <MessageSquare className="h-12 w-12 mx-auto text-primary-600 mb-4 animate-pulse" aria-hidden="true" />
          <p className="text-base text-gray-600">
            Loading your doubt solving assistant...
          </p>
        </div>
      </div>
    );
  }

  // Show login prompt if user is not authenticated
  if (!user) {
    return (
      <div className="min-h-[calc(100dvh-8rem)] flex items-center justify-center p-4">
        <div className="text-center bg-white rounded-xl border border-gray-200 shadow-md max-w-md mx-auto w-full p-6">
          <LogIn className="h-12 w-12 mx-auto text-primary-600 mb-4" aria-hidden="true" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Login Required
          </h2>
          <p className="text-base text-gray-600 mb-6">
            Please log in to access the AI Doubt Solving assistant. Your chat
            sessions will be saved and synced across all your devices.
          </p>
          <ul className="space-y-2 text-sm text-gray-600 mb-6 text-left max-w-xs mx-auto">
            <li>• Persistent chat history</li>
            <li>• Cross-device synchronization</li>
            <li>• Context-aware follow-up answers</li>
            <li>• Manage and revisit past sessions</li>
          </ul>
          <Button
            onClick={() => (window.location.href = "/auth/login")}
            className="w-full h-11 text-base shadow-md hover:shadow-lg"
          >
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col bg-gray-50 h-[calc(100dvh-5.5rem)] sm:h-[calc(100dvh-6.5rem)] lg:h-[calc(100dvh-7rem)] rounded-xl border border-gray-200/80 shadow-sm overflow-hidden max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex-shrink-0 bg-white border-b z-10 p-3 sm:p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2 sm:gap-4 w-full">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-600 flex-shrink-0">
              <MessageSquare className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-lg sm:text-2xl lg:text-3xl font-bold text-gray-900 truncate">
                AI Doubt Solving
              </h1>
              <p className="text-xs sm:text-sm text-gray-600 truncate">
                Ask questions or paste code for step-by-step explanations
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="New chat session"
              onClick={createNewSession}
              className="flex items-center gap-2 px-3 h-9 shadow-sm hover:shadow-md"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">New</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={`Chat history (${chatSessions.length})`}
              onClick={() => setIsHistoryOpen(true)}
              className="flex items-center gap-2 px-3 h-9 shadow-sm hover:shadow-md"
            >
              <History className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">History</span>
              {chatSessions.length > 0 && (
                <Badge
                  variant="secondary"
                  className="ml-0.5 text-[10px] min-w-[1.25rem] h-5 px-1.5 flex items-center justify-center"
                >
                  {chatSessions.length > 99 ? "99+" : chatSessions.length}
                </Badge>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Main Chat Container */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto min-h-0 bg-gray-50 p-3 sm:p-5">
          <div className="max-w-4xl mx-auto space-y-4">
            {messages.length === 0 && (
              <div className="text-center py-8 px-4">
                <MessageSquare className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Start a conversation
                </h3>
                <p className="text-base text-gray-600 mb-4">
                  Ask any question and I'll help you understand it step by step.
                </p>

                {/* Suggested Prompts Cards */}
                <div className="max-w-2xl mx-auto mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                  {[
                    { title: "Explain Recursion", desc: "Understand how recursive functions call themselves in programming.", query: "Can you explain how recursion works in programming with a simple analogy and a Python example?" },
                    { title: "REST APIs vs GraphQL", desc: "Compare these two popular API design patterns.", query: "What are the core differences between REST APIs and GraphQL? When should I choose one over the other?" },
                    { title: "Solve a Math Concept", desc: "Learn how quadratic formulas or derivatives are calculated.", query: "Can you explain how the quadratic formula works and solve x^2 - 5x + 6 = 0 step by step?" },
                    { title: "Explain Photosynthesis", desc: "Break down the biological solar energy conversion.", query: "Can you break down the process of photosynthesis into simple, digestible stages for a science student?" }
                  ].map((item, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setCurrentMessage(item.query);
                        if (inputRef.current) {
                          inputRef.current.focus();
                        }
                      }}
                      className="p-4 rounded-xl border border-gray-200 bg-white hover:bg-blue-50/50 hover:border-blue-200 cursor-pointer text-left transition-all hover:shadow-sm"
                      type="button"
                    >
                      <h4 className="font-semibold text-gray-800 text-sm mb-1">{item.title}</h4>
                      <p className="text-xs text-gray-500 leading-relaxed">{item.desc}</p>
                    </button>
                  ))}
                </div>

                <p className="text-xs text-gray-500 max-w-md mx-auto mt-8">
                  Your conversations are automatically saved to your account (
                  {user.email?.split("@")[0]}...) and will persist across all
                  your devices.
                </p>
              </div>
            )}

            {messages.map((message, index) => {
              // Define consistent avatar sizes
              const avatarSizeClasses = "w-8 h-8";

              // Determine if message is from user or AI
              const isUserMessage = message.role === "user";

              // Message bubble styles based on sender
              const messageBubbleClasses = `max-w-[calc(100%-2.75rem)] sm:max-w-[85%] min-w-0 overflow-hidden p-3 sm:p-4 rounded-xl shadow-sm ${isUserMessage ? "bg-primary-600 text-white" : "bg-white border border-gray-200"
                }`;

              // Content styles based on sender
              const contentClasses = `prose prose-sm max-w-none text-sm leading-relaxed break-words [overflow-wrap:anywhere] ${isUserMessage
                  ? "!text-white"
                  : "prose-headings:text-gray-800 prose-p:text-gray-700 prose-li:text-gray-700 prose-code:text-primary-700"
                }`;

              return (
                <div
                  key={index}
                  className={`flex gap-3 ${isUserMessage ? "justify-end" : "justify-start"
                    }`}
                >
                  {/* AI Avatar - Only show for AI messages */}
                  {!isUserMessage && (
                    <div
                      className={`${avatarSizeClasses} bg-white rounded-full flex items-center justify-center flex-shrink-0 border-2 border-blue-200 overflow-hidden shadow-sm`}
                    >
                      <img
                        src="/edvanta-logo.png"
                        alt="Edvanta AI"
                        className="w-full h-full object-contain"
                        onError={(e) => {
                          console.error("Error loading AI logo:", e.target.src);
                          e.target.src = "/default-avatar.svg";
                        }}
                      />
                    </div>
                  )}

                  {/* Message Bubble */}
                  <div className={messageBubbleClasses}>
                    {/* Message Content */}
                    <div
                      className={contentClasses}
                      onClick={!isUserMessage ? handleMessageContainerClick : undefined}
                      dangerouslySetInnerHTML={{
                        __html: isUserMessage
                          ? formatUserContent(message.content)
                          : formatContent(message.content),
                      }}
                    />

                    {/* Timestamp */}
                    {message.timestamp && (
                      <div className="mt-2 border-t border-gray-100/50 pt-1">
                        <div
                          className={`text-[10px] xs:text-xs ${isUserMessage ? "text-blue-100" : "text-gray-400"
                            }`}
                        >
                          <div className="font-medium">
                            {formatExactTimestamp(message.timestamp)}
                          </div>
                        </div>
                      </div>
                    )}

                  </div>

                  {/* User Profile */}
                  {isUserMessage && (
                    <div
                      className={`${avatarSizeClasses} rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden border-2 border-blue-200 shadow-sm`}
                    >
                      <img
                        src={getUserProfileImage(user, userProfile)}
                        alt={user?.displayName || userProfile?.name || "User"}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          console.error(
                            "Error loading profile image:",
                            e.target.src
                          );
                          e.target.src = "/default-avatar.svg";
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}

            {isTyping && (
              <div className="flex gap-3">
                <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center flex-shrink-0 border-2 border-blue-200 overflow-hidden shadow-sm">
                  <img
                    src="/edvanta-logo.png"
                    alt="Edvanta AI"
                    className="w-full h-full object-contain"
                    onError={(e) => {
                      console.error("Error loading AI logo:", e.target.src);
                      e.target.src = "/default-avatar.svg";
                    }}
                  />
                </div>
                <div className="bg-white border rounded-lg p-4 shadow-sm">
                  <div className="flex gap-1 items-center">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div
                      className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                      style={{ animationDelay: "0.1s" }}
                    ></div>
                    <div
                      className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                      style={{ animationDelay: "0.2s" }}
                    ></div>
                    <span className="ml-2 text-sm text-gray-500">
                      Thinking...
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>
      </div>

      {/* Input Area */}
      <div className="flex-shrink-0 border-t bg-white p-3 sm:p-5 shadow-sm z-10">
        <div className="max-w-4xl mx-auto">
          <div className="flex gap-2 sm:gap-3">
            <Input
              ref={inputRef}
              value={currentMessage}
              onChange={(e) => setCurrentMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask your question here..."
              className="flex-1 h-11 sm:h-12 text-sm sm:text-base"
              disabled={isTyping}
            />
            <Button
              onClick={handleSendMessage}
              disabled={!currentMessage.trim() || isTyping}
              aria-label="Send message"
              className="px-3.5 sm:px-4 h-11 sm:h-12 flex-shrink-0 shadow-md hover:shadow-lg"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Chat History Modal */}
      {isHistoryOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-[200] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsHistoryOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="chat-history-title"
            className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-md max-h-[85dvh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between p-4 border-b bg-gray-50 flex-shrink-0">
              <h2 id="chat-history-title" className="text-lg font-semibold text-gray-900">
                Chat History
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close chat history"
                onClick={() => setIsHistoryOpen(false)}
                className="h-9 w-9 p-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {chatSessions.length === 0 ? (
                <div className="p-6 text-center text-gray-600">
                  No chat sessions yet. Start a conversation to create your
                  first session!
                </div>
              ) : (
                chatSessions.map((session) => (
                  <div
                    key={session.id}
                    role="button"
                    tabIndex={0}
                    className={`p-4 border-b hover:bg-gray-50 cursor-pointer flex items-center justify-between gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${session.id === currentSessionId
                        ? "bg-primary-50/70 border-primary-200"
                        : ""
                      }`}
                    onClick={() => switchToSession(session.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        switchToSession(session.id);
                      }
                    }}
                  >
                    <div className="flex-1 min-w-0 pr-2">
                      <h4 className="font-medium text-base truncate text-gray-900">
                        {session.name}
                      </h4>
                      <p className="text-sm text-gray-600">
                        {session.messageCount || 0} messages
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {formatExactTimestamp(session.lastActivity)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${session.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSessionToDelete(session);
                      }}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 h-9 w-9 p-0 flex-shrink-0"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(sessionToDelete)}
        onOpenChange={(open) => {
          if (!open) setSessionToDelete(null);
        }}
        title="Delete Chat Session"
        description={`Are you sure you want to delete "${sessionToDelete?.name || "this session"}"? This action cannot be undone.`}
        confirmLabel="Delete Session"
        onConfirm={async () => {
          const targetId = sessionToDelete?.id;
          setSessionToDelete(null);
          if (targetId) {
            await deleteSession(targetId);
          }
        }}
      />
    </div>
  );
}
