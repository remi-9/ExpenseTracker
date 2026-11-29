import { existsSync } from "node:fs";
import type { NextConfig } from "next";

// Background music is optional: drop your own file here and restart (see Sound in the README).
const MUSIC = "/audio/pokemon-center.mp3";

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_MUSIC_SRC: existsSync(`public${MUSIC}`) ? MUSIC : "" },
  // `next dev` would otherwise write an AGENTS.md of notes for AI coding tools into the repo.
  agentRules: false,
  experimental: {
    // How long the browser keeps a screen, in seconds, before asking the server for it again:
    // `dynamic` for one you have been on, `static` for one fetched ahead of the tap (the main
    // screens and the month before, see Prefetch in nav.tsx). Saving anything clears what is
    // kept, so your own changes show at once; a change made on another device can take this
    // long to appear.
    staleTimes: { dynamic: 60, static: 60 },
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
