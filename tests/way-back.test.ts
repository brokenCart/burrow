import { expect, it } from "vitest";
import { stepsBack } from "@/lib/way-back";

const at = (...paths: string[]) => paths.map((path) => `https://burrow.test${path}`);

it("goes back to the last visit of a page, whichever card it was at", () => {
  expect(stepsBack(at("/", "/alice/c1#one", "/alice/c1/one"), 2, "/alice/c1")).toBe(-1);
  expect(stepsBack(at("/alice/c1", "/", "/alice/c1#two", "/alice/c1/two", "/alice/c1/three"), 4, "/alice/c1")).toBe(-2);
});

it("doesn't go back to a page that the reader didn't come from", () => {
  expect(stepsBack(at("/alice/c1/one"), 0, "/alice/c1")).toBe(0);
  expect(stepsBack(at("/alice/c1/one", "/alice/c1"), 0, "/alice/c1")).toBe(0);
  expect(stepsBack([null, ...at("/privacy")], 1, "/")).toBe(0);
});
