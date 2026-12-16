import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EMAIL_TIMEOUT_MS, sendEmail } from "./email";

const message = { to: "ali@example.com", subject: "سلام", html: "<p>سلام</p>", text: "سلام" };
const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("EMAIL_FROM", "SK <no-reply@example.com>");
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("sendEmail", () => {
  it("gives Resend a time limit", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));

    await sendEmail(message);

    expect(timeout).toHaveBeenCalledWith(EMAIL_TIMEOUT_MS);
    expect(fetchMock.mock.calls[0][1].signal).toBe(timeout.mock.results[0].value);
  });

  it("fails when the time limit passes", async () => {
    // What fetch does when its signal fires.
    fetchMock.mockRejectedValue(new DOMException("The operation timed out.", "TimeoutError"));
    await expect(sendEmail(message)).rejects.toThrow(/timed out/);
  });

  it("fails when Resend refuses the email", async () => {
    fetchMock.mockResolvedValue(new Response("invalid to", { status: 422 }));
    await expect(sendEmail(message)).rejects.toThrow("Resend responded 422: invalid to");
  });
});
