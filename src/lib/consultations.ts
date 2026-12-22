export type SlotAvailability = "open" | "booked" | "closed" | "past";

export function siteTimeZone(): string {
  return process.env.NEXT_PUBLIC_TIMEZONE || "UTC";
}

/** A slot is only bookable while it is open and still in the future. */
export function slotAvailability(slot: { status: string; starts_at: string }, now: Date = new Date()): SlotAvailability {
  if (Number.isNaN(new Date(slot.starts_at).getTime())) return "closed";
  if (new Date(slot.starts_at).getTime() <= now.getTime()) return "past";
  if (slot.status === "booked") return "booked";
  if (slot.status === "closed") return "closed";
  return "open";
}

export function formatSlotDateTime(iso: string, lang: "ar" | "en" | "zh" = "ar"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(lang === "ar" ? "ar" : lang === "zh" ? "zh-CN" : "en", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: siteTimeZone(),
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

export function durationLabel(minutes: number, lang: "ar" | "en" | "zh" = "ar"): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const parts: string[] = [];
  if (hours) parts.push(lang === "ar" ? `${hours} ساعة` : lang === "zh" ? `${hours} 小时` : `${hours}h`);
  if (rest) parts.push(lang === "ar" ? `${rest} دقيقة` : lang === "zh" ? `${rest} 分钟` : `${rest}m`);
  return parts.join(" ") || `${minutes}m`;
}
