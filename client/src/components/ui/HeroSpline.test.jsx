import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import HeroSpline from "./HeroSpline";
import { useAuth } from "../../hooks/useAuth";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

describe("HeroSpline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
    useAuth.mockReturnValue({ user: null });
  });

  it("renders full-bleed interactive Spline background and guest CTAs", () => {
    render(
      <MemoryRouter>
        <HeroSpline />
      </MemoryRouter>
    );

    const iframe = screen.getByTitle("Interactive 3D AI Learning Companion");
    expect(iframe).toBeInTheDocument();
    expect(iframe.getAttribute("src")).toContain("spline.design");

    const signupLink = screen.getByRole("link", { name: /Get Started Free/i });
    const loginLink = screen.getByRole("link", { name: /Sign In/i });
    expect(signupLink).toHaveAttribute("href", "/auth/signup");
    expect(loginLink).toHaveAttribute("href", "/auth/login");

    // Foreground copy allows mouse/pointer pass-through on desktop
    const heading = screen.getByRole("heading", {
      level: 1,
      name: /Meet Your AI Learning Companion/i,
    });
    expect(heading.closest(".md\\:pointer-events-none")).toBeTruthy();

    fireEvent.load(iframe);
    expect(iframe.className).toContain("opacity-100");
  });

  it("renders Dashboard CTA when user is signed in", () => {
    useAuth.mockReturnValue({ user: { email: "tanish@edvanta.com" } });

    render(
      <MemoryRouter>
        <HeroSpline />
      </MemoryRouter>
    );

    const dashboardLink = screen.getByRole("link", { name: /Open Dashboard/i });
    expect(dashboardLink).toHaveAttribute("href", "/dashboard");
    expect(screen.queryByRole("link", { name: /Sign In/i })).not.toBeInTheDocument();
  });

  it("omits Spline iframe cleanly when offline", () => {
    Object.defineProperty(navigator, "onLine", { value: false, configurable: true });

    render(
      <MemoryRouter>
        <HeroSpline />
      </MemoryRouter>
    );

    expect(
      screen.queryByTitle("Interactive 3D AI Learning Companion")
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: /Meet Your AI Learning Companion/i })
    ).toBeInTheDocument();
  });
});
