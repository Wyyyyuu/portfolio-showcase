export const HERO_RENDER_ORDER = {
  interestGroup: 0,
  filler: 0,
  microphone: 1,
  headphones: 1,
  filmCamera: 2,
  camera: 2,
  portfolio: 3,
  codex: 4,
  portrait: 5,
  cap: 6,
} as const;

export function setInterestSpriteRenderOrder(
  group: { renderOrder: number },
  sprite: { renderOrder: number },
  spriteOrder: number,
) {
  // Three sorts transparent render items by ancestor groupOrder before mesh renderOrder.
  group.renderOrder = HERO_RENDER_ORDER.interestGroup;
  sprite.renderOrder = spriteOrder;
}
