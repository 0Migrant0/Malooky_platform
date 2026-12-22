import type { MetadataRoute } from "next";
import { supabaseAdmin } from "@/lib/supabase";
import { configuredSiteOrigin } from "@/lib/site-origin";
import { buildSitemapEntries, type SitemapCourse } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = configuredSiteOrigin();
  if (!origin) return [];

  let courses: SitemapCourse[] = [];
  try {
    const result = await supabaseAdmin()
      .from("courses")
      .select("slug,created_at")
      .eq("is_published", true)
      .eq("kind", "main")
      .order("sort");
    if (!result.error && Array.isArray(result.data)) courses = result.data as SitemapCourse[];
  } catch {
    courses = [];
  }

  return buildSitemapEntries(origin, courses);
}
