import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dubai Job Hunt",
    short_name: "Job Hunt",
    description: "Personal job search command center for Dubai.",
    start_url: "/",
    display: "standalone",
    background_color: "#F3F5F3",
    theme_color: "#0C2A31",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
