// import React, { useEffect, useRef } from "react";
// import * as THREE from "three";
// import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
// import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
// import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
// import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
// import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

// export type IglooQuality = "auto" | "low" | "medium" | "high";

// export interface IglooBackgroundProps {
//   accentColor?: string;
//   quality?: IglooQuality;
//   intensity?: number;
//   interactive?: boolean;
//   paused?: boolean;
//   className?: string;
//   style?: React.CSSProperties;
// }

// /* =========================================================
//    QUALITY TIERS
//    ========================================================= */

// function resolveQuality(q: IglooQuality) {
//   let tier: IglooQuality = q;

//   if (tier === "auto") {
//     const mobile = window.matchMedia("(max-width: 768px)").matches;
//     const cores = navigator.hardwareConcurrency ?? 4;
//     tier = mobile || cores <= 4 ? "low" : cores <= 8 ? "medium" : "high";
//   }

//   switch (tier) {
//     case "low":
//       return {
//         dpr: 1.15,
//         dust: 700,
//         rings: 6,
//         shards: 10,
//         beams: 2,
//         bloom: false,
//       };
//     case "medium":
//       return {
//         dpr: 1.4,
//         dust: 1400,
//         rings: 9,
//         shards: 20,
//         beams: 3,
//         bloom: true,
//       };
//     default:
//       return {
//         dpr: 1.75,
//         dust: 2400,
//         rings: 13,
//         shards: 34,
//         beams: 4,
//         bloom: true,
//       };
//   }
// }

// /* =========================================================
//    SHARED GLSL — value noise / fbm
//    ========================================================= */

// const NOISE_GLSL = `
//   float hash21(vec2 p) {
//     p = fract(p * vec2(123.34, 456.21));
//     p += dot(p, p + 45.32);
//     return fract(p.x * p.y);
//   }

//   float vnoise(vec2 p) {
//     vec2 i = floor(p);
//     vec2 f = fract(p);
//     vec2 u = f * f * (3.0 - 2.0 * f);

//     float a = hash21(i);
//     float b = hash21(i + vec2(1.0, 0.0));
//     float c = hash21(i + vec2(0.0, 1.0));
//     float d = hash21(i + vec2(1.0, 1.0));

//     return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
//   }

//   float fbm(vec2 p) {
//     float v = 0.0;
//     float amp = 0.5;
//     for (int i = 0; i < 5; i++) {
//       v += amp * vnoise(p);
//       p *= 2.02;
//       amp *= 0.5;
//     }
//     return v;
//   }
// `;

// /* =========================================================
//    FINAL GRADE PASS
//    vignette + grain + edge chromatic aberration + lift
//    ========================================================= */

// const BackgroundGrade = {
//   uniforms: {
//     tDiffuse: { value: null as THREE.Texture | null },
//     uTime: { value: 0 },
//     uIntensity: { value: 1 },
//     uAccent: { value: new THREE.Color("#17a89a") },
//   },
//   vertexShader: `
//     varying vec2 vUv;
//     void main() {
//       vUv = uv;
//       gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
//     }
//   `,
//   fragmentShader: `
//     uniform sampler2D tDiffuse;
//     uniform float uTime;
//     uniform float uIntensity;
//     uniform vec3 uAccent;
//     varying vec2 vUv;

//     float hash(vec2 p) {
//       return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
//     }

//     void main() {
//       vec2 uv = vUv;
//       vec2 d = uv - 0.5;
//       float r = length(d);

//       // Subtle lens chromatic aberration that only shows near the edges.
//       float ca = 0.0022 * smoothstep(0.18, 0.78, r);
//       vec3 col;
//       col.r = texture2D(tDiffuse, uv + d * ca).r;
//       col.g = texture2D(tDiffuse, uv).g;
//       col.b = texture2D(tDiffuse, uv - d * ca).b;

//       // Cool shadow lift towards the brand accent.
//       float luma = dot(col, vec3(0.299, 0.587, 0.114));
//       col = mix(col, col + uAccent * 0.035, 1.0 - smoothstep(0.0, 0.35, luma));

//       // Filmic-ish contrast curve.
//       col = clamp(col, 0.0, 4.0);
//       col = pow(col, vec3(0.96));
//       col = (col - 0.5) * 1.075 + 0.5;

//       // Fine grain.
//       float grain = hash(uv * vec2(1440.0, 910.0) + fract(uTime) * 37.0) - 0.5;
//       col += grain * 0.016;

//       // Vignette.
//       float vignette = smoothstep(1.02, 0.24, r * 1.28);
//       col *= mix(0.42, 1.0, vignette);

//       gl_FragColor = vec4(max(col, 0.0) * uIntensity, 1.0);
//     }
//   `,
// };

// /* =========================================================
//    COMPONENT
//    ========================================================= */

// export const IglooBackground: React.FC<IglooBackgroundProps> = ({
//   accentColor = "#17a89a",
//   quality = "auto",
//   intensity = 1,
//   interactive = true,
//   paused = false,
//   className = "",
//   style,
// }) => {
//   const mountRef = useRef<HTMLDivElement | null>(null);
//   const pausedRef = useRef(paused);
//   const interactiveRef = useRef(interactive);
//   const intensityRef = useRef(intensity);

//   useEffect(() => {
//     pausedRef.current = paused;
//   }, [paused]);
//   useEffect(() => {
//     interactiveRef.current = interactive;
//   }, [interactive]);
//   useEffect(() => {
//     intensityRef.current = intensity;
//   }, [intensity]);

//   useEffect(() => {
//     const mount = mountRef.current;
//     if (!mount) return;

//     const reduced = window.matchMedia(
//       "(prefers-reduced-motion: reduce)",
//     ).matches;
//     const Q = resolveQuality(quality);

//     const width = Math.max(mount.clientWidth || window.innerWidth, 1);
//     const height = Math.max(mount.clientHeight || window.innerHeight, 1);

//     let renderer: THREE.WebGLRenderer;
//     try {
//       renderer = new THREE.WebGLRenderer({
//         antialias: Q.bloom,
//         alpha: false,
//         powerPreference: "high-performance",
//       });
//     } catch {
//       mount.dataset.webgl = "failed";
//       return;
//     }

