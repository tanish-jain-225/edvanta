import { render, screen, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import OfflineIndicator from "./OfflineIndicator";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({ user: { email: "test@example.com" } }),
}));

vi.mock("../../lib/firebase", () => ({
  db: {},
}));

vi.mock("firebase/firestore", () => ({
  disableNetwork: vi.fn(() => Promise.resolve()),
  enableNetwork: vi.fn(() => Promise.resolve()),
}));

vi.mock("../../lib/offlineStorage", () => ({
  processSyncQueue: vi.fn(),
}));

describe("OfflineIndicator", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
  });

  it("does not render Online Mode banner on initial online mount", () => {
    render(<OfflineIndicator />);
    expect(screen.queryByText("Online Mode")).not.toBeInTheDocument();
    expect(screen.queryByText("Offline Mode")).not.toBeInTheDocument();
  });

  it("shows Offline Mode when offline and transitions to Online Mode when reconnected", () => {
    render(<OfflineIndicator />);

    act(() => {
      Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
      window.dispatchEvent(new Event("offline"));
    });

    expect(screen.getByText("Offline Mode")).toBeInTheDocument();

    act(() => {
      Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
      window.dispatchEvent(new Event("online"));
    });

    expect(screen.getByText("Online Mode")).toBeInTheDocument();
  });
});
