import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useChat } from "./useChat";
import { api } from "../lib/api";
import { getCachedData, getSyncQueue } from "../lib/offlineStorage";

vi.mock("../lib/api", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("useChat hook", () => {
  const testUser = { email: "learner@edvanta.com" };

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("loads chat sessions and caches them under chat_sessions", async () => {
    api.get.mockResolvedValue({
      success: true,
      data: {
        success: true,
        currentSessionId: "s1",
        sessions: [
          {
            id: "s1",
            name: "Session 1",
            messages: [{ role: "user", content: "Hello" }],
            messageCount: 1,
          },
        ],
      },
    });

    const { result } = renderHook(() => useChat(testUser, false));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.chatSessions).toHaveLength(1);
    expect(result.current.messages).toHaveLength(1);
    expect(getCachedData(testUser.email, "chat_sessions")).toHaveLength(1);
  });

  it("auto-creates session and persists AI reply into chat_sessions cache", async () => {
    api.get.mockResolvedValue({
      success: true,
      data: { success: true, currentSessionId: null, sessions: [] },
    });
    api.post
      .mockResolvedValueOnce({
        success: true,
        data: {
          success: true,
          session: { id: "real-s1", name: "Chat Session #1", messages: [], messageCount: 0 },
        },
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          success: true,
          message: "Recursion calls itself.",
          timestamp: "2026-12-12T10:00:00Z",
        },
      });

    const { result } = renderHook(() => useChat(testUser, false));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.setCurrentMessage("What is recursion?");
    });

    await act(async () => {
      await result.current.handleSendMessage();
    });

    expect(result.current.currentSessionId).toBe("real-s1");
    expect(result.current.messages).toHaveLength(2);
    expect(result.current.messages[1].content).toBe("Recursion calls itself.");

    // Regression check: must store in "chat_sessions", not "final_sessions"
    const cached = getCachedData(testUser.email, "chat_sessions");
    expect(cached).toHaveLength(1);
    expect(cached[0].id).toBe("real-s1");
    expect(cached[0].messages).toHaveLength(2);
  });

  it("queues messages for sync when offline", async () => {
    api.get.mockResolvedValue({
      success: true,
      data: { success: true, currentSessionId: null, sessions: [] },
    });

    const { result } = renderHook(() => useChat(testUser, false));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    Object.defineProperty(navigator, "onLine", { value: false, configurable: true });

    act(() => {
      result.current.setCurrentMessage("Offline question");
    });

    await act(async () => {
      await result.current.handleSendMessage();
    });

    const queue = getSyncQueue(testUser.email);
    expect(queue.some((a) => a.type === "CREATE_CHAT_SESSION")).toBe(true);
    expect(queue.some((a) => a.type === "SEND_CHAT_MESSAGE")).toBe(true);
  });
});