//     renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.dpr));
//     renderer.setSize(width, height, false);
//     renderer.setClearColor(0x04070b, 1);
//     renderer.outputColorSpace = THREE.SRGBColorSpace;

//     Object.assign(renderer.domElement.style, {
//       position: "absolute",
//       inset: "0",
//       width: "100%",
//       height: "100%",
//       display: "block",
//       pointerEvents: "none",
//     });

//     mount.appendChild(renderer.domElement);

//     const scene = new THREE.Scene();
//     scene.fog = new THREE.FogExp2(0x04070b, 0.026);

//     const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
//     camera.position.set(0, 1.65, 11);

//     const world = new THREE.Group();
//     scene.add(world);

//     const accent = new THREE.Color(accentColor);

//     const trash: Array<{ dispose: () => void }> = [];
//     const track = <T extends { dispose: () => void }>(item: T) => {
//       trash.push(item);
//       return item;
//     };

//     /* -------------------------------------------------------
//        1. ATMOSPHERE DOME — aurora ribbons over deep midnight
//        ------------------------------------------------------- */

//     const domeGeo = track(new THREE.SphereGeometry(52, 48, 32));
//     const domeMat = track(
//       new THREE.ShaderMaterial({
//         side: THREE.BackSide,
//         depthWrite: false,
//         fog: false,
//         uniforms: {
//           uTime: { value: 0 },
//           uIntensity: { value: intensity },
//           uAccent: { value: accent.clone() },
//         },
//         vertexShader: `
//           varying vec3 vWorld;
//           void main() {
//             vec4 wp = modelMatrix * vec4(position, 1.0);
//             vWorld = wp.xyz;
//             gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
//           }
//         `,
//         fragmentShader: `
//           uniform float uTime;
//           uniform float uIntensity;
//           uniform vec3 uAccent;
//           varying vec3 vWorld;

//           ${NOISE_GLSL}

//           void main() {
//             vec3 dir = normalize(vWorld);
//             float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

//             // Base vertical gradient: ink black -> deep petrol blue.
//             vec3 deep = vec3(0.008, 0.016, 0.026);
//             vec3 mid  = vec3(0.020, 0.052, 0.070);
//             vec3 top  = vec3(0.012, 0.028, 0.046);
//             vec3 col = mix(deep, mid, smoothstep(0.18, 0.52, h));
//             col = mix(col, top, smoothstep(0.55, 0.98, h));

//             // Aurora curtains.
//             vec2 sky = vec2(atan(dir.z, dir.x) * 1.35, dir.y * 2.4);
//             float t = uTime * 0.035;

//             float band1 = fbm(sky * vec2(1.1, 2.2) + vec2(t, -t * 0.6));
//             float band2 = fbm(sky * vec2(2.3, 1.4) + vec2(-t * 0.8, t * 0.4) + 11.3);

//             float curtain = smoothstep(0.44, 0.92, band1 * 0.72 + band2 * 0.46);
//             float heightMask = smoothstep(-0.12, 0.55, dir.y) * (1.0 - smoothstep(0.72, 1.0, dir.y));

//             vec3 auroraA = uAccent * 1.25;
//             vec3 auroraB = vec3(0.16, 0.42, 0.72);
//             vec3 aurora = mix(auroraB, auroraA, curtain);

//             col += aurora * curtain * heightMask * 0.42;

//             // Horizon haze right behind the hero content.
//             float horizon = exp(-abs(dir.y + 0.03) * 7.5);
//             col += mix(vec3(0.05, 0.13, 0.17), uAccent * 0.6, 0.45) * horizon * 0.5;

//             // Distant stars.
//             vec2 sp = dir.xz / max(abs(dir.y) + 0.28, 0.28);
//             float star = pow(hash21(floor(sp * 190.0)), 62.0);
//             col += vec3(0.75, 0.86, 1.0) * star * smoothstep(0.05, 0.6, dir.y) * 0.9;

//             gl_FragColor = vec4(col * uIntensity, 1.0);
//           }
//         `,
//       }),
//     );
//     scene.add(new THREE.Mesh(domeGeo, domeMat));

//     /* -------------------------------------------------------
//        2. ICE FLOOR — radar rings + caustic shimmer
//        ------------------------------------------------------- */

//     const platform = new THREE.Group();
//     platform.rotation.x = -Math.PI / 2;
//     platform.position.y = -2.35;
//     world.add(platform);

//     const floorGeo = track(new THREE.CircleGeometry(15, 128));
//     const floorMat = track(
//       new THREE.ShaderMaterial({
//         transparent: true,
//         depthWrite: false,
//         fog: false,
//         blending: THREE.AdditiveBlending,
//         uniforms: {
//           uTime: { value: 0 },
//           uAccent: { value: accent.clone() },
//           uIntensity: { value: intensity },
//         },
//         vertexShader: `
//           varying vec2 vUv;
//           void main() {
//             vUv = uv;
//             gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
//           }
//         `,
//         fragmentShader: `
//           uniform float uTime;
//           uniform vec3 uAccent;
//           uniform float uIntensity;
//           varying vec2 vUv;

//           ${NOISE_GLSL}

//           void main() {
//             vec2 p = (vUv - 0.5) * 2.0;
//             float r = length(p);
//             if (r > 1.0) discard;

//             float a = atan(p.y, p.x);

//             // Concentric survey rings.
//             float rings = smoothstep(0.86, 1.0, sin(r * 46.0 - uTime * 0.35) * 0.5 + 0.5);

//             // Radial spokes.
//             float spokes = smoothstep(0.975, 1.0, sin(a * 24.0) * 0.5 + 0.5) * smoothstep(0.08, 0.9, r);

//             // Slow frost shimmer.
//             float frost = fbm(p * 3.4 + vec2(uTime * 0.03, -uTime * 0.02));

//             // Sweeping radar pulse.
//             float sweep = fract(uTime * 0.08);
//             float pulse = smoothstep(0.035, 0.0, abs(r - sweep * 1.05));

//             float fade = smoothstep(1.0, 0.12, r);
//             float inner = smoothstep(0.0, 0.24, r);

