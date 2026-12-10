import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/wishlist", "/cart", "/checkout"],
    },
    sitemap: "https://shopmate-ai.vercel.app/sitemap.xml",
  };
}
