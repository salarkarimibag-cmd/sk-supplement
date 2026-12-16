import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A stand-in for Resend, so no email is sent.
const sendEmail = vi.fn();
vi.mock("@/lib/email", () => ({ sendEmail }));

const { reportEmailFailure, sendAlert } = await import("./alerts");

const content = { subject: "s", html: "h", text: "t" };

beforeEach(() => {
  vi.stubEnv("ALERT_EMAIL", "owner@example.com");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  sendEmail.mockReset();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// The hourly memory lives in the module for the whole file, so each test
// uses its own keys.
describe("sendAlert", () => {
  it("sends nothing when ALERT_EMAIL is unset", async () => {
    vi.stubEnv("ALERT_EMAIL", "");
    await sendAlert("unset", content);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("emails the owner once an hour for the same key", async () => {
    await sendAlert("repeat", content);
    await sendAlert("repeat", content);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledWith({ to: "owner@example.com", ...content });
  });

  it("only logs when the alert itself can't be sent", async () => {
    sendEmail.mockRejectedValue(new Error("Resend is down"));
    await expect(sendAlert("down", content)).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });
});

describe("reportEmailFailure", () => {
  it("logs the failure and alerts the owner about the order", async () => {
    await reportEmailFailure(
      { emailName: "customer:paid", orderId: "order-42" },
      new Error("Resend responded 422")
    );

    expect(console.error).toHaveBeenCalledWith(
      'Could not send the "customer:paid" email for order order-42:',
      expect.any(Error)
    );
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const alert = sendEmail.mock.calls[0][0];
    expect(alert.to).toBe("owner@example.com");
    expect(alert.subject).toContain("customer:paid");
    expect(alert.text).toContain("order-42");
    expect(alert.text).toContain("Resend responded 422");
  });
});
