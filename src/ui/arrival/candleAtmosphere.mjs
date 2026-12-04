import * as THREE from 'three';

const flameVertexShader = /* glsl */ `
  uniform float uTime;
  varying vec3 vLocal;

  void main() {
    vLocal = position;

    float height = clamp(position.y / 0.48, 0.0, 1.0);
    float taper = smoothstep(0.0, 0.9, height);
    float sway = sin(uTime * 4.4 + position.y * 5.0) * 0.035
      + sin(uTime * 7.7 + position.y * 2.6) * 0.014;

    vec3 animated = position;
    animated.x += sway * taper;
    animated.z += sin(uTime * 3.1 + position.y * 3.8) * 0.013 * taper;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(animated, 1.0);
  }
`;

const flameFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  varying vec3 vLocal;

  void main() {
    float height = clamp(vLocal.y / 0.48, 0.0, 1.0);
    float radius = mix(0.14, 0.021, pow(height, 1.13));
    float distanceFromCore = abs(vLocal.x);
    float edge = 1.0 - smoothstep(radius * 0.42, radius, distanceFromCore);
    float baseFade = smoothstep(-0.02, 0.085, vLocal.y);
    float tipFade = 1.0 - smoothstep(0.31, 0.48, vLocal.y);
    float variation = 0.88 + 0.12 * sin(uTime * 8.1 + height * 14.0);
    float alpha = edge * baseFade * tipFade * variation * uStrength;

    vec3 ember = vec3(1.0, 0.25, 0.045);
    vec3 gold = vec3(1.0, 0.63, 0.20);
    vec3 cream = vec3(1.0, 0.92, 0.68);
    float core = 1.0 - smoothstep(0.0, radius * 0.58, distanceFromCore);
    vec3 color = mix(ember, gold, smoothstep(0.0, 0.35, height));
    color = mix(color, cream, core * (1.0 - height * 0.76));

    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const fogVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vUv = uv;
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vDepth = max(0.0, -viewPosition.z);
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const fogFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uScale;
  uniform float uFlow;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vDepth;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float cloud(vec2 p) {
    float sum = 0.0;
    float weight = 0.58;
    for (int octave = 0; octave < 4; octave++) {
      sum += noise(p) * weight;
      p = p * 2.03 + vec2(0.7, -0.43);
      weight *= 0.49;
    }
    return sum;
  }

  void main() {
    vec2 p = (vUv - 0.5) * uScale;
    p.x += uTime * uFlow;
    p.y += sin(uTime * 0.28 + vUv.x * 4.0) * 0.06;

    float vapor = cloud(p);
    float edgeX = smoothstep(0.0, 0.28, vUv.x) * smoothstep(0.0, 0.28, 1.0 - vUv.x);
    float edgeY = smoothstep(0.0, 0.34, vUv.y) * smoothstep(0.0, 0.34, 1.0 - vUv.y);
    float wisps = smoothstep(0.36, 0.75, vapor);
    float depthFade = 1.0 / (1.0 + vDepth * 0.065);
    float alpha = wisps * edgeX * edgeY * uOpacity * depthFade;
    vec3 tint = uColor * (0.78 + vapor * 0.44);

    gl_FragColor = vec4(tint, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const dustVertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aWarmth;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vWarmth;

  void main() {
    vec3 drift = position;
    drift.y += mod(uTime * (0.024 + aSize * 0.045) + position.x * 0.61, 2.4) - 1.2;
    drift.x += sin(uTime * 0.23 + position.y * 2.8) * 0.045;
    drift.z += sin(uTime * 0.31 + position.x * 4.4) * 0.025;

    vec4 mvPosition = modelViewMatrix * vec4(drift, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * 240.0 / max(1.0, -mvPosition.z), 0.75, 5.0);
    gl_Position = projectionMatrix * mvPosition;
    vWarmth = aWarmth;
  }
`;

const dustFragmentShader = /* glsl */ `
  varying float vWarmth;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float radius = length(p);
    float edge = 1.0 - smoothstep(0.13, 0.5, radius);
    float glint = 0.42 + 0.58 * (1.0 - smoothstep(0.0, 0.3, radius));
    float alpha = edge * glint * 0.67;
    vec3 coolAmber = vec3(0.78, 0.48, 0.18);
    vec3 candleGold = vec3(1.0, 0.77, 0.39);
    vec3 color = mix(coolAmber, candleGold, vWarmth);

    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function lathe(points, material, segments = 48) {
  return new THREE.Mesh(
    new THREE.LatheGeometry(points.map(([radius, height]) => new THREE.Vector2(radius, height)), segments),
    material,
  );
}

function makeHolder() {
  const holder = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({
    color: '#8f6530',
    metalness: 0.82,
    roughness: 0.28,
  });
  const highlight = new THREE.MeshStandardMaterial({
    color: '#e4b867',
    metalness: 0.87,
    roughness: 0.22,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: '#473522',
    metalness: 0.71,
    roughness: 0.37,
  });

  const foot = lathe([
    [0.0, 0.008], [0.105, 0.008], [0.135, 0.028], [0.142, 0.048],
    [0.127, 0.061], [0.12, 0.074], [0.087, 0.091], [0.058, 0.105],
    [0.052, 0.117], [0.045, 0.124], [0.0, 0.124],
  ], brass);
  holder.add(foot);

  const raisedFoot = lathe([
    [0.051, 0.107], [0.061, 0.112], [0.061, 0.12], [0.049, 0.126], [0.0, 0.126],
  ], highlight);
  holder.add(raisedFoot);

  const baluster = lathe([
    [0.024, 0.105], [0.031, 0.123], [0.031, 0.145], [0.025, 0.162],
    [0.022, 0.182], [0.025, 0.2], [0.032, 0.218], [0.032, 0.236],
    [0.022, 0.25], [0.019, 0.3], [0.023, 0.35], [0.031, 0.37],
    [0.031, 0.39], [0.022, 0.409], [0.02, 0.485], [0.027, 0.502],
    [0.034, 0.512], [0.034, 0.53], [0.021, 0.541], [0.0, 0.541],
  ], brass);
  holder.add(baluster);

  const details = [0.142, 0.164, 0.224, 0.244, 0.365, 0.388, 0.507, 0.53];
  for (const height of details) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0045, 8, 40), highlight);
    ring.position.y = height;
    ring.rotation.x = Math.PI / 2;
    holder.add(ring);
  }

  const dripDish = lathe([
    [0.0, 0.507], [0.045, 0.507], [0.056, 0.513], [0.065, 0.526],
    [0.09, 0.54], [0.126, 0.553], [0.15, 0.558], [0.157, 0.568],
    [0.153, 0.579], [0.14, 0.58], [0.122, 0.569], [0.091, 0.558],
    [0.067, 0.553], [0.04, 0.552], [0.0, 0.552],
  ], brass);
  holder.add(dripDish);

  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.154, 0.007, 8, 56), highlight);
  lip.position.y = 0.572;
  lip.rotation.x = Math.PI / 2;
  holder.add(lip);

  const socket = lathe([
    [0.0, 0.56], [0.066, 0.56], [0.076, 0.572], [0.074, 0.595],
    [0.066, 0.604], [0.0, 0.604],
  ], darkMetal);
  holder.add(socket);

  const socketRim = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.0045, 8, 48), highlight);
  socketRim.position.y = 0.592;
  socketRim.rotation.x = Math.PI / 2;
  holder.add(socketRim);

  const beeswax = new THREE.MeshStandardMaterial({
    color: '#b59b6b',
    roughness: 0.79,
    metalness: 0.01,
  });
  const waxBody = lathe([
    [0.0, 0.592], [0.047, 0.592], [0.053, 0.604], [0.053, 0.63],
    [0.049, 0.66], [0.05, 0.73], [0.052, 0.92], [0.054, 1.035],
    [0.053, 1.074], [0.046, 1.085], [0.018, 1.083], [0.0, 1.081],
  ], beeswax);
  holder.add(waxBody);

  const waxDrips = new THREE.Group();
  const drips = [
    [-0.69, 0.018, 0.022, 0.077],
    [-1.81, -0.014, 0.024, 0.057],
    [2.39, 0.009, 0.018, 0.09],
    [0.32, 0.013, 0.021, 0.063],
  ];
  for (const [angle, offset, radius, dripHeight] of drips) {
    const candleDrip = new THREE.Mesh(
      new THREE.SphereGeometry(1, 12, 10),
      beeswax,
    );
    candleDrip.scale.set(radius, dripHeight, radius);
    candleDrip.position.set(
      0.0518 * Math.cos(angle) * (1 + offset),
      0.998 + dripHeight * 0.43,
      0.0518 * Math.sin(angle) * (1 + offset),
    );
    waxDrips.add(candleDrip);
  }
  holder.add(waxDrips);

  const wick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.005, 0.053, 7),
    new THREE.MeshBasicMaterial({ color: '#241814' }),
  );
  wick.position.set(0.004, 1.104, 0.003);
  wick.rotation.z = -0.16;
  holder.add(wick);

  const flame = new THREE.Mesh(
    new THREE.LatheGeometry([
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.068, 0.045),
      new THREE.Vector2(0.106, 0.13),
      new THREE.Vector2(0.098, 0.222),
      new THREE.Vector2(0.071, 0.327),
      new THREE.Vector2(0.038, 0.424),
      new THREE.Vector2(0.0, 0.48),
    ], 24),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uStrength: { value: 1 },
      },
      vertexShader: flameVertexShader,
      fragmentShader: flameFragmentShader,
    }),
  );
  flame.position.set(0.001, 1.105, 0.006);
  flame.frustumCulled = false;
  holder.add(flame);

  // The point light is intentionally left to the stage renderer's shared frame loop.
  const emberGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.092, 12, 10),
    new THREE.MeshBasicMaterial({
      color: '#ffb950',
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    }),
  );
  emberGlow.scale.set(1, 1.45, 1);
  emberGlow.position.set(0, 1.185, 0.003);
  holder.add(emberGlow);

  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.006, 7, 6), highlight);
  for (let index = 0; index < 8; index += 1) {
    const angle = (index / 8) * Math.PI * 2;
    pin.position.set(Math.cos(angle) * 0.113, 0.563, Math.sin(angle) * 0.113);
    holder.add(pin.clone());
  }

  // Add subtle handles to the lip to make its silhouette read at desktop distances.
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(
      new THREE.TorusGeometry(0.044, 0.0065, 8, 24, Math.PI * 0.86),
      brass,
    );
    arm.position.set(side * 0.141, 0.557, 0);
    arm.rotation.x = Math.PI / 2;
    arm.rotation.z = side < 0 ? Math.PI : 0;
    holder.add(arm);
  }

  // The flame is the uppermost local feature; placing the holder this low keeps it grounded.
  holder.scale.setScalar(0.72);
  holder.position.set(-1.3, -2.17, 0.65);
  holder.rotation.y = -0.12;
  holder.rotation.x = -0.035;
  holder.userData.update = (seconds, flameStrength) => {
    const material = flame.material;
    const calm = flameStrength <= 0;
    material.uniforms.uTime.value = calm ? 0 : seconds;
    material.uniforms.uStrength.value = flameStrength;
    flame.scale.x = calm ? 1 : 1 + Math.sin(seconds * 4.3) * 0.045;
    flame.scale.z = calm ? 1 : 1 + Math.sin(seconds * 3.2 + 1.2) * 0.035;
    flame.rotation.z = calm ? 0 : Math.sin(seconds * 2.6) * 0.065;
    emberGlow.material.opacity = calm ? 0.055 : 0.075 + flameStrength * 0.052;
  };

  return holder;
}

