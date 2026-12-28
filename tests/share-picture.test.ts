// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { sharePicture } from "@/lib/card-picture";

const blob = new Blob(["picture"], { type: "image/png" });
const share = () => sharePicture(blob, "burrow-c1.png", "I’m reading books on Burrow.");
const TEXT = `I’m reading books on Burrow.\n${location.origin}`;

const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
const writeText = vi.fn(async () => {});

beforeEach(() => {
  vi.clearAllMocks();
  URL.createObjectURL = () => "blob:picture";
  URL.revokeObjectURL = () => {};
  vi.stubGlobal("navigator", { clipboard: { writeText } });
});

it("shares the message and the link to Burrow with the picture", async () => {
  const open = vi.fn(async () => {});
  vi.stubGlobal("navigator", { canShare: () => true, share: open, clipboard: { writeText } });
  expect(await share()).toBe("shared");
  expect(open).toHaveBeenCalledWith({ files: [expect.objectContaining({ name: "burrow-c1.png" })], text: TEXT });
  expect(writeText).not.toHaveBeenCalled();
  expect(click).not.toHaveBeenCalled();
});

it("leaves everything alone when the reader closes the share menu", async () => {
  const open = vi.fn(() => Promise.reject(new DOMException("", "AbortError")));
  vi.stubGlobal("navigator", { canShare: () => true, share: open, clipboard: { writeText } });
  expect(await share()).toBe("shared");
  expect(writeText).not.toHaveBeenCalled();
  expect(click).not.toHaveBeenCalled();
});

it("downloads the picture and copies the message where pictures can't be shared", async () => {
  expect(await share()).toBe("copied");
  expect(writeText).toHaveBeenCalledWith(TEXT);
  expect(click).toHaveBeenCalledOnce();
});

it("still downloads the picture when the message can't be copied", async () => {
  writeText.mockRejectedValueOnce(new DOMException("", "NotAllowedError"));
  expect(await share()).toBe("downloaded");
  // Pages without a secure address have no clipboard.
  vi.stubGlobal("navigator", {});
  expect(await share()).toBe("downloaded");
  expect(click).toHaveBeenCalledTimes(2);
});