//             vec3 col = uAccent * (rings * 0.50 + spokes * 0.22 + pulse * 0.65);
//             col += vec3(0.36, 0.56, 0.72) * frost * 0.10;

//             float alpha = (rings * 0.42 + spokes * 0.2 + pulse * 0.5 + frost * 0.10) * fade * inner;

//             gl_FragColor = vec4(col * uIntensity, alpha * 0.9);
//           }
//         `,
//       }),
//     );
//     platform.add(new THREE.Mesh(floorGeo, floorMat));

//     // Crisp highlight rings stacked slightly above the floor shader.
//     const ringMaterial = track(
//       new THREE.MeshBasicMaterial({
//         color: 0xbfeef0,
//         transparent: true,
//         opacity: 0.12,
//         blending: THREE.AdditiveBlending,
//         depthWrite: false,
//         fog: false,
//       }),
//     );
//     for (let i = 0; i < Q.rings; i++) {
//       const radius = 2.1 + i * 0.85;
//       const geo = track(new THREE.RingGeometry(radius, radius + 0.006, 180));
//       const ring = new THREE.Mesh(geo, ringMaterial);
//       ring.position.y = 0.01 + i * 0.002;
//       platform.add(ring);
//     }

//     /* -------------------------------------------------------
//        3. HORIZON GLOW ARC behind the hero content
//        ------------------------------------------------------- */

//     const horizonGeo = track(new THREE.RingGeometry(4.2, 4.3, 180));
//     const horizonMat = track(
//       new THREE.MeshBasicMaterial({
//         color: accent.clone().lerp(new THREE.Color("#d8fbff"), 0.35),
//         transparent: true,
//         opacity: 0.34,
//         blending: THREE.AdditiveBlending,
//         depthWrite: false,
//         fog: false,
//       }),
//     );
//     const horizon = new THREE.Mesh(horizonGeo, horizonMat);
//     horizon.rotation.x = Math.PI / 2;
//     horizon.position.set(0, -1.0, -4.4);
//     horizon.scale.set(2.15, 1, 1);
//     world.add(horizon);

//     /* -------------------------------------------------------
//        4. LIGHT SHAFTS — soft volumetric columns
//        ------------------------------------------------------- */

//     const beamGeo = track(new THREE.PlaneGeometry(2.6, 22, 1, 1));
//     const beamMat = track(
//       new THREE.ShaderMaterial({
//         transparent: true,
//         depthWrite: false,
//         fog: false,
//         side: THREE.DoubleSide,
//         blending: THREE.AdditiveBlending,
//         uniforms: {
//           uTime: { value: 0 },
//           uAccent: { value: accent.clone() },
//           uIntensity: { value: intensity },
//         },
//         vertexShader: `
//           varying vec2 vUv;
//           void main() {
//             vUv = uv;
//             gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
//           }
//         `,
//         fragmentShader: `
//           uniform float uTime;
//           uniform vec3 uAccent;
//           uniform float uIntensity;
//           varying vec2 vUv;
//           void main() {
//             float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
//             float body = pow(clamp(across, 0.0, 1.0), 2.6);
//             float vert = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
//             float flicker = 0.72 + 0.28 * sin(uTime * 0.45 + vUv.y * 3.1);
//             float a = body * vert * flicker * 0.16;
//             vec3 col = mix(vec3(0.42, 0.72, 0.86), uAccent, 0.55);
//             gl_FragColor = vec4(col * uIntensity, a);
//           }
//         `,
//       }),
//     );

//     const beams: THREE.Mesh[] = [];
//     for (let i = 0; i < Q.beams; i++) {
//       const beam = new THREE.Mesh(beamGeo, beamMat);
//       const angle = (i / Q.beams) * Math.PI * 2 + 0.6;
//       beam.position.set(Math.cos(angle) * 5.4, 3.2, -4 + Math.sin(angle) * 2.6);
//       beam.rotation.z = (i % 2 === 0 ? 1 : -1) * (0.12 + i * 0.05);
//       beam.scale.setScalar(0.75 + (i % 3) * 0.3);
//       world.add(beam);
//       beams.push(beam);
//     }

//     /* -------------------------------------------------------
//        5. DUST / SNOW FIELD
//        ------------------------------------------------------- */

//     const dustCount = Q.dust;
//     const dustGeo = track(new THREE.BufferGeometry());
//     const dustPos = new Float32Array(dustCount * 3);
//     const dustSize = new Float32Array(dustCount);
//     const dustPhase = new Float32Array(dustCount);

//     for (let i = 0; i < dustCount; i++) {
//       const i3 = i * 3;
//       const radius = 2.2 + Math.pow(Math.random(), 0.65) * 15;
//       const angle = Math.random() * Math.PI * 2;

//       dustPos[i3] = Math.cos(angle) * radius;
//       dustPos[i3 + 1] = -2.2 + Math.random() * 12;
//       dustPos[i3 + 2] = -9 + Math.random() * 16;

//       dustSize[i] = 0.3 + Math.pow(Math.random(), 2.2) * 2.4;
//       dustPhase[i] = Math.random() * Math.PI * 2;
//     }

//     dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
//     dustGeo.setAttribute("aSize", new THREE.BufferAttribute(dustSize, 1));
//     dustGeo.setAttribute("aPhase", new THREE.BufferAttribute(dustPhase, 1));

//     const dustMat = track(
//       new THREE.ShaderMaterial({
//         transparent: true,
//         depthWrite: false,
//         fog: false,
//         blending: THREE.AdditiveBlending,
//         uniforms: {
//           uTime: { value: 0 },
//           uPixelRatio: { value: renderer.getPixelRatio() },
//           uIntensity: { value: intensity },
//           uAccent: { value: accent.clone() },
//         },
//         vertexShader: `
//           attribute float aSize;
//           attribute float aPhase;
//           uniform float uTime;
//           uniform float uPixelRatio;
//           varying float vAlpha;
//           varying float vPhase;

//           void main() {
//             vec3 p = position;
//             p.x += sin(uTime * 0.09 + aPhase) * 0.34;
//             p.y += sin(uTime * 0.13 + aPhase * 1.7) * 0.18
//                  + mod(uTime * 0.045 + aPhase, 1.0) * 0.0;
//             p.z += cos(uTime * 0.07 + aPhase * 0.8) * 0.28;

