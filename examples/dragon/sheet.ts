import { defineAtlas, frameClip } from "../../src/index.ts";

// Transparent gutters separate frames under bilinear sampling on WebGL.
export const sheet = defineAtlas(512, 128, {
  left: [2, 4, 64, 112], leanLeft: [70, 4, 64, 112], straight: [138, 4, 64, 112],
  leanRight: [206, 4, 64, 112], right: [274, 4, 64, 112],
  ripple: [344, 2, 136, 80], stone: [344, 86, 40, 36], rock: [388, 86, 40, 36],
  bubble: [432, 86, 16, 16], petal: [454, 86, 30, 22], glint: [488, 86, 20, 20],
});
export const frames = sheet.frames;
export const poses = [frames.left, frames.leanLeft, frames.straight, frames.leanRight, frames.right];
export const swim = frameClip(poses, 3, "pingpong");
