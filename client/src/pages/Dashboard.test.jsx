import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Dashboard } from "./Dashboard";
import { useAuth } from "../hooks/useAuth";
import { edvantaAPI } from "../lib/api";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../lib/api", () => ({
  edvantaAPI: {
    getUserStats: vi.fn(),
    getQuizHistory: vi.fn(),
    getUserRoadmaps: vi.fn(),
  },
}));

describe("Dashboard Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
    Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
  });

  it("renders user statistics and tools when authenticated", async () => {
    useAuth.mockReturnValue({
      user: { email: "tanish@edvanta.com", displayName: "Tanish" },
      userProfile: { name: "Tanish" },
      loading: false,
    });

    edvantaAPI.getUserStats.mockResolvedValue({
      success: true,
      data: {
        quizzes_taken: 3,
        active_roadmaps: 2,
        total_learning_minutes: 95,
        skills_learning: 4,
        roadmaps_created: 2,
      },
    });
    edvantaAPI.getQuizHistory.mockResolvedValue({ success: true, data: [] });
    edvantaAPI.getUserRoadmaps.mockResolvedValue({ success: true, data: [] });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(screen.getByText(/Welcome back, Tanish!/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("1 hr 35 min")).toBeInTheDocument();
    });
    expect(screen.getByText("Quizzes Completed")).toBeInTheDocument();
    expect(screen.getByText("Learning Tools")).toBeInTheDocument();
  });

  it("prompts unauthenticated visitors to sign in", async () => {
    useAuth.mockReturnValue({ user: null, userProfile: null, loading: false });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Sign in to see your stats")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Go to Login" })).toBeInTheDocument();
  });
});
