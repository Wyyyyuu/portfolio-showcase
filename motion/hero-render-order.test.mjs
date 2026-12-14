import assert from "node:assert/strict";
import test from "node:test";
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, Scene } from "three";
import { WebGLRenderList } from "../node_modules/three/src/renderers/webgl/WebGLRenderLists.js";
import { HERO_RENDER_ORDER, setInterestSpriteRenderOrder } from "../components/hero/hero-render-order.ts";

function addInterestSprite(scene, name, order) {
  const group = new Group();
  group.name = `${name}-group`;
  const sprite = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ transparent: true }));
  sprite.name = name;
  setInterestSpriteRenderOrder(group, sprite, order);
  group.add(sprite);
  scene.add(group);
}

function queueVisibleMeshes(object, renderList, inheritedGroupOrder = 0) {
  if (!object.visible) return;
  const groupOrder = object.isGroup ? object.renderOrder : inheritedGroupOrder;
  if (object.isMesh) {
    renderList.push(object, object.geometry, object.material, groupOrder, 0, null);
  }
  for (const child of object.children) queueVisibleMeshes(child, renderList, groupOrder);
}

test("Three's transparent render list draws every hero sprite before the face and cap", () => {
  const scene = new Scene();
  addInterestSprite(scene, "filler", HERO_RENDER_ORDER.filler);
  addInterestSprite(scene, "microphone", HERO_RENDER_ORDER.microphone);
  addInterestSprite(scene, "film-camera", HERO_RENDER_ORDER.filmCamera);
  addInterestSprite(scene, "portfolio", HERO_RENDER_ORDER.portfolio);
  addInterestSprite(scene, "codex", HERO_RENDER_ORDER.codex);

  const portrait = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ transparent: true }));
  portrait.name = "portrait";
  portrait.renderOrder = HERO_RENDER_ORDER.portrait;
  scene.add(portrait);

  const cap = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ transparent: true }));
  cap.name = "cap";
  cap.renderOrder = HERO_RENDER_ORDER.cap;
  scene.add(cap);

  const renderList = new WebGLRenderList();
  renderList.init();
  queueVisibleMeshes(scene, renderList);
  renderList.sort();

  assert.deepEqual(
    renderList.transparent.map(({ object }) => object.name),
    ["filler", "microphone", "film-camera", "portfolio", "codex", "portrait", "cap"],
  );
});
