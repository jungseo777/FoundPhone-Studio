import { describe, it, expect } from "vitest";
import { createWork } from "./demo";
import { validateWork, dedupeWorkMedia } from "./schema";

const longAvatar = "data:image/jpeg;base64," + "A".repeat(6000);
const longPhoto = "data:image/jpeg;base64," + "B".repeat(6000);

function workWithRepeatedAvatar() {
  const w = createWork();
  const items = Object.values(w.data).flat();
  items[0].avatar = longAvatar;
  items[1].avatar = longAvatar;
  items[2].avatar = longAvatar;
  items[0].media = longPhoto;
  return w;
}

describe("media reference dedupe", () => {
  it("stores a repeated long data URL once and expands it back on load", () => {
    const w = workWithRepeatedAvatar();
    const deduped = dedupeWorkMedia(w);
    expect(Object.values(deduped.mediaRefs)).toEqual([longAvatar]);
    const serialized = JSON.stringify(deduped);
    expect(serialized.length).toBeLessThan(JSON.stringify(w).length);
    expect(serialized).toContain("foundphone-media-ref:m1");
    const restored = validateWork(JSON.parse(serialized));
    const items = Object.values(restored.data).flat();
    expect(items[0].avatar).toBe(longAvatar);
    expect(items[1].avatar).toBe(longAvatar);
    expect(items[2].avatar).toBe(longAvatar);
    expect(restored.mediaRefs).toEqual({});
  });

  it("keeps media that appears only once inline", () => {
    const w = workWithRepeatedAvatar();
    const deduped = dedupeWorkMedia(w);
    const items = Object.values(deduped.data).flat();
    expect(items[0].media).toBe(longPhoto);
  });

  it("leaves short repeated strings alone", () => {
    const w = createWork();
    const items = Object.values(w.data).flat();
    items[0].avatar = "data:image/png;base64,AAAA";
    items[1].avatar = "data:image/png;base64,AAAA";
    const deduped = dedupeWorkMedia(w);
    expect(deduped.mediaRefs).toEqual({});
    expect(Object.values(deduped.data).flat()[0].avatar).toBe(
      "data:image/png;base64,AAAA",
    );
  });

  it("still loads works saved before mediaRefs existed", () => {
    const w = createWork();
    const raw = JSON.parse(JSON.stringify(w));
    delete raw.mediaRefs;
    const restored = validateWork(raw);
    expect(restored.title).toBe(w.title);
    expect(restored.mediaRefs).toEqual({});
  });

  it("does not mutate the in-memory work it dedupes", () => {
    const w = workWithRepeatedAvatar();
    dedupeWorkMedia(w);
    expect(Object.values(w.data).flat()[0].avatar).toBe(longAvatar);
    expect(w.mediaRefs).toEqual({});
  });
});
