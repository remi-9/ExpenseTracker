// Serves a PokeAPI sprite from this app's own address, marked as never changing, so the
// browser (and the CDN in front of the app) keeps it instead of asking GitHub every visit.
// Only plain image paths inside the sprites repository are served (see lib/sprites.ts).
import { upstreamSprite } from "@/lib/sprites";

const YEAR = 60 * 60 * 24 * 365;

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const address = upstreamSprite((await params).path);
  if (!address) return new Response("Not a sprite.", { status: 404 });
  const upstream = await fetch(address, { cache: "no-store" }).catch(() => null);
  if (!upstream?.ok) {
    // A sprite that is missing, or GitHub not answering: say so, and let it be asked for again soon.
    return new Response("Sprite not found.", { status: upstream?.status === 404 ? 404 : 502, headers: { "Cache-Control": "public, max-age=60" } });
  }
  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "image/png",
      "Cache-Control": `public, max-age=${YEAR}, s-maxage=${YEAR}, immutable`,
    },
  });
}
