import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { clearCsrfToken } from "./api";

describe("frontend setup", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    clearCsrfToken();
  });

  it("renders sign-in and registration entry points", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ success: true, data: { csrfToken: "token" } }) })
      .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ success: false }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ success: true, data: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Event Ticket Booking" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Sign in" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Register" }).length).toBeGreaterThan(0);
  });

  it("shows sold-out upcoming events and disables their booking action", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ success: true, data: { csrfToken: "token" } }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ success: true, data: { user: { id: "user-1", name: "Asha", email: "asha@example.com", role: "USER" } } }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({
        success: true,
        data: [{ id: "event-1", name: "Full Festival", eventCode: "FEST-1", venue: "Central Park", category: "MUSIC", startsAt: "2027-02-15T12:30:00.000Z", ticketPrice: "999.00", totalSeats: 100, availableSeats: 0 }],
      }) });
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);

    expect(await screen.findByText("Full Festival")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: /sold out/i })).toBeDisabled());
  });

  it("sends login with cookies and the in-memory CSRF header", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ success: true, data: { csrfToken: "signed-token" } }) })
      .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ success: false }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ success: true, data: [] }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ success: true, data: { user: { id: "user-1", name: "Asha", email: "asha@example.com", role: "USER" } } }) });
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);
    await user.type(await screen.findByLabelText("Email"), "asha@example.com");
    await user.type(screen.getByLabelText("Password"), "SecurePass123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Welcome, Asha.")).toBeInTheDocument();
    const loginCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/auth/login"));
    expect(loginCall?.[1]).toMatchObject({ credentials: "include", method: "POST" });
    expect(new Headers(loginCall?.[1]?.headers).get("X-CSRF-Token")).toBe("signed-token");
  });
});
