import { describe, expect, it } from "vitest";
import { fieldErrorProps } from "./index";

describe("fieldErrorProps", () => {
  it("links nothing to a valid field without a hint", () => {
    expect(fieldErrorProps("f", undefined)).toEqual({
      "aria-invalid": undefined,
      "aria-describedby": undefined,
    });
  });

  it("links the error while there is one", () => {
    expect(fieldErrorProps("f", "Required")).toEqual({
      "aria-invalid": true,
      "aria-describedby": "f-error",
    });
  });

  it("keeps the hint linked while the field is valid", () => {
    expect(fieldErrorProps("f", undefined, "f-hint")).toEqual({
      "aria-invalid": undefined,
      "aria-describedby": "f-hint",
    });
  });

  it("links the error first, then the hint", () => {
    expect(fieldErrorProps("f", "Required", "f-hint")).toEqual({
      "aria-invalid": true,
      "aria-describedby": "f-error f-hint",
    });
  });
});
