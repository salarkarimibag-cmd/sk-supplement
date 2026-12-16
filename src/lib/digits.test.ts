import { describe, expect, it } from "vitest";
import { toEnglishDigits } from "./digits";

describe("toEnglishDigits", () => {
  it("converts Persian and Arabic-Indic digits and leaves everything else alone", () => {
    expect(toEnglishDigits("۱۲۳۴")).toBe("1234");
    expect(toEnglishDigits("٠١٢٣٤٥٦٧٨٩")).toBe("0123456789");
    expect(toEnglishDigits("کد ۰۹۸ abc 7")).toBe("کد 098 abc 7");
  });
});
