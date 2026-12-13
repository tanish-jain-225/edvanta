import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import HeroSpline from "./HeroSpline";
import { useAuth } from "../../hooks/useAuth";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

function mockViewport(width) {
  Object.defineProperty(window, "innerWidth", {
    value: width,
    writable: true,
    configurable: true,
  });
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: query.includes("1024px") ? width >= 1024 : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
}

describe("HeroSpline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
    Object.defineProperty(navigator, "platform", { value: "MacIntel", configurable: true });
    Object.defineProperty(window, "devicePixelRatio", { value: 1, configurable: true });
    mockViewport(1280);
    useAuth.mockReturnValue({ user: null });
  });

  it("renders full-bleed interactive Spline background on computer viewports (>=1024px)", () => {
    render(
      <MemoryRouter>
        <HeroSpline />
      </MemoryRouter>
    );

    const iframe = screen.getByTitle("Interactive 3D AI Learning Companion");
    expect(iframe).toBeInTheDocument();
    expect(iframe.getAttribute("src")).toContain("spline.design");
    expect(iframe.style.width).toBe("122%");
    expect(iframe.style.height).toBe("100%");

    const signupLink = screen.getByRole("link", { name: /Get Started Free/i });
    const loginLink = screen.getByRole("link", { name: /Sign In/i });
    expect(signupLink).toHaveAttribute("href", "/auth/signup");
    expect(loginLink).toHaveAttribute("href", "/auth/login");

    // Desktop foreground copy wrapper passes pointer events through to Spline
    const heading = screen.getByRole("heading", {
      level: 1,
      name: /Meet Your AI Learning Companion/i,
    });
    expect(heading.closest(".lg\\:pointer-events-none")).toBeTruthy();

    fireEvent.load(iframe);
    expect(iframe.className).toContain("opacity-100");
  });

  it("compensates Spline iframe dimensions on Windows high-DPI and zoomed views", () => {
    Object.defineProperty(navigator, "platform", { value: "Win32", configurable: true });
    Object.defineProperty(window, "devicePixelRatio", { value: 1.5, configurable: true });

    const { rerender } = render(
      <MemoryRouter>
        <HeroSpline />
      </MemoryRouter>
    );

    let iframe = screen.getByTitle("Interactive 3D AI Learning Companion");
    expect(iframe.style.width).toBe("122%");
    expect(iframe.style.height).toBe("100%");
    expect(iframe.style.transform).toBe("scale(1.5)");

    // Simulate 150% Windows scale + Chrome zoom (dpr = 2.25)
    Object.defineProperty(window, "devicePixelRatio", { value: 2.25, configurable: true });
    fireEvent(window, new Event("resize"));
    rerender(
      <MemoryRouter>
        <HeroSpline />
      </MemoryRouter>
    );

    iframe = screen.getByTitle("Interactive 3D AI Learning Companion");
    expect(iframe.style.width).toBe("122%");
    expect(iframe.style.height).toBe("100%");
    expect(iframe.style.transform).toBe("scale(2.25)");
  });

  it("omits Spline iframe on tablet (<1024px) and mobile viewports", () => {
    mockViewport(768);
    const { rerender } = render(
      <MemoryRouter>
        <HeroSpline />
      </MemoryRouter>
    );

    expect(
      screen.queryByTitle("Interactive 3D AI Learning Companion")
    ).not.toBeInTheDocument();
    expect(screen.getByText("Doubt Solver")).toBeInTheDocument();

    mockViewport(375);
    rerender(
      <MemoryRouter>
        <HeroSpline />
      </MemoryRouter>
    );
    expect(
      screen.queryByTitle("Interactive 3D AI Learning Companion")
    ).not.toBeInTheDocument();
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

  it("omits Spline iframe cleanly when offline on desktop", () => {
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

  it("omits Spline iframe when prefers-reduced-motion is enabled", () => {
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query.includes("1024px") || query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }));

    render(
      <MemoryRouter>
        <HeroSpline />
      </MemoryRouter>
    );

    expect(
      screen.queryByTitle("Interactive 3D AI Learning Companion")
    ).not.toBeInTheDocument();
  });
});