function makeFogPlane({ width, height, x, y, z, angle, opacity, scale, flow, color }) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uScale: { value: scale },
      uFlow: { value: flow },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: fogVertexShader,
    fragmentShader: fogFragmentShader,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  plane.position.set(x, y, z);
  plane.rotation.z = angle;
  plane.frustumCulled = false;
  return plane;
}

function makeDust(count = 210) {
  const random = (() => {
    let state = 0xced4a11;
    return () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  })();

  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const warmth = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const index = i * 3;
    const radius = 0.3 + Math.pow(random(), 0.58) * 3.1;
    const angle = random() * Math.PI * 2;
    positions[index] = Math.cos(angle) * radius;
    positions[index + 1] = (random() - 0.5) * 3.9;
    positions[index + 2] = (random() - 0.5) * 2.5 + 0.35;
    sizes[i] = 0.016 + random() * 0.026;
    warmth[i] = random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aWarmth', new THREE.BufferAttribute(warmth, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: dustVertexShader,
    fragmentShader: dustFragmentShader,
  });

  const motes = new THREE.Points(geometry, material);
  motes.frustumCulled = false;
  motes.renderOrder = 2;
  motes.userData.update = (seconds, flameStrength, pixelRatio) => {
    material.uniforms.uTime.value = seconds;
    material.uniforms.uPixelRatio.value = pixelRatio;
    motes.visible = true;
  };
  return motes;
}

