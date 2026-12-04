import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;

function ellipsePath(radiusX, radiusY, offsetX = 0, offsetY = 0) {
  const shape = new THREE.Shape();
  shape.absellipse(offsetX, offsetY, radiusX, radiusY, 0, TAU, false, 0);
  return shape;
}

function ovalRing(outerX, outerY, innerX, innerY, depth, bevel, steps = 4) {
  const shape = ellipsePath(outerX, outerY);
  const opening = ellipsePath(innerX, innerY);
  shape.holes.push(opening);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSegments: bevel > 0 ? 3 : 0,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: steps * 8,
  });
  geometry.translate(0, 0, -depth * 0.5);
  geometry.computeVertexNormals();
  return geometry;
}

function ovalDisc(radiusX, radiusY, depth, bevel = 0.025) {
  const geometry = new THREE.ExtrudeGeometry(ellipsePath(radiusX, radiusY), {
    depth,
    bevelEnabled: bevel > 0,
    bevelSegments: 3,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 48,
  });
  geometry.translate(0, 0, -depth * 0.5);
  geometry.computeVertexNormals();
  return geometry;
}

function scrollTube(points, material, radius = 0.019) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const geometry = new THREE.TubeGeometry(curve, 52, radius, 7, false);
  return new THREE.Mesh(geometry, material);
}

function acanthusLeaf(width, length, material, z = 0.34, flip = false) {
  const shape = new THREE.Shape();
  const sign = flip ? -1 : 1;
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-width * 0.05, sign * length * 0.31, -width * 0.83, sign * length * 0.6, -width * 0.48, sign * length);
  shape.bezierCurveTo(-width * 0.26, sign * length * 0.78, width * 0.12, sign * length * 0.83, 0, sign * length * 0.53);
  shape.bezierCurveTo(width * 0.46, sign * length * 0.91, width * 0.79, sign * length * 0.75, width * 0.54, sign * length * 0.45);
  shape.bezierCurveTo(width * 0.29, sign * length * 0.18, width * 0.12, sign * length * 0.09, 0, 0);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 12), material);
  mesh.position.z = z;
  return mesh;
}

function rosette(group, x, y, z, radius, materials) {
  const { gold, bright, shadow } = materials;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.84, 0.08, 24), gold);
  disc.position.set(x, y, z);
  disc.rotation.x = Math.PI / 2;
  group.add(disc);

  const center = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.29, 16, 12), bright);
  center.position.set(x, y, z + 0.065);
  center.scale.set(1, 1, 0.48);
  group.add(center);

  for (let i = 0; i < 8; i += 1) {
    const angle = i * TAU / 8;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.31, 14, 9), i % 2 === 0 ? bright : shadow);
    petal.position.set(x + Math.cos(angle) * radius * 0.54, y + Math.sin(angle) * radius * 0.54, z + 0.06);
    petal.scale.set(0.66, 1.22, 0.38);
    petal.rotation.z = angle - Math.PI / 2;
    group.add(petal);
  }
}

function batchStaticMeshes(group, excludedMaterials = new Set()) {
  const byMaterial = new Map();
  for (const mesh of [...group.children]) {
    if (!mesh.isMesh || !mesh.geometry || !mesh.material || Array.isArray(mesh.material) || excludedMaterials.has(mesh.material)) continue;
    const meshes = byMaterial.get(mesh.material) ?? [];
    meshes.push(mesh);
    byMaterial.set(mesh.material, meshes);
  }

  for (const [material, meshes] of byMaterial) {
    if (meshes.length < 2) continue;

    const sourceGeometries = [];
    for (const mesh of meshes) {
      mesh.updateMatrix();
      const geometry = mesh.geometry.clone();
      geometry.applyMatrix4(mesh.matrix);
      const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
      if (nonIndexed !== geometry) geometry.dispose();
      sourceGeometries.push(nonIndexed);
    }

    const merged = mergeGeometries(sourceGeometries, false);
    sourceGeometries.forEach((geometry) => geometry.dispose());
    if (!merged) continue;

    const batch = new THREE.Mesh(merged, material);
    batch.name = `Batched mirror details (${meshes.length})`;
    group.add(batch);
    meshes.forEach((mesh) => group.remove(mesh));

    // Dispose source geometry only when no remaining mesh still references it.
    const liveGeometries = new Set(group.children.filter((child) => child.isMesh).map((child) => child.geometry));
    for (const geometry of new Set(meshes.map((mesh) => mesh.geometry))) {
      if (!liveGeometries.has(geometry)) geometry.dispose();
    }
  }
}

function makeGlassMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#323844') },
      uSilver: { value: new THREE.Color('#b7c3cf') },
      uOxblood: { value: new THREE.Color('#43232d') },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        vView = viewPosition.xyz;
        gl_Position = projectionMatrix * viewPosition;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uSilver;
      uniform vec3 uOxblood;
      varying vec2 vUv;
      varying vec3 vView;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float value = 0.0, amplitude = 0.52;
        for (int i = 0; i < 4; i++) {
          value += amplitude * noise(p);
          p *= 2.03;
          amplitude *= 0.49;
        }
        return value;
      }
      void main() {
        vec2 p = vUv - 0.5;
        float edge = smoothstep(0.56, 0.23, length(p * vec2(0.92, 1.08)));
        float ripple = sin(p.y * 22.0 + uTime * 0.23 + fbm(p * 8.0) * 5.0) * 0.007;
        float warped = fbm((p + vec2(ripple, -ripple)) * 18.0);
        float foxing = smoothstep(0.71, 0.88, fbm(p * 48.0 + vec2(3.1, 7.7)));
        float fleck = smoothstep(0.84, 0.99, hash(floor(vUv * 220.0)));
        float silverGlint = pow(max(0.0, 1.0 - abs(p.x * 1.17 + p.y * 0.68 + ripple * 9.0)), 22.0);
        float depth = smoothstep(-0.28, 0.56, warped + ripple * 5.0);
        vec3 color = mix(uColor * 0.46, uSilver * 0.39, depth * 0.57);
        color = mix(color, uOxblood * 0.63, foxing * 0.37);
        color += uSilver * (silverGlint * 0.19 + fleck * 0.04);
        color *= mix(0.36, 0.98, edge);
        gl_FragColor = vec4(color, 0.93);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: false,
    side: THREE.DoubleSide,
    depthWrite: true,
  });
}

/**
 * A complete procedural portrait mirror facing +Z. Its ornate, stepped frame
 * is real bevelled geometry. The mercury glass carries its own restrained foxing.
 * The owner drives glassMaterial.uniforms.uTime.value from the shared RAF loop.
 */
