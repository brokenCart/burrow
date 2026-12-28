// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { StoredBook } from "@/lib/db";
import type { Book } from "@/lib/types";
import { useBook } from "@/lib/use-book";

const store = vi.hoisted(() => ({ books: [] as unknown[] }));
vi.mock("@/lib/db", () => ({ getBook: vi.fn(async () => (store.books.length > 1 ? store.books.shift() : store.books[0])) }));
vi.mock("@/lib/add-book", () => ({ readAgain: vi.fn(async () => { throw new Error("The book has changed."); }) }));

const book = (title: string): Book => ({ id: "b1", title, sourceLang: "en", chapters: [] });

it("shows the new copy of a book that another tab has read again meanwhile", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  store.books = [
    { book: book("old"), addedAt: 1, readBy: 1 },
    { book: book("new"), addedAt: 1, readBy: 99 },
  ] satisfies StoredBook[];
  const seen: (string | undefined)[] = [];
  function Page() {
    seen.push(useBook("b1")?.title);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement(Page)));
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 20))));
  expect(seen.filter(Boolean)).toEqual(["new"]);
  await act(async () => root.unmount());
});
