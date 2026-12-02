import { describe, expect, it } from "vitest";
import { invoiceStatus, rupeesToPaise } from "@/lib/money";

describe("invoice status", () => {
  it("is paid when the full amount is received", () => expect(invoiceStatus(10000, 10000)).toBe("paid"));
  it("is partial when part is received", () => expect(invoiceStatus(10000, 2500)).toBe("partial"));
  it("is pending when nothing is received", () => expect(invoiceStatus(10000, 0)).toBe("pending"));
  it("converts rupees to paise", () => expect(rupeesToPaise(499.5)).toBe(49950));
});
