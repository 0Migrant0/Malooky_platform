import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// يربط `next dev` بقاعدة D1 المحلية (env.DB) وتخزين R2 عبر إعداد تطوير مخصص فيه الربطات فقط.
// لا نستخدم freebuff.wrangler.jsonc هنا لأنه يشير إلى freebuff-sites-build/entry.js (ناتج بناء الإنتاج)؛
// تحميل workerd لهذا الملف يقفل .open-next و freebuff-sites-build على Windows فيفشل بناء النشر.
// البناء الإنتاجي لا يحتاجه، وتشغيله فيه يفتح منفذ wrangler ويعطل مجلد الأصول.
if (process.env.NODE_ENV === "development") {
  try {
    initOpenNextCloudflareForDev({ configPath: "./freebuff.dev.wrangler.jsonc" });
  } catch {
    // تطوير بلا wrangler: تعمل الصفحات وتظهر حالة «غير مهيأ» بدل الانهيار.
  }
}

const securityHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), display-capture=()" },
];

const nextConfig: NextConfig = {
  // Keep `next dev` artifacts separate from the production `next build` used by `next start`.
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  // Local .env uses http://127.0.0.1:3000; allow dev assets for that origin.
  allowedDevOrigins: ["127.0.0.1"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.bunny.net" },
      { protocol: "https", hostname: "**.supabase.co" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
