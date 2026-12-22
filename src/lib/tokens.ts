/**
 * ============================================================
 * MALOOKY — DESIGN TOKENS (المصدر الوحيد للهوية البصرية)
 * ============================================================
 * Modern Artistic Editorial: هوية أحادية اللون من الشعار —
 * أسود حبري، فحمي، جرافيت، رمادي دافئ، عاجي دافئ، أبيض نقي،
 * ضباب فضي وحجر ناعم. البنية تأتي من الخطوط والمساحات السالبة.
 */

export const brand = {
  nameAr: "ملوكي",
  nameEn: "Malooky",
  taglineAr: "أكاديمية الكاليجرافيتي العربي",
  taglineEn: "Academy of Arabic Calligraffiti",
  /** يُدار أيضاً من إعدادات DASH (site_settings.whatsapp) */
  whatsapp: "",
  logoUrl: "/malooky-logo.jpg",
} as const;

export const palette = {
  inkBlack: "#111111",
  charcoal: "#252322",
  graphite: "#625D5B",
  warmGray: "#88817E",
  warmIvory: "#F5F2ED",
  pureWhite: "#FFFFFF",
  silverMist: "#D5D1CE",
  softStone: "#E8E4DF",
  /* Aliases kept for existing components */
  ivory: "#F5F2ED",
  ink: "#111111",
  inkDeep: "#111111",
  primary: "#252322",
  primaryDark: "#625D5B",
  primarySoft: "#E8E4DF",
  accent: "#111111",
  accentDark: "#625D5B",
  accentSoft: "#E8E4DF",
  stone: "#E8E4DF",
  brass: "#88817E",
  gold: "#88817E",
  goldInk: "#625D5B",
  bg: "#F5F2ED",
  bgDeep: "#E8E4DF",
  surface: "#FFFFFF",
  border: "#D5D1CE",
  lineStrong: "rgba(37,35,34,0.3)",
  muted: "#625D5B",
  success: "#3F6B45",
  danger: "#8A2E34",
  warning: "#9A6A2A",
  cream: "#F5F2ED",
} as const;

export const radii = {
  sm: "2px",
  md: "2px",
  lg: "4px",
  pill: "2px",
} as const;

export const shadows = {
  card: "none",
  pop: "0 24px 60px rgba(17,17,17,.18)",
} as const;

export const fonts = {
  head: '"Alexandria", "IBM Plex Sans Arabic", "Segoe UI", system-ui, sans-serif',
  body: '"IBM Plex Sans Arabic", "Segoe UI", system-ui, sans-serif',
  display: '"Amiri", "Alexandria", Georgia, serif',
  ui: '"IBM Plex Sans Arabic", "Segoe UI", system-ui, sans-serif',
  editorialLatin: '"Cormorant Garamond", Georgia, serif',
  uiLatin: '"Inter", system-ui, sans-serif',
  mono: '"IBM Plex Sans Arabic", "Segoe UI", system-ui, sans-serif',
} as const;

/**
 * إعدادات أمان الفيديو — Bunny Stream
 * الرابط موقّع وقصير الأجل، والتشفير HLS AES-128 يُفعَّل من إعدادات مكتبة Bunny
 * (Enable File DRM / HLS AES-128 + Token Authentication على الـ Pull Zone).
 */
export const videoSecurity = {
  tokenTtlSeconds: 60 * 60 * 4, // صلاحية رابط التشغيل الموقّع
  hlsAes128: true, // تفعيل HLS AES-128 (File DRM) في Bunny
  drm: { enabled: false, widevine: true, fairplay: true }, // DRM اختياري لاحقاً
  tokenRateLimit: { limit: 60, windowMs: 60_000 },
} as const;

export const payments = {
  currency: "USD",
  manualTransfer: { requireProof: true, requireWhatsapp: true },
  donations: { presets: [5, 10, 25, 50, 100] },
} as const;
