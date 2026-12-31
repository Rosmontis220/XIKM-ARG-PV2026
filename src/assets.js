// GLB 资源加载（Blender 生成，见 tools/blender_models.py）+ ARG 贴图/头像预加载
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const MODEL_NAMES = ['chip', 'ship_hero', 'ship_carrier', 'engine_pod', 'tower', 'ring_station', 'platform', 'monolith', 'filing_office', 'review_chamber'];

// public/assets 下的位图（相对 document.baseURI，与 f_archive.js 的 ARC() 约定一致）
export const IMAGE_NAMES = [
  'arg/avatar_silverfish.jpg', 'arg/avatar_archivist.jpg', 'arg/favicon.png', 'arg/starfield.jpg',
  'arg/icons/erase.png', 'arg/icons/kaifa.png', 'arg/icons/shourong.png', 'arg/icons/hex.png', 'arg/icons/hash.png', 'arg/icons/god.png',
  'arg/icons/erase_ink.png', 'arg/icons/kaifa_ink.png', 'arg/icons/shourong_ink.png', 'arg/icons/hex_ink.png', 'arg/icons/hash_ink.png', 'arg/icons/god_ink.png',
  'arg/stamps/stamp_1.jpg', 'arg/stamps/stamp_2.jpg', 'arg/stamps/stamp_3.jpg',
  'arg/stamps/stamp_4.jpg', 'arg/stamps/stamp_5.jpg', 'arg/stamps/stamp_6.jpg',
  'arg/stamps/stamp_7.jpg', 'arg/stamps/stamp_8.jpg', 'arg/stamps/stamp_9.jpg',
];

function loadImages(app) {
  app.images = app.images || {};
  return Promise.all(IMAGE_NAMES.map((name) => new Promise((res) => {
    const img = new Image();
    img.onload = () => { app.images[name] = img; res(); };
    img.onerror = () => { console.warn('image load failed:', name); res(); };
    img.src = new URL('./assets/' + name, document.baseURI).href;
  })));
}

export async function loadModels(app) {
  const loader = new GLTFLoader();
  const base = new URL('./assets/models/', document.baseURI).href;
  await Promise.all([
    ...MODEL_NAMES.map(async (name) => {
      try {
        const gltf = await loader.loadAsync(base + name + '.glb');
        gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
        app.models[name] = gltf.scene;
      } catch (e) {
        console.warn('model load failed:', name, e);
      }
    }),
    loadImages(app),
  ]);
}
