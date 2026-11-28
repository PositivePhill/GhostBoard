import type { MetadataRoute } from "next";

// /admin is left out on purpose: crawlers must be able to read its noindex tag.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
  };
}
