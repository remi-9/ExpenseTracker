import { existsSync } from "node:fs";
import type { NextConfig } from "next";

// Background music is optional: drop your own file here and restart (see Sound in the README).
const MUSIC = "/audio/pokemon-center.mp3";

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_MUSIC_SRC: existsSync(`public${MUSIC}`) ? MUSIC : "" },
  experimental: {
    // A screen you have just been on is shown again from the browser for this many seconds
    // instead of being fetched again. Saving anything clears what is kept, so your own
    // changes show at once; a change made on another device can take this long to appear.
    staleTimes: { dynamic: 30 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