//             vec4 mv = modelViewMatrix * vec4(p, 1.0);
//             gl_PointSize = aSize * uPixelRatio * (26.0 / max(-mv.z, 1.0));
//             vAlpha = 0.16 + 0.30 * (0.5 + 0.5 * sin(aPhase * 3.0 + uTime * 0.55));
//             vPhase = aPhase;
//             gl_Position = projectionMatrix * mv;
//           }
//         `,
//         fragmentShader: `
//           uniform vec3 uAccent;
//           uniform float uIntensity;
//           varying float vAlpha;
//           varying float vPhase;
//           void main() {
//             float d = length(gl_PointCoord - 0.5);
//             if (d > 0.5) discard;
//             float core = smoothstep(0.5, 0.0, d);
//             vec3 tint = mix(vec3(0.82, 0.92, 1.0), uAccent + 0.25, step(0.72, fract(vPhase * 2.37)));
//             gl_FragColor = vec4(tint * uIntensity, core * core * vAlpha);
//           }
//         `,
//       }),
//     );

//     scene.add(new THREE.Points(dustGeo, dustMat));

//     /* -------------------------------------------------------
//        6. ICE CRYSTALS — instanced fresnel shards
//        ------------------------------------------------------- */

//     const shardGeo = track(new THREE.OctahedronGeometry(0.09, 0));
//     const shardSeeds = new Float32Array(Q.shards);
//     for (let i = 0; i < Q.shards; i++) shardSeeds[i] = Math.random();
//     shardGeo.setAttribute(
//       "aSeed",
//       new THREE.InstancedBufferAttribute(shardSeeds, 1),
//     );

//     const shardMat = track(
//       new THREE.ShaderMaterial({
//         transparent: true,
//         depthWrite: false,
//         fog: false,
//         blending: THREE.AdditiveBlending,
//         uniforms: {
//           uTime: { value: 0 },
//           uAccent: { value: accent.clone() },
//           uIntensity: { value: intensity },
//         },
//         vertexShader: `
//           attribute float aSeed;
//           uniform float uTime;
//           varying float vFresnel;
//           varying float vSeed;

//           void main() {
//             vec4 local = vec4(position, 1.0);
//             vec3 nrm = normal;

//             #ifdef USE_INSTANCING
//               local = instanceMatrix * local;
//               nrm = mat3(instanceMatrix) * nrm;
//             #endif

//             vec4 worldPos = modelMatrix * local;
//             vec3 worldNormal = normalize(mat3(modelMatrix) * nrm);
//             vec3 viewDir = normalize(cameraPosition - worldPos.xyz);

//             vFresnel = pow(1.0 - clamp(dot(worldNormal, viewDir), 0.0, 1.0), 2.0);
//             vSeed = aSeed;

//             gl_Position = projectionMatrix * viewMatrix * worldPos;
//           }
//         `,
//         fragmentShader: `
//           uniform float uTime;
//           uniform vec3 uAccent;
//           uniform float uIntensity;
//           varying float vFresnel;
//           varying float vSeed;

//           void main() {
//             float pulse = 0.55 + 0.45 * sin(uTime * 0.7 + vSeed * 21.0);
//             vec3 ice = mix(vec3(0.62, 0.82, 0.95), uAccent * 1.4, 0.45 + vSeed * 0.35);
//             vec3 col = ice * (0.20 + vFresnel * 1.55) * (0.55 + pulse * 0.65);
//             float a = (0.06 + vFresnel * 0.55) * (0.55 + pulse * 0.45);
//             gl_FragColor = vec4(col * uIntensity, a);
//           }
//         `,
//       }),
//     );

//     const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, Q.shards);
//     shardMesh.frustumCulled = false;
//     world.add(shardMesh);

//     const shardData = Array.from({ length: Q.shards }, () => ({
//       r: 3.4 + Math.random() * 5.4,
//       a: Math.random() * Math.PI * 2,
//       y: -1.6 + Math.random() * 6.6,
//       speed: (0.03 + Math.random() * 0.09) * (Math.random() > 0.5 ? 1 : -1),
//       scale: 0.45 + Math.random() * 1.9,
//       phase: Math.random() * Math.PI * 2,
//     }));
//     const dummy = new THREE.Object3D();

//     /* -------------------------------------------------------
//        7. POST PROCESSING
//        ------------------------------------------------------- */

//     const composer = new EffectComposer(renderer);
//     composer.addPass(new RenderPass(scene, camera));

//     const bloom = new UnrealBloomPass(
//       new THREE.Vector2(width, height),
//       0.62 * intensity,
//       0.85,
//       0.72,
//     );
//     if (Q.bloom) composer.addPass(bloom);

//     const grade = new ShaderPass(BackgroundGrade);
//     grade.uniforms.uIntensity.value = intensity;
//     grade.uniforms.uAccent.value = accent.clone();
//     composer.addPass(grade);

//     /* Correct linear -> sRGB conversion for the final blit. */
//     composer.addPass(new OutputPass());

//     /* -------------------------------------------------------
//        8. INTERACTION + LOOP
//        ------------------------------------------------------- */

//     const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

//     const onPointerMove = (event: PointerEvent) => {
//       if (!interactiveRef.current) return;
//       const rect = mount.getBoundingClientRect();
//       if (!rect.width || !rect.height) return;

//       mouse.tx = THREE.MathUtils.clamp(
//         ((event.clientX - rect.left) / rect.width) * 2 - 1,
//         -1,
//         1,
//       );
//       mouse.ty = THREE.MathUtils.clamp(
//         ((event.clientY - rect.top) / rect.height) * 2 - 1,
//         -1,
//         1,
//       );
//     };

//     const resetMouse = () => {
//       mouse.tx = 0;
//       mouse.ty = 0;
//     };

//     window.addEventListener("pointermove", onPointerMove, { passive: true });
//     window.addEventListener("blur", resetMouse);

//     const applySize = () => {
//       const w = Math.max(mount.clientWidth || window.innerWidth, 1);
//       const h = Math.max(mount.clientHeight || window.innerHeight, 1);

