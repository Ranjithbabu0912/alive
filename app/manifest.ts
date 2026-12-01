import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Alive",
    short_name: "Alive",
    description:
      "Turn printed photos, cards, and artwork into interactive WebAR video experiences directly in the mobile browser—no app download required.",
    start_url: "/",
    display: "standalone",
    background_color: "#0B0F19",
    theme_color: "#06B6D4",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
