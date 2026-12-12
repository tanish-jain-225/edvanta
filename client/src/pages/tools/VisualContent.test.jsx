import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import VisualContent from "./VisualContent";
import { edvantaAPI } from "../../lib/api";

vi.mock("../../lib/api", () => ({
  edvantaAPI: {
    searchVideos: vi.fn(),
  },
}));

describe("VisualContent Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
  });

  it("shows validation error when searching with empty query", async () => {
    render(<VisualContent />);
    fireEvent.click(screen.getByRole("button", { name: /Search/i }));
    expect(await screen.findByText("Please enter a search query")).toBeInTheDocument();
  });

  it("renders videos safely even when optional statistics are omitted", async () => {
    edvantaAPI.searchVideos.mockResolvedValue({
      success: true,
      data: {
        items: [
          {
            id: { videoId: "vid-1" },
            snippet: {
              title: "Intro to React",
              channelTitle: "Edvanta Channel",
              description: "Learn React basics",
            },
          },
        ],
        notice: "Curated fallback active",
      },
    });

    render(<VisualContent />);
    const input = screen.getByPlaceholderText(/Search for educational videos/i);
    fireEvent.change(input, { target: { value: "react" } });
    fireEvent.click(screen.getByRole("button", { name: /Search/i }));

    await waitFor(() => {
      expect(screen.getByText("Intro to React")).toBeInTheDocument();
    });
    expect(screen.getByText("Curated fallback active")).toBeInTheDocument();
    expect(screen.getByText(/0 views/i)).toBeInTheDocument();
  });
});
