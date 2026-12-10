import { expect, test } from "bun:test";
import { verseKeyOf } from "./verse-actions";
test("verse key from a word or verse key", () => { expect(verseKeyOf("2:255:7")).toBe("2:255"); expect(verseKeyOf("2:255")).toBe("2:255"); });
