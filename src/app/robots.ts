import type { MetadataRoute } from "next";
import { configuredSiteOrigin } from "@/lib/site-origin";
import { buildRobots } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return buildRobots(configuredSiteOrigin());
}
