import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TURF — Music Mapped",
    short_name: "TURF",
    description:
      "Explore hip-hop, grime, reggae, afrobeats, latin, jazz, and blues mapped to the exact streets and blocks where they were born.",
    start_url: "/",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
