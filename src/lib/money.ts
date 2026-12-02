export type InvoiceItem = { description: string; amount: number }; // amount in paise

export function formatINR(paise: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);
}

export function rupeesToPaise(rupees: number) {
  return Math.round(rupees * 100);
}

export function invoiceStatus(totalPaise: number, paidPaise: number): "paid" | "partial" | "pending" {
  if (totalPaise > 0 && paidPaise >= totalPaise) return "paid";
  if (paidPaise > 0) return "partial";
  return "pending";
}