//       camera.aspect = w / h;
//       camera.updateProjectionMatrix();

//       renderer.setSize(w, h, false);
//       composer.setSize(w, h);
//       bloom.resolution.set(w, h);
//       dustMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
//     };

//     const ro = new ResizeObserver(applySize);
//     ro.observe(mount);

//     const clock = new THREE.Clock();
//     let raf = 0;
//     let running = true;

//     const loop = () => {
//       if (!running) return;
//       raf = requestAnimationFrame(loop);

//       const dt = Math.min(clock.getDelta(), 0.05);
//       if (pausedRef.current) return;

//       const time = clock.elapsedTime;
//       const I = intensityRef.current;

//       mouse.x += (mouse.tx - mouse.x) * 0.035;
//       mouse.y += (mouse.ty - mouse.y) * 0.035;

//       camera.position.x += (mouse.x * 0.75 - camera.position.x) * 0.03;
//       camera.position.y += (1.65 - mouse.y * 0.35 - camera.position.y) * 0.03;
//       camera.lookAt(0, 0.2, -2.8);

//       world.rotation.y +=
//         (reduced ? 0.0001 : 0.00035 + mouse.x * 0.0005) * dt * 60;
//       platform.rotation.z = Math.sin(time * 0.05) * 0.01 + mouse.x * 0.01;

//       horizonMat.opacity = 0.26 + Math.sin(time * 0.6) * 0.06;

//       domeMat.uniforms.uTime.value = time;
//       domeMat.uniforms.uIntensity.value = I;
//       floorMat.uniforms.uTime.value = time;
//       floorMat.uniforms.uIntensity.value = I;
//       beamMat.uniforms.uTime.value = time;
//       beamMat.uniforms.uIntensity.value = I;
//       dustMat.uniforms.uTime.value = time;
//       dustMat.uniforms.uIntensity.value = I;
//       shardMat.uniforms.uTime.value = time;
//       shardMat.uniforms.uIntensity.value = I;
//       grade.uniforms.uTime.value = time;
//       grade.uniforms.uIntensity.value = I;

//       if (Q.bloom) bloom.strength = 0.62 * I;

//       for (let i = 0; i < beams.length; i++) {
//         const beam = beams[i];
//         beam.rotation.y = time * 0.05 * (i % 2 === 0 ? 1 : -1) + i;
//       }

//       for (let i = 0; i < Q.shards; i++) {
//         const s = shardData[i];
//         s.a += s.speed * dt;

//         dummy.position.set(
//           Math.cos(s.a) * s.r,
//           s.y + Math.sin(time * 0.3 + s.phase) * 0.3,
//           -2.6 + Math.sin(s.a) * s.r * 0.5,
//         );
//         dummy.rotation.set(
//           time * 0.2 + s.phase,
//           time * 0.28 + s.phase,
//           time * 0.11,
//         );
//         dummy.scale.setScalar(s.scale);
//         dummy.updateMatrix();
//         shardMesh.setMatrixAt(i, dummy.matrix);
//       }
//       shardMesh.instanceMatrix.needsUpdate = true;

//       composer.render();
//     };

//     const onVisibility = () => {
//       if (document.hidden) {
//         running = false;
//         cancelAnimationFrame(raf);
//       } else if (!running) {
//         running = true;
//         clock.getDelta();
//         raf = requestAnimationFrame(loop);
//       }
//     };

//     document.addEventListener("visibilitychange", onVisibility);

//     if (reduced) {
//       mouse.x = 0;
//       mouse.y = 0;
//     }

//     raf = requestAnimationFrame(loop);

//     return () => {
//       running = false;
//       cancelAnimationFrame(raf);

//       ro.disconnect();
//       document.removeEventListener("visibilitychange", onVisibility);
//       window.removeEventListener("pointermove", onPointerMove);
//       window.removeEventListener("blur", resetMouse);

//       scene.traverse((object) => {
//         const obj = object as THREE.Mesh;
//         if (obj.geometry) obj.geometry.dispose();
//         const mat = obj.material;
//         if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
//         else if (mat) mat.dispose();
//       });

//       trash.forEach((item) => item.dispose());
//       composer.dispose();
//       renderer.dispose();
//       renderer.forceContextLoss();

//       if (mount.contains(renderer.domElement)) {
//         mount.removeChild(renderer.domElement);
//       }
//     };
//   }, [accentColor, quality]);

//   return (
//     <div
//       ref={mountRef}
//       aria-hidden="true"
//       className={`absolute inset-0 h-full w-full overflow-hidden pointer-events-none ${className}`}
//       style={{
//         background:
//           "radial-gradient(120% 85% at 50% 8%, rgba(18,52,60,0.92), rgba(6,14,20,0.96) 46%, #04070b 100%)",
//         ...style,
//       }}
//     />
//   );
// };

// export default IglooBackground;

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

export type IglooQuality = "auto" | "low" | "medium" | "high";

export interface IglooBackgroundProps {
  accentColor?: string;
  quality?: IglooQuality;
  intensity?: number;
  interactive?: boolean;
  paused?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/* =========================================================
   QUALITY TIERS
   ========================================================= */

function resolveQuality(q: IglooQuality) {
  let tier: IglooQuality = q;

  if (tier === "auto") {
    const mobile = window.matchMedia("(max-width: 768px)").matches;
    const cores = navigator.hardwareConcurrency ?? 4;
    tier = mobile || cores <= 4 ? "low" : cores <= 8 ? "medium" : "high";
  }

  switch (tier) {
    case "low":
      return {
        dpr: 1.15,
        dust: 700,
        rings: 6,
        shards: 10,
        beams: 2,
        bloom: false,
      };
    case "medium":
      return {
        dpr: 1.4,
        dust: 1400,
        rings: 9,
        shards: 20,
        beams: 3,
        bloom: true,
      };
    default:
      return {
        dpr: 1.75,
        dust: 2400,
        rings: 13,
        shards: 34,
        beams: 4,
        bloom: true,
      };
  }
}

/* =========================================================
   SHARED GLSL — value noise / fbm
   ========================================================= */

const NOISE_GLSL = `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);

    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 5; i++) {
      v += amp * vnoise(p);
      p *= 2.02;
      amp *= 0.5;
    }
    return v;
  }
`;

/* =========================================================
   FINAL GRADE PASS
   ========================================================= */

const BackgroundGrade = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uIntensity: { value: 1 },
    uAccent: { value: new THREE.Color("#17a89a") },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uIntensity;
    uniform vec3 uAccent;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec2 uv = vUv;
      vec2 d = uv - 0.5;
      float r = length(d);