/**
 * Warm ambient room elements for the arrival scene.
 *
 * Flame point-light animation and the application's single requestAnimationFrame loop
 * belong to the owner of this group. Call update() from that shared renderer callback.
 * Scene time and the Calm flag come from the stage renderer.
 */
export function createCandleAtmosphere() {
  const group = new THREE.Group();
  const candle = makeHolder();
  const dust = makeDust();
  const fog = [
    makeFogPlane({
      width: 4.2, height: 1.0, x: -0.75, y: -1.15, z: -1.72,
      angle: -0.075, opacity: 0.28, scale: 2.6, flow: 0.027, color: '#b58254',
    }),
    makeFogPlane({
      width: 4.8, height: 1.1, x: 0.46, y: -1.48, z: -1.22,
      angle: 0.055, opacity: 0.22, scale: 3.4, flow: -0.021, color: '#69536e',
    }),
    makeFogPlane({
      width: 3.5, height: 0.82, x: -0.37, y: 1.36, z: -0.96,
      angle: 0.025, opacity: 0.16, scale: 4.0, flow: 0.018, color: '#867088',
    }),
    makeFogPlane({
      width: 4.1, height: 0.85, x: 0.78, y: -1.76, z: -0.82,
      angle: -0.105, opacity: 0.22, scale: 2.9, flow: 0.024, color: '#86664b',
    }),
  ];

  group.add(...fog, candle, dust);
  const update = (seconds = 0, flameStrength = 1, calm = false) => {
    const strength = THREE.MathUtils.clamp(flameStrength, 0, 1);
    const elapsed = calm ? 0 : seconds;
    candle.userData.update(elapsed, strength);
    dust.userData.update(elapsed, strength, 1);
    dust.visible = !calm;
    for (const plane of fog) {
      plane.material.uniforms.uTime.value = elapsed;
      plane.material.uniforms.uOpacity.value = plane.userData.baseOpacity * (calm ? 0.54 : 0.72 + strength * 0.28);
    }
  };
  for (const plane of fog) plane.userData.baseOpacity = plane.material.uniforms.uOpacity.value;

  const dispose = () => {
    group.traverse((object) => {
      if (!object.isMesh && !object.isPoints) return;
      object.geometry.dispose();
      if (Array.isArray(object.material)) {
        for (const material of object.material) material.dispose();
      } else {
        object.material.dispose();
      }
    });
  };
  update(0, 1);
  return { group, update, dispose };
}
