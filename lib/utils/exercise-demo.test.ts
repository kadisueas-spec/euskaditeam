import { test } from "node:test";
import assert from "node:assert/strict";
import { pickDemoSource } from "@/lib/utils/exercise-demo";

const all = { videoFileUrl: "https://x/v.mp4", gifUrl: "https://x/g.gif", videoId: "abcdefghijk" };
const ok = { video: false, gif: false };

test("pickDemoSource: el video propio va primero", () => {
  assert.equal(pickDemoSource(all, ok), "video");
});

test("pickDemoSource: si el video falla cae al GIF, y si el GIF falla a YouTube", () => {
  assert.equal(pickDemoSource(all, { video: true, gif: false }), "gif");
  assert.equal(pickDemoSource(all, { video: true, gif: true }), "youtube");
});

test("pickDemoSource: sin video propio usa el GIF; sin GIF, YouTube", () => {
  assert.equal(pickDemoSource({ ...all, videoFileUrl: null }, ok), "gif");
  assert.equal(pickDemoSource({ ...all, videoFileUrl: null, gifUrl: null }, ok), "youtube");
});

test("pickDemoSource: video que falla sin GIF va directo a YouTube", () => {
  assert.equal(pickDemoSource({ ...all, gifUrl: null }, { video: true, gif: false }), "youtube");
});

test("pickDemoSource: nada cargado o todo fallado sin YouTube → nada", () => {
  assert.equal(pickDemoSource({ videoFileUrl: null, gifUrl: null, videoId: null }, ok), null);
  assert.equal(pickDemoSource({ ...all, videoId: null }, { video: true, gif: true }), null);
});
