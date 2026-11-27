// Sprites come from the PokeAPI project's public repository. GitHub lets a browser keep
// each for five minutes only, so they are asked for again on every visit. The app serves
// them from its own /sprites/ address instead (src/app/sprites), marked as never changing,
// so a browser fetches each one once.

const UPSTREAM = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites";
/** Lowercase names, digits and dashes, ending in an image: nothing that could leave the sprites folder. */
const PART = /^[a-z0-9-]+$/;
const FILE = /^[a-z0-9-]+\.(png|gif)$/;

/** The address a sprite path is fetched from, or null when the path is not a plain image path. */
export function upstreamSprite(path: string[]): string | null {
  const file = path[path.length - 1];
  if (!file || !FILE.test(file) || !path.slice(0, -1).every((part) => PART.test(part))) return null;
  return `${UPSTREAM}/${path.join("/")}`;
}
