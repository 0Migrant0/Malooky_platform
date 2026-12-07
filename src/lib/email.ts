import { formatSlotDateTime } from "./consultations";

export type BookingEmailInput = {
  bookingId: string;
  name: string;
  email: string;
  whatsapp: string;
  typeTitle: string;
  durationMinutes: number;
  startsAt: string;
  priceCents: number;
  discountCents: number;
  totalCents: number;
  couponCode?: string | null;
  note?: string | null;
};

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && process.env.ADMIN_NOTIFICATION_EMAIL);
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function money(cents: number): string {
  const value = cents / 100;
  return value % 1 === 0 ? `$${value}` : `$${value.toFixed(2)}`;
}

export function bookingEmailSubject(input: BookingEmailInput): string {
  return `حجز استشارة جديد — ${input.name} — ${formatSlotDateTime(input.startsAt)}`;
}

export function bookingEmailHtml(input: BookingEmailInput): string {
  const rows: Array<[string, string]> = [
    ["الاسم", input.name],
    ["البريد الإلكتروني", input.email],
    ["واتساب", input.whatsapp],
    ["الاستشارة", input.typeTitle],
    ["المدة", `${input.durationMinutes} دقيقة`],
    ["الموعد", formatSlotDateTime(input.startsAt)],
    ["السعر", money(input.priceCents)],
    ["الخصم", input.discountCents ? `${money(input.discountCents)}${input.couponCode ? ` (${input.couponCode})` : ""}` : "لا يوجد"],
    ["المطلوب دفعه", money(input.totalCents)],
    ["ملاحظة الطالب", input.note?.trim() || "—"],
    ["رقم الحجز", input.bookingId],
  ];
  return `<!doctype html><html dir="rtl" lang="ar"><body style="font-family:Arial,sans-serif;background:#f6f4f2;padding:24px">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:24px">
    <h2 style="margin:0 0 6px;color:#403b3c">حجز استشارة جديد</h2>
    <p style="margin:0 0 18px;color:#6b6367;font-size:14px">تأكد أن رقم الطالب على واتساب قبل التواصل.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      ${rows.map(([label, value]) => `<tr><td style="padding:8px 6px;color:#6b6367;white-space:nowrap">${escapeHtml(label)}</td><td style="padding:8px 6px;font-weight:600">${escapeHtml(value)}</td></tr>`).join("")}
    </table>
    <p style="margin:18px 0 0;font-size:13px;color:#6b6367">الدفع يدوي. أكّد الحجز من لوحة التحكم بعد استلام المبلغ.</p>
  </div></body></html>`;
}

/** Best effort: returns false on missing config or provider failure and never throws. */
export async function sendBookingNotification(input: BookingEmailInput): Promise<boolean> {
  if (!emailConfigured()) return false;
  const key = process.env.RESEND_API_KEY as string;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [process.env.ADMIN_NOTIFICATION_EMAIL],
        reply_to: input.email,
        subject: bookingEmailSubject(input),
        html: bookingEmailHtml(input),
      }),
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
