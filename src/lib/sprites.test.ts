import { describe, expect, test } from "bun:test";
import { sprite } from "./partners";
import { upstreamSprite } from "./sprites";

describe("where a sprite is fetched from", () => {
  test("a sprite path maps onto the PokeAPI sprites repository", () => {
    expect(upstreamSprite(["items", "poke-ball.png"])).toBe(
      "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/poke-ball.png",
    );
  });

  test("every address the app builds for a sprite is one the route serves", () => {
    const built = [sprite.pokemon(6), sprite.pokemon(6, true), sprite.back(25), sprite.still(1), sprite.badge(3), sprite.item("oran-berry"), sprite.icon(143)];
    for (const address of built) {
      expect(address.startsWith("/sprites/")).toBe(true);
      expect(upstreamSprite(address.slice("/sprites/".length).split("/"))).not.toBeNull();
    }
  });

  test("anything that is not a plain image path is refused", () => {
    expect(upstreamSprite(["..", "..", "README.md"])).toBeNull();
    expect(upstreamSprite(["items", "..", "secret.png"])).toBeNull();
    expect(upstreamSprite(["items", "poke-ball.png?x=1"])).toBeNull();
    expect(upstreamSprite(["items", "script.js"])).toBeNull();
    expect(upstreamSprite(["https:", "", "example.com", "a.png"])).toBeNull();
    expect(upstreamSprite([])).toBeNull();
  });
});