export function createAntiqueMirror() {
  const group = new THREE.Group();
  group.name = 'The Haunted Mirror';

  const gold = new THREE.MeshStandardMaterial({
    color: '#765324',
    metalness: 0.84,
    roughness: 0.3,
  });
  const bronze = new THREE.MeshStandardMaterial({
    color: '#38251b',
    metalness: 0.69,
    roughness: 0.42,
  });
  const shadow = new THREE.MeshStandardMaterial({
    color: '#17101a',
    metalness: 0.63,
    roughness: 0.35,
  });
  const bright = new THREE.MeshStandardMaterial({
    color: '#c09a56',
    metalness: 0.8,
    roughness: 0.23,
  });
  const patina = new THREE.MeshStandardMaterial({
    color: '#344743',
    metalness: 0.72,
    roughness: 0.56,
  });
  const frameDepth = 0.34;

  const backing = new THREE.Mesh(ovalDisc(1.36, 1.91, 0.22), shadow);
  backing.position.z = -0.04;
  group.add(backing);

  const silhouette = new THREE.Mesh(ovalRing(1.31, 1.82, 0.92, 1.39, frameDepth, 0.055), bronze);
  silhouette.position.z = 0.055;
  group.add(silhouette);

  const outerProfile = new THREE.Mesh(ovalRing(1.32, 1.835, 1.22, 1.705, 0.37, 0.032), gold);
  outerProfile.position.z = 0.085;
  group.add(outerProfile);

  const darkChase = new THREE.Mesh(ovalRing(1.282, 1.794, 1.255, 1.766, 0.31, 0.012), shadow);
  darkChase.position.z = 0.102;
  group.add(darkChase);

  const midBeading = new THREE.Mesh(ovalRing(1.252, 1.764, 1.204, 1.716, 0.39, 0.02), bright);
  midBeading.position.z = 0.111;
  group.add(midBeading);

  const secondChase = new THREE.Mesh(ovalRing(1.207, 1.719, 1.179, 1.691, 0.31, 0.009), shadow);
  secondChase.position.z = 0.131;
  group.add(secondChase);

  const beadedRim = new THREE.Mesh(ovalRing(1.185, 1.697, 1.057, 1.522, 0.31, 0.023), gold);
  beadedRim.position.z = 0.16;
  group.add(beadedRim);

  const innerBrightRim = new THREE.Mesh(ovalRing(1.053, 1.52, 0.929, 1.397, 0.25, 0.022), bright);
  innerBrightRim.position.z = 0.229;
  group.add(innerBrightRim);

  const innerShadowLip = new THREE.Mesh(ovalRing(0.95, 1.418, 0.9, 1.367, 0.16, 0.014), shadow);
  innerShadowLip.position.z = 0.26;
  group.add(innerShadowLip);

  const glassMaterial = makeGlassMaterial();
  const glass = new THREE.Mesh(
    new THREE.ShapeGeometry(ellipsePath(0.902, 1.369), 64),
    glassMaterial,
  );
  glass.name = 'Foxed mercury glass';
  glass.position.set(0, 0, 0.145);
  group.add(glass);

  // A narrow inner glint follows the curve of the polished lip.
  const highlightCurve = new THREE.EllipseCurve(0, 0, 0.926, 1.393, Math.PI * 0.09, Math.PI * 0.91, false, 0);
  const highlight = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(highlightCurve.getPoints(72).map((p) => new THREE.Vector3(p.x, p.y, 0.318))), 144, 0.008, 6, false),
    new THREE.MeshStandardMaterial({ color: '#d5bb80', metalness: 0.92, roughness: 0.17 }),
  );
  group.add(highlight);

  // Raised beading with alternating light, shadow and patinated facets.
  const beads = [];
  const beadsPerSide = 92;
  for (let i = 0; i < beadsPerSide; i += 1) {
    const angle = TAU * i / beadsPerSide;
    const x = Math.cos(angle) * 1.222;
    const y = Math.sin(angle) * 1.728;
    const bead = new THREE.Mesh(new THREE.SphereGeometry(i % 8 === 0 ? 0.034 : 0.023, 10, 7), i % 16 === 0 ? patina : i % 2 === 0 ? bright : gold);
    bead.position.set(x, y, 0.331 + (i % 4 === 0 ? 0.008 : 0));
    bead.scale.set(0.82, 1.16, 0.48);
    bead.rotation.z = angle + Math.PI / 2;
    beads.push(bead);
  }
  group.add(...beads);

  // Acanthus shoulders curl around the oval and end in paired rococo scrolls.
  const leaves = [];
  for (const side of [-1, 1]) {
    for (const level of [-1, 1]) {
      const leaf = acanthusLeaf(0.22, 0.42, bright, 0.35, level < 0);
      leaf.position.set(side * 0.93, level * 1.18, 0.355);
      leaf.rotation.z = side < 0 ? 0.46 : Math.PI - 0.46;
      leaf.rotation.y = side * 0.2;
      leaves.push(leaf);

      const petal = acanthusLeaf(0.13, 0.25, gold, 0.365, level > 0);
      petal.position.set(side * 1.04, level * 1.34, 0.365);
      petal.rotation.z = side < 0 ? 0.85 : Math.PI - 0.85;
      leaves.push(petal);
    }
  }
  group.add(...leaves);

  const ornaments = [
    // Crown: fans and spiral flourishes rise above the portrait.
    scrollTube([[-0.34, 1.65, 0.37], [-0.34, 1.7, 0.4], [-0.52, 1.77, 0.4], [-0.7, 1.72, 0.39], [-0.73, 1.79, 0.39], [-0.61, 1.81, 0.39]], bright, 0.026),
    scrollTube([[0.34, 1.65, 0.37], [0.34, 1.7, 0.4], [0.52, 1.77, 0.4], [0.7, 1.72, 0.39], [0.73, 1.79, 0.39], [0.61, 1.81, 0.39]], bright, 0.026),
    scrollTube([[-0.53, 1.62, 0.36], [-0.41, 1.7, 0.4], [-0.22, 1.75, 0.4], [0, 1.77, 0.39], [0.22, 1.75, 0.4], [0.41, 1.7, 0.4], [0.53, 1.62, 0.36]], gold, 0.031),
    scrollTube([[-0.18, 1.68, 0.4], [-0.31, 1.72, 0.4], [-0.25, 1.8, 0.4], [-0.08, 1.81, 0.4], [0, 1.73, 0.4]], bright, 0.024),
    scrollTube([[0.18, 1.68, 0.4], [0.31, 1.72, 0.4], [0.25, 1.8, 0.4], [0.08, 1.81, 0.4], [0, 1.73, 0.4]], bright, 0.024),
    // Both sides carry reversed curls, leaves and small foliate branches.
    scrollTube([[1.02, 1.11, 0.36], [1.16, 1.2, 0.39], [1.27, 1.1, 0.4], [1.25, 0.96, 0.4], [1.15, 0.93, 0.4], [1.1, 1.01, 0.4]], bright, 0.028),
    scrollTube([[-1.02, 1.11, 0.36], [-1.16, 1.2, 0.39], [-1.27, 1.1, 0.4], [-1.25, 0.96, 0.4], [-1.15, 0.93, 0.4], [-1.1, 1.01, 0.4]], bright, 0.028),
    scrollTube([[1.04, -1.08, 0.36], [1.17, -1.18, 0.39], [1.27, -1.06, 0.4], [1.23, -0.92, 0.4], [1.14, -0.94, 0.4], [1.1, -1.01, 0.4]], bright, 0.028),
    scrollTube([[-1.04, -1.08, 0.36], [-1.17, -1.18, 0.39], [-1.27, -1.06, 0.4], [-1.23, -0.92, 0.4], [-1.14, -0.94, 0.4], [-1.1, -1.01, 0.4]], bright, 0.028),
    // Curling cartouche on the lower apron.
    scrollTube([[-0.72, -1.61, 0.37], [-0.74, -1.7, 0.4], [-0.6, -1.77, 0.4], [-0.42, -1.76, 0.4], [-0.4, -1.68, 0.4], [-0.5, -1.65, 0.4]], bright, 0.027),
    scrollTube([[0.72, -1.61, 0.37], [0.74, -1.7, 0.4], [0.6, -1.77, 0.4], [0.42, -1.76, 0.4], [0.4, -1.68, 0.4], [0.5, -1.65, 0.4]], bright, 0.027),
    scrollTube([[-0.58, -1.7, 0.4], [-0.32, -1.76, 0.41], [0, -1.79, 0.4], [0.32, -1.76, 0.41], [0.58, -1.7, 0.4]], gold, 0.031),
  ];
  ornaments.forEach((ornament) => group.add(ornament));

  rosette(group, 0, 1.7, 0.385, 0.12, { gold, bright, shadow });
  rosette(group, 0, -1.72, 0.395, 0.085, { gold, bright, shadow });
  rosette(group, -1.22, 0, 0.38, 0.065, { gold, bright, shadow });
  rosette(group, 1.22, 0, 0.38, 0.065, { gold, bright, shadow });

  const screwPoints = [];
  for (const y of [-1.52, -0.92, 0.92, 1.52]) {
    for (const x of [-1.19, 1.19]) screwPoints.push([x, y]);
  }
  for (const [x, y] of screwPoints) {
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.026, 12), bronze);
    screw.position.set(x, y, 0.347);
    screw.rotation.x = Math.PI / 2;
    group.add(screw);

    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 7), bright);
    pin.position.set(x, y, 0.371);
    group.add(pin);
  }

  const catches = [];
  for (let i = 0; i < 64; i += 1) {
    const angle = i * TAU / 64;
    const seed = Math.sin(i * 127.1 + 4.3) * 43758.5453;
    const noise = seed - Math.floor(seed);
    if (noise > 0.44) continue;
    const x = Math.cos(angle) * (1.114 + noise * 0.025);
    const y = Math.sin(angle) * (1.627 + noise * 0.025);
    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.009 + noise * 0.011, 8, 6), noise > 0.2 ? bright : shadow);
    catchlight.position.set(x, y, 0.354 + noise * 0.022);
    catches.push(catchlight);
  }
  group.add(...catches);

  // Every transform is baked into its geometry before batching. The mirror's
  // material groups remain separate, while repeated static relief becomes a
  // handful of draw calls. The glass shader stays on its own mesh.
  batchStaticMeshes(group, new Set([glassMaterial]));

  return { group, glassMaterial };
}
