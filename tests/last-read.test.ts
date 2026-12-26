// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import type { StoredBook } from "@/lib/db";
import { forgetPlace, setPlace } from "@/lib/stored";
import { lastRead } from "@/lib/use-books";

const book = (id: string, addedAt: number): StoredBook => ({
  addedAt,
  book: { id, title: id, author: "", sourceLang: "hi", chapters: [] },
});

it("puts the book read last first, whatever was added since", () => {
  const books = [book("new", 3), book("middle", 2), book("old", 1)];
  const first = () => lastRead(books)?.book.id;
  expect(lastRead([])).toBeUndefined();
  // Nothing opened yet.
  expect(first()).toBe("new");
  // Opened before the time was kept.
  localStorage.setItem("burrow-place-old", "/book/old/c1#a");
  vi.useFakeTimers({ now: 1000 });
  forgetPlace("middle");
  setPlace("old", "/book/old/c1#a");
  expect(first()).toBe("old");
  vi.setSystemTime(2000);
  setPlace("middle", "/book/middle/c1#a");
  expect(first()).toBe("middle");
  // Going back to the same place counts too.
  vi.setSystemTime(3000);
  setPlace("old", "/book/old/c1#a");
  expect(first()).toBe("old");
  // The demo isn't one of the reader's books.
  vi.setSystemTime(4000);
  setPlace("alice", "/alice/c1#a");
  expect(first()).toBe("old");
  forgetPlace("old");
  expect(first()).toBe("middle");
  vi.useRealTimers();
});
