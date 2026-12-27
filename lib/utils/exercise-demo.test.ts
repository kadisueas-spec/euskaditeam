import { test } from "node:test";
import assert from "node:assert/strict";
import { pickDemoSource, videoWantsToPlay } from "@/lib/utils/exercise-demo";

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

const base = { userPaused: null, reducedMotion: false, autoplayBlocked: false };

test("videoWantsToPlay: sin tocar nada arranca solo", () => {
  assert.equal(videoWantsToPlay(base), true);
});

test("videoWantsToPlay: con movimiento reducido o autoplay bloqueado arranca pausado", () => {
  assert.equal(videoWantsToPlay({ ...base, reducedMotion: true }), false);
  assert.equal(videoWantsToPlay({ ...base, autoplayBlocked: true }), false);
});

test("videoWantsToPlay: la pausa del alumno se respeta y su play gana al movimiento reducido", () => {
  assert.equal(videoWantsToPlay({ ...base, userPaused: true }), false);
  assert.equal(videoWantsToPlay({ ...base, userPaused: false, reducedMotion: true }), true);
  assert.equal(videoWantsToPlay({ ...base, userPaused: false, autoplayBlocked: true }), true);
});
