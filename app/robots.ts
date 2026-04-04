import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://badyauni.edu.eg";

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/article/*", "/browse"],
      disallow: [
        "/dashboard/", 
        "/dashboard/*", 
        "/auth/", 
        "/auth/*", 
        "/api/*"
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