      float ca = 0.0022 * smoothstep(0.18, 0.78, r);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + d * ca).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - d * ca).b;

      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, col + uAccent * 0.035, 1.0 - smoothstep(0.0, 0.35, luma));

      col = clamp(col, 0.0, 4.0);
      col = pow(col, vec3(0.96));
      col = (col - 0.5) * 1.075 + 0.5;

      float grain = hash(uv * vec2(1440.0, 910.0) + fract(uTime) * 37.0) - 0.5;
      col += grain * 0.016;

      float vignette = smoothstep(1.02, 0.24, r * 1.28);
      col *= mix(0.42, 1.0, vignette);

      gl_FragColor = vec4(max(col, 0.0) * uIntensity, 1.0);
    }
  `,
};

/* =========================================================
   COMPONENT
   ========================================================= */

export const IglooBackground: React.FC<IglooBackgroundProps> = ({
  accentColor = "#17a89a",
  quality = "auto",
  intensity = 1,
  interactive = true,
  paused = false,
  className = "",
  style,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  const interactiveRef = useRef(interactive);
  const intensityRef = useRef(intensity);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    interactiveRef.current = interactive;
  }, [interactive]);
  useEffect(() => {
    intensityRef.current = intensity;
  }, [intensity]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const Q = resolveQuality(quality);

    const width = Math.max(mount.clientWidth || window.innerWidth, 1);
    const height = Math.max(mount.clientHeight || window.innerHeight, 1);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: Q.bloom,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      mount.dataset.webgl = "failed";
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x04070b, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    Object.assign(renderer.domElement.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      display: "block",
      pointerEvents: "none",
    });

    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x04070b, 0.026);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    camera.position.set(0, 1.65, 11);

    const world = new THREE.Group();
    scene.add(world);

    const accent = new THREE.Color(accentColor);

    const trash: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T) => {
      trash.push(item);
      return item;
    };

    /* Atmosphere Dome */
    const domeGeo = track(new THREE.SphereGeometry(52, 48, 32));
    const domeMat = track(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: intensity },
          uAccent: { value: accent.clone() },
        },
        vertexShader: `
          varying vec3 vWorld;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorld = wp.xyz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uIntensity;
          uniform vec3 uAccent;
          varying vec3 vWorld;

          ${NOISE_GLSL}

          void main() {
            vec3 dir = normalize(vWorld);
            float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

            vec3 deep = vec3(0.008, 0.016, 0.026);
            vec3 mid  = vec3(0.020, 0.052, 0.070);
            vec3 top  = vec3(0.012, 0.028, 0.046);
            vec3 col = mix(deep, mid, smoothstep(0.18, 0.52, h));
            col = mix(col, top, smoothstep(0.55, 0.98, h));

            vec2 sky = vec2(atan(dir.z, dir.x) * 1.35, dir.y * 2.4);
            float t = uTime * 0.035;

            float band1 = fbm(sky * vec2(1.1, 2.2) + vec2(t, -t * 0.6));
            float band2 = fbm(sky * vec2(2.3, 1.4) + vec2(-t * 0.8, t * 0.4) + 11.3);

            float curtain = smoothstep(0.44, 0.92, band1 * 0.72 + band2 * 0.46);
            float heightMask = smoothstep(-0.12, 0.55, dir.y) * (1.0 - smoothstep(0.72, 1.0, dir.y));

            vec3 auroraA = uAccent * 1.25;
            vec3 auroraB = vec3(0.16, 0.42, 0.72);
            vec3 aurora = mix(auroraB, auroraA, curtain);

            col += aurora * curtain * heightMask * 0.42;

            float horizon = exp(-abs(dir.y + 0.03) * 7.5);
            col += mix(vec3(0.05, 0.13, 0.17), uAccent * 0.6, 0.45) * horizon * 0.5;

            vec2 sp = dir.xz / max(abs(dir.y) + 0.28, 0.28);
            float star = pow(hash21(floor(sp * 190.0)), 62.0);
            col += vec3(0.75, 0.86, 1.0) * star * smoothstep(0.05, 0.6, dir.y) * 0.9;

            gl_FragColor = vec4(col * uIntensity, 1.0);
          }
        `,
      }),
    );
    scene.add(new THREE.Mesh(domeGeo, domeMat));

    /* Ice Floor */
    const platform = new THREE.Group();
    platform.rotation.x = -Math.PI / 2;
    platform.position.y = -2.35;
    world.add(platform);

    const floorGeo = track(new THREE.CircleGeometry(15, 128));
    const floorMat = track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uAccent: { value: accent.clone() },
          uIntensity: { value: intensity },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uAccent;
          uniform float uIntensity;
          varying vec2 vUv;

          ${NOISE_GLSL}

          void main() {
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            if (r > 1.0) discard;

            float a = atan(p.y, p.x);

            float rings = smoothstep(0.86, 1.0, sin(r * 46.0 - uTime * 0.35) * 0.5 + 0.5);
            float spokes = smoothstep(0.975, 1.0, sin(a * 24.0) * 0.5 + 0.5) * smoothstep(0.08, 0.9, r);
            float frost = fbm(p * 3.4 + vec2(uTime * 0.03, -uTime * 0.02));
            float sweep = fract(uTime * 0.08);
            float pulse = smoothstep(0.035, 0.0, abs(r - sweep * 1.05));

            float fade = smoothstep(1.0, 0.12, r);
            float inner = smoothstep(0.0, 0.24, r);

            vec3 col = uAccent * (rings * 0.50 + spokes * 0.22 + pulse * 0.65);
            col += vec3(0.36, 0.56, 0.72) * frost * 0.10;

            float alpha = (rings * 0.42 + spokes * 0.2 + pulse * 0.5 + frost * 0.10) * fade * inner;

            gl_FragColor = vec4(col * uIntensity, alpha * 0.9);
          }
        `,
      }),
    );
    platform.add(new THREE.Mesh(floorGeo, floorMat));

    const ringMaterial = track(
      new THREE.MeshBasicMaterial({
        color: 0xbfeef0,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    for (let i = 0; i < Q.rings; i++) {
      const radius = 2.1 + i * 0.85;
      const geo = track(new THREE.RingGeometry(radius, radius + 0.006, 180));
      const ring = new THREE.Mesh(geo, ringMaterial);
      ring.position.y = 0.01 + i * 0.002;
      platform.add(ring);
    }

    /* Horizon Glow Arc */
    const horizonGeo = track(new THREE.RingGeometry(4.2, 4.3, 180));
    const horizonMat = track(
      new THREE.MeshBasicMaterial({
        color: accent.clone().lerp(new THREE.Color("#d8fbff"), 0.35),
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    const horizon = new THREE.Mesh(horizonGeo, horizonMat);
    horizon.rotation.x = Math.PI / 2;
    horizon.position.set(0, -1.0, -4.4);
    horizon.scale.set(2.15, 1, 1);
    world.add(horizon);

    /* Light Shafts */
    const beamGeo = track(new THREE.PlaneGeometry(2.6, 22, 1, 1));
    const beamMat = track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uAccent: { value: accent.clone() },
          uIntensity: { value: intensity },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uAccent;
          uniform float uIntensity;
          varying vec2 vUv;
          void main() {
            float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
            float body = pow(clamp(across, 0.0, 1.0), 2.6);
            float vert = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
            float flicker = 0.72 + 0.28 * sin(uTime * 0.45 + vUv.y * 3.1);
            float a = body * vert * flicker * 0.16;
            vec3 col = mix(vec3(0.42, 0.72, 0.86), uAccent, 0.55);
            gl_FragColor = vec4(col * uIntensity, a);
          }
        `,
      }),
    );

    const beams: THREE.Mesh[] = [];
    for (let i = 0; i < Q.beams; i++) {
      const beam = new THREE.Mesh(beamGeo, beamMat);
      const angle = (i / Q.beams) * Math.PI * 2 + 0.6;
      beam.position.set(Math.cos(angle) * 5.4, 3.2, -4 + Math.sin(angle) * 2.6);
      beam.rotation.z = (i % 2 === 0 ? 1 : -1) * (0.12 + i * 0.05);
      beam.scale.setScalar(0.75 + (i % 3) * 0.3);
      world.add(beam);
      beams.push(beam);
    }

    /* Dust Field */
    const dustCount = Q.dust;
    const dustGeo = track(new THREE.BufferGeometry());
    const dustPos = new Float32Array(dustCount * 3);
    const dustSize = new Float32Array(dustCount);
    const dustPhase = new Float32Array(dustCount);

    for (let i = 0; i < dustCount; i++) {
      const i3 = i * 3;
      const radius = 2.2 + Math.pow(Math.random(), 0.65) * 15;
      const angle = Math.random() * Math.PI * 2;

      dustPos[i3] = Math.cos(angle) * radius;
      dustPos[i3 + 1] = -2.2 + Math.random() * 12;
      dustPos[i3 + 2] = -9 + Math.random() * 16;

      dustSize[i] = 0.3 + Math.pow(Math.random(), 2.2) * 2.4;
      dustPhase[i] = Math.random() * Math.PI * 2;
    }

    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute("aSize", new THREE.BufferAttribute(dustSize, 1));
    dustGeo.setAttribute("aPhase", new THREE.BufferAttribute(dustPhase, 1));

    const dustMat = track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: renderer.getPixelRatio() },
          uIntensity: { value: intensity },
          uAccent: { value: accent.clone() },
        },
        vertexShader: `
          attribute float aSize;
          attribute float aPhase;
          uniform float uTime;
          uniform float uPixelRatio;
          varying float vAlpha;
          varying float vPhase;

          void main() {
            vec3 p = position;
            p.x += sin(uTime * 0.09 + aPhase) * 0.34;
            p.y += sin(uTime * 0.13 + aPhase * 1.7) * 0.18;
            p.z += cos(uTime * 0.07 + aPhase * 0.8) * 0.28;

            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = aSize * uPixelRatio * (26.0 / max(-mv.z, 1.0));
            vAlpha = 0.16 + 0.30 * (0.5 + 0.5 * sin(aPhase * 3.0 + uTime * 0.55));
            vPhase = aPhase;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform vec3 uAccent;
          uniform float uIntensity;
          varying float vAlpha;
          varying float vPhase;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            if (d > 0.5) discard;
            float core = smoothstep(0.5, 0.0, d);
            vec3 tint = mix(vec3(0.82, 0.92, 1.0), uAccent + 0.25, step(0.72, fract(vPhase * 2.37)));
            gl_FragColor = vec4(tint * uIntensity, core * core * vAlpha);
          }
        `,
      }),
    );

    scene.add(new THREE.Points(dustGeo, dustMat));

    /* Ice Crystals */
    const shardGeo = track(new THREE.OctahedronGeometry(0.09, 0));
    const shardSeeds = new Float32Array(Q.shards);
    for (let i = 0; i < Q.shards; i++) shardSeeds[i] = Math.random();
    shardGeo.setAttribute(
      "aSeed",
      new THREE.InstancedBufferAttribute(shardSeeds, 1),
    );

    const shardMat = track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uAccent: { value: accent.clone() },
          uIntensity: { value: intensity },
        },
        vertexShader: `
          attribute float aSeed;
          uniform float uTime;
          varying float vFresnel;
          varying float vSeed;

          void main() {
            vec4 local = vec4(position, 1.0);
            vec3 nrm = normal;

            #ifdef USE_INSTANCING
              local = instanceMatrix * local;
              nrm = mat3(instanceMatrix) * nrm;
            #endif

            vec4 worldPos = modelMatrix * local;
            vec3 worldNormal = normalize(mat3(modelMatrix) * nrm);
            vec3 viewDir = normalize(cameraPosition - worldPos.xyz);

            vFresnel = pow(1.0 - clamp(dot(worldNormal, viewDir), 0.0, 1.0), 2.0);
            vSeed = aSeed;

            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uAccent;
          uniform float uIntensity;
          varying float vFresnel;
          varying float vSeed;

          void main() {
            float pulse = 0.55 + 0.45 * sin(uTime * 0.7 + vSeed * 21.0);
            vec3 ice = mix(vec3(0.62, 0.82, 0.95), uAccent * 1.4, 0.45 + vSeed * 0.35);
            vec3 col = ice * (0.20 + vFresnel * 1.55) * (0.55 + pulse * 0.65);
            float a = (0.06 + vFresnel * 0.55) * (0.55 + pulse * 0.45);
            gl_FragColor = vec4(col * uIntensity, a);
          }
        `,
      }),
    );

    const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, Q.shards);
    shardMesh.frustumCulled = false;
    world.add(shardMesh);

    const shardData = Array.from({ length: Q.shards }, () => ({
      r: 3.4 + Math.random() * 5.4,
      a: Math.random() * Math.PI * 2,
      y: -1.6 + Math.random() * 6.6,
      speed: (0.03 + Math.random() * 0.09) * (Math.random() > 0.5 ? 1 : -1),
      scale: 0.45 + Math.random() * 1.9,
      phase: Math.random() * Math.PI * 2,
    }));
    const dummy = new THREE.Object3D();

    /* Post Processing */
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    const bloom = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.62 * intensity,
      0.85,
      0.72,
    );
    if (Q.bloom) composer.addPass(bloom);

    const grade = new ShaderPass(BackgroundGrade);
    grade.uniforms.uIntensity.value = intensity;
    grade.uniforms.uAccent.value = accent.clone();
    composer.addPass(grade);
    composer.addPass(new OutputPass());

    /* Interaction & Loop */
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

    const onPointerMove = (event: PointerEvent) => {
      if (!interactiveRef.current) return;
      const rect = mount.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      mouse.tx = THREE.MathUtils.clamp(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -1,
        1,
      );
      mouse.ty = THREE.MathUtils.clamp(
        ((event.clientY - rect.top) / rect.height) * 2 - 1,
        -1,
        1,
      );
    };

    const resetMouse = () => {
      mouse.tx = 0;
      mouse.ty = 0;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("blur", resetMouse);

    const applySize = () => {
      const w = Math.max(mount.clientWidth || window.innerWidth, 1);
      const h = Math.max(mount.clientHeight || window.innerHeight, 1);

      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      bloom.resolution.set(w, h);
      dustMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    };

    const ro = new ResizeObserver(applySize);
    ro.observe(mount);

    let lastTime = performance.now();
    let time = 0;
    let raf = 0;
    let running = true;

    const loop = () => {
      if (!running) return;
      raf = requestAnimationFrame(loop);

      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (pausedRef.current) return;
      time += dt;

      const I = intensityRef.current;

      mouse.x += (mouse.tx - mouse.x) * 0.035;
      mouse.y += (mouse.ty - mouse.y) * 0.035;

      camera.position.x += (mouse.x * 0.75 - camera.position.x) * 0.03;
      camera.position.y += (1.65 - mouse.y * 0.35 - camera.position.y) * 0.03;
      camera.lookAt(0, 0.2, -2.8);

      world.rotation.y +=
        (reduced ? 0.0001 : 0.00035 + mouse.x * 0.0005) * dt * 60;
      platform.rotation.z = Math.sin(time * 0.05) * 0.01 + mouse.x * 0.01;

      horizonMat.opacity = 0.26 + Math.sin(time * 0.6) * 0.06;

      domeMat.uniforms.uTime.value = time;
      domeMat.uniforms.uIntensity.value = I;
      floorMat.uniforms.uTime.value = time;
      floorMat.uniforms.uIntensity.value = I;
      beamMat.uniforms.uTime.value = time;
      beamMat.uniforms.uIntensity.value = I;
      dustMat.uniforms.uTime.value = time;
      dustMat.uniforms.uIntensity.value = I;
      shardMat.uniforms.uTime.value = time;
      shardMat.uniforms.uIntensity.value = I;
      grade.uniforms.uTime.value = time;
      grade.uniforms.uIntensity.value = I;

      if (Q.bloom) bloom.strength = 0.62 * I;

      for (let i = 0; i < beams.length; i++) {
        const beam = beams[i];
        beam.rotation.y = time * 0.05 * (i % 2 === 0 ? 1 : -1) + i;
      }

      for (let i = 0; i < Q.shards; i++) {
        const s = shardData[i];
        s.a += s.speed * dt;

        dummy.position.set(
          Math.cos(s.a) * s.r,
          s.y + Math.sin(time * 0.3 + s.phase) * 0.3,
          -2.6 + Math.sin(s.a) * s.r * 0.5,
        );
        dummy.rotation.set(
          time * 0.2 + s.phase,
          time * 0.28 + s.phase,
          time * 0.11,
        );
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        shardMesh.setMatrixAt(i, dummy.matrix);
      }
      shardMesh.instanceMatrix.needsUpdate = true;

      composer.render();
    };

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!running) {
        running = true;
        lastTime = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };

    document.addEventListener("visibilitychange", onVisibility);

    if (reduced) {
      mouse.x = 0;
      mouse.y = 0;
    }

    raf = requestAnimationFrame(loop);

    return () => {
      running = false;
      cancelAnimationFrame(raf);

      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", resetMouse);

      scene.traverse((object) => {
        const obj = object as THREE.Mesh;
        if (obj.geometry) obj.geometry.dispose();
        const mat = obj.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });

      trash.forEach((item) => item.dispose());
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();

      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [accentColor, quality]);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className={`absolute inset-0 h-full w-full overflow-hidden pointer-events-none ${className}`}
      style={{
        background:
          "radial-gradient(120% 85% at 50% 8%, rgba(18,52,60,0.92), rgba(6,14,20,0.96) 46%, #04070b 100%)",
        ...style,
      }}
    />
  );
};

export default IglooBackground;