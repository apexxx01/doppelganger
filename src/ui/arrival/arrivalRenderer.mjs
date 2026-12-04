import {
  ACESFilmicToneMapping, AmbientLight, Color, DirectionalLight, PerspectiveCamera,
  PointLight, Scene, SRGBColorSpace, WebGLRenderer,
} from 'three';
import { createAntiqueMirror } from './antiqueMirror.mjs';
import { createCandleAtmosphere } from './candleAtmosphere.mjs';

const AMBER = 0xff9c49;

export function createArrivalRenderer(canvas) {
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'low-power',
  });
  if (!context) return null;

  const rendererInfo = context.getExtension('WEBGL_debug_renderer_info');
  const device = rendererInfo ? String(context.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL)) : '';
  const pixelBudget = /swiftshader|llvmpipe|software/i.test(device) ? 330_000 : 1_450_000;
  const renderer = new WebGLRenderer({ canvas, context });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  const scene = new Scene();
  scene.background = new Color(0x070506);
  const camera = new PerspectiveCamera(37, 1, 0.05, 45);
  let cameraDistance = 6.3;

  const fill = new AmbientLight(0xb6aeba, 0.44);
  const rim = new DirectionalLight(0xc0c3d5, 1.12);
  rim.position.set(3.4, 3.1, -1.4);
  const candle = new PointLight(AMBER, 16, 13, 2);
  candle.position.set(-1.25, -1.14, 1.05);
  const ember = new PointLight(0xffb35d, 4.8, 11, 2);
  ember.position.set(-0.65, 0.42, 2.25);
  const mirror = createAntiqueMirror();
  const atmosphere = createCandleAtmosphere();
  scene.add(fill, rim, candle, ember, atmosphere.group, mirror.group);

  function resize(width, height, pixelRatio) {
    camera.aspect = width / height;
    const vertical = 2 * Math.tan(camera.fov * Math.PI / 360);
    cameraDistance = Math.max(6.5, 3.3 / (vertical * camera.aspect));
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(pixelRatio, Math.sqrt(pixelBudget / (width * height))));
    renderer.setSize(width, height, false);
  }

  function draw({ seconds, aimX, aimY, dolly, calm }) {
    const time = calm ? 0 : seconds;
    const lit = calm ? 1 : Math.min(1, Math.max(0, (time - 0.12) / 0.7));
    const flicker = calm ? 1 : 1 + 0.052 * Math.sin(time * 5) + 0.031 * Math.sin(time * 9.2 + 0.7);
    candle.intensity = (0.8 + 17 * lit) * flicker;
    ember.intensity = 4.8 * lit;
    fill.intensity = 0.15 + 0.32 * lit;
    rim.intensity = 0.22 + 0.92 * lit;
    mirror.group.rotation.set(aimY * 0.13, aimX * 0.16, calm ? 0 : 0.009 * Math.sin(time * 0.72));
    mirror.group.position.y = calm ? 0 : 0.022 * Math.sin(time * 0.9);
    mirror.glassMaterial.uniforms.uTime.value = time;
    atmosphere.update(time, flicker * lit, calm);

    const advance = dolly ** 2.4;
    camera.position.set(-aimX * 0.33 * (1 - advance), aimY * 0.22 * (1 - advance), cameraDistance * (1 - advance) + 0.26 * advance);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }

  function dispose() {
    const geometries = new Set();
    const materials = new Set();
    scene.traverse((item) => {
      if (item.geometry) geometries.add(item.geometry);
      if (Array.isArray(item.material)) {
        for (const material of item.material) materials.add(material);
      } else if (item.material) {
        materials.add(item.material);
      }
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    renderer.dispose();
  }

  return { resize, draw, dispose };
}
