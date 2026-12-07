// // import React, { useRef, useEffect } from "react";

// // interface LogoParticleRevealProps {
// //   src?: string;
// //   size?: number;
// //   sampleResolution?: number;
// //   pointSize?: number;
// //   duration?: number;
// //   startDelay?: number;
// //   whooshSoundUrl?: string; // e.g. "/sounds/whoosh.mp3"
// //   chimeSoundUrl?: string; // e.g. "/sounds/chime.mp3"
// //   onComplete?: () => void;
// // }

// // interface Particle {
// //   targetX: number;
// //   targetY: number;
// //   targetZ: number;
// //   color: string;
// //   delay: number;
// //   startX: number;
// //   startY: number;
// //   pointRadius: number;
// // }

// // export const LogoParticleReveal: React.FC<LogoParticleRevealProps> = ({
// //   src,
// //   size = 360,
// //   sampleResolution = 120,
// //   pointSize = 5.5,
// //   duration = 1.3,
// //   startDelay = 0.05,
// //   whooshSoundUrl,
// //   chimeSoundUrl,
// //   onComplete,
// // }) => {
// //   const canvasRef = useRef<HTMLCanvasElement | null>(null);
// //   const containerRef = useRef<HTMLDivElement | null>(null);

// //   const targetRotation = useRef({ x: 0, y: 0 });
// //   const currentRotation = useRef({ x: 0, y: 0 });

// //   // Sound Player Helper
// //   const playAudio = (url?: string) => {
// //     if (!url) return;
// //     try {
// //       const audio = new Audio(url);
// //       audio.volume = 0.5;
// //       audio.play().catch(() => {
// //         // Handle browser autoplay policy silently
// //       });
// //     } catch {
// //       // Ignore audio errors
// //     }
// //   };

// //   useEffect(() => {
// //     const canvas = canvasRef.current;
// //     if (!canvas) return;
// //     const ctx = canvas.getContext("2d");
// //     if (!ctx) return;

// //     let animationFrameId: number;

// //     const buildParticles = (
// //       data: Uint8ClampedArray,
// //       resW: number,
// //       resH: number,
// //     ): Particle[] => {
// //       const particles: Particle[] = [];
// //       const scaleToDisplay = size / resW;
// //       const spawnX = 0;
// //       const spawnY = size * 0.45;
// //       const depthThickness = 28;
// //       const depthLayers = 5;

// //       for (let y = 0; y < resH; y += 2) {
// //         for (let x = 0; x < resW; x += 2) {
// //           const idx = (y * resW + x) * 4;
// //           const alpha = data[idx + 3];

// //           if (alpha > 50) {
// //             const r = data[idx];
// //             const g = data[idx + 1];
// //             const b = data[idx + 2];

// //             const targetX = x * scaleToDisplay - size / 2;
// //             const targetY = y * scaleToDisplay - size / 2;
// //             const heightFactor = (targetY + size / 2) / size;
// //             const delay = (1 - heightFactor) * 0.35 + Math.random() * 0.08;

// //             for (let layer = 0; layer < depthLayers; layer++) {
// //               const zNorm = layer / (depthLayers - 1);
// //               const targetZ = (zNorm - 0.5) * depthThickness;

// //               const shadowFactor = 0.65 + zNorm * 0.35;
// //               const shadedR = Math.floor(r * shadowFactor);
// //               const shadedG = Math.floor(g * shadowFactor);
// //               const shadedB = Math.floor(b * shadowFactor);

// //               particles.push({
// //                 targetX,
// //                 targetY,
// //                 targetZ,
// //                 color: `rgba(${shadedR}, ${shadedG}, ${shadedB}, ${alpha / 255})`,
// //                 delay: delay + (1 - zNorm) * 0.02,
// //                 startX: spawnX,
// //                 startY: spawnY,
// //                 pointRadius: pointSize,
// //               });
// //             }
// //           }
// //         }
// //       }
// //       return particles;
// //     };

// //     const runAnimation = (particles: Particle[]) => {
// //       const dpr = window.devicePixelRatio || 1;
// //       canvas.width = size * dpr;
// //       canvas.height = size * dpr;
// //       canvas.style.width = `${size}px`;
// //       canvas.style.height = `${size}px`;
// //       ctx.scale(dpr, dpr);

// //       let lastTime = performance.now();
// //       let totalProgress = 0;
// //       let playedWhoosh = false;
// //       let playedChime = false;

// //       const easeOutBack = (x: number): number => {
// //         const c1 = 1.25;
// //         const c3 = c1 + 1;
// //         return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
// //       };

// //       const render = (now: number) => {
// //         const deltaTime = (now - lastTime) / 1000;
// //         lastTime = now;
// //         totalProgress += deltaTime;

// //         ctx.clearRect(0, 0, size, size);
// //         const activeDuration = Math.max(0.1, duration - startDelay);

// //         // Play Sound
// //         if (totalProgress > startDelay && !playedWhoosh) {
// //           playedWhoosh = true;
// //           playAudio(whooshSoundUrl);
// //         }

// //         if (totalProgress >= duration && !playedChime) {
// //           playedChime = true;
// //           playAudio(chimeSoundUrl);
// //           if (onComplete) onComplete();
// //         }

// //         // Interpolate Mouse Tilt
// //         currentRotation.current.x +=
// //           (targetRotation.current.x - currentRotation.current.x) * 0.08;
// //         currentRotation.current.y +=
// //           (targetRotation.current.y - currentRotation.current.y) * 0.08;

// //         const focalLength = 380;
// //         const centerX = size / 2;
// //         const centerY = size / 2;
// //         const projected = [];

// //         for (let i = 0; i < particles.length; i++) {
// //           const p = particles[i];
// //           const particleTime = Math.max(
// //             0,
// //             totalProgress - startDelay - p.delay,
// //           );
// //           const t = Math.min(1, particleTime / activeDuration);

// //           if (particleTime > 0) {
// //             const ease = Math.min(1, easeOutBack(t));

// //             // Spin 2.5 revolutions from bottom to top
// //             const entranceSpin = (1 - ease) * (Math.PI * 5);

// //             const rotY = entranceSpin + currentRotation.current.y;
// //             const rotX = currentRotation.current.x;

// //             const rawX = p.startX + (p.targetX - p.startX) * ease;
// //             const rawY = p.startY + (p.targetY - p.startY) * ease;
// //             const rawZ = p.targetZ * ease;

// //             // 3D Math Matrix
// //             const cosY = Math.cos(rotY);
// //             const sinY = Math.sin(rotY);
// //             const cosX = Math.cos(rotX);
// //             const sinX = Math.sin(rotX);

// //             let rx = rawX * cosY - rawZ * sinY;
// //             let rz = rawX * sinY + rawZ * cosY;

// //             const ry = rawY * cosX - rz * sinX;
// //             rz = rawY * sinX + rz * cosX;

// //             const perspective = focalLength / (focalLength + rz);
// //             const projX = centerX + rx * perspective;
// //             const projY = centerY + ry * perspective;

// //             projected.push({
// //               x: projX,
// //               y: projY,
// //               size: Math.max(
// //                 0.4,
// //                 (p.pointRadius / 2) * Math.min(1, t * 1.8) * perspective,
// //               ),
// //               color: p.color,
// //               z: rz,
// //             });
// //           }
// //         }

// //         // Z-Sorting for accurate 3D rendering
// //         projected.sort((a, b) => b.z - a.z);

// //         for (let i = 0; i < projected.length; i++) {
// //           const p = projected[i];
// //           ctx.fillStyle = p.color;
// //           ctx.beginPath();
// //           ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
// //           ctx.fill();
// //         }

// //         animationFrameId = requestAnimationFrame(render);
// //       };

// //       animationFrameId = requestAnimationFrame(render);
// //     };

// //     if (src) {
// //       const img = new Image();
// //       img.crossOrigin = "anonymous";
// //       img.src = src;
// //       img.onload = () => {
// //         const sampleCanvas = document.createElement("canvas");
// //         sampleCanvas.width = sampleResolution;
// //         sampleCanvas.height = sampleResolution;
// //         const sampleCtx = sampleCanvas.getContext("2d");
// //         if (!sampleCtx) return;

// //         const scale = Math.min(
// //           sampleResolution / img.width,
// //           sampleResolution / img.height,
// //         );
// //         const w = img.width * scale;
// //         const h = img.height * scale;

// //         sampleCtx.drawImage(
// //           img,
// //           (sampleResolution - w) / 2,
// //           (sampleResolution - h) / 2,
// //           w,
// //           h,
// //         );
// //         const imgData = sampleCtx.getImageData(
// //           0,
// //           0,
// //           sampleResolution,
// //           sampleResolution,
// //         );
// //         runAnimation(
// //           buildParticles(imgData.data, sampleResolution, sampleResolution),
// //         );
// //       };
// //     } else {
// //       // Fallback Circle
// //       const sampleCanvas = document.createElement("canvas");
// //       sampleCanvas.width = sampleResolution;
// //       sampleCanvas.height = sampleResolution;
// //       const sampleCtx = sampleCanvas.getContext("2d");
// //       if (sampleCtx) {
// //         sampleCtx.fillStyle = "#3b82f6";
// //         sampleCtx.beginPath();
// //         sampleCtx.arc(
// //           sampleResolution / 2,
// //           sampleResolution / 2,
// //           sampleResolution / 3,
// //           0,
// //           Math.PI * 2,
// //         );
// //         sampleCtx.fill();
// //         const imgData = sampleCtx.getImageData(
// //           0,
// //           0,
// //           sampleResolution,
// //           sampleResolution,
// //         );
// //         runAnimation(
// //           buildParticles(imgData.data, sampleResolution, sampleResolution),
// //         );
// //       }
// //     }

// //     return () => {
// //       if (animationFrameId) cancelAnimationFrame(animationFrameId);
// //     };
// //   }, [
// //     src,
// //     size,
// //     sampleResolution,
// //     pointSize,
// //     duration,
// //     startDelay,
// //     whooshSoundUrl,
// //     chimeSoundUrl,
// //   ]);

// //   const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
// //     if (!containerRef.current) return;
// //     const rect = containerRef.current.getBoundingClientRect();
// //     const x = e.clientX - rect.left - rect.width / 2;
// //     const y = e.clientY - rect.top - rect.height / 2;

// //     targetRotation.current = {
// //       x: -(y / (rect.height / 2)) * 0.35,
// //       y: (x / (rect.width / 2)) * 0.35,
// //     };
// //   };

// //   const handleMouseLeave = () => {
// //     targetRotation.current = { x: 0, y: 0 };
// //   };

// //   return (
// //     <div
// //       ref={containerRef}
// //       onMouseMove={handleMouseMove}
// //       onMouseLeave={handleMouseLeave}
// //       className="relative flex items-center justify-center cursor-pointer select-none"
// //       style={{ width: size, height: size }}
// //     >
// //       <canvas ref={canvasRef} className="block pointer-events-none" />
// //     </div>
// //   );
// // };

// // export default LogoParticleReveal;

// import React, { useRef, useEffect } from "react";

// interface LogoParticleRevealProps {
//   src?: string;
//   size?: number;
//   sampleResolution?: number;
//   pointSize?: number;
//   duration?: number;
//   startDelay?: number;
//   soundUrl?: string;
//   onComplete?: () => void;
// }

// interface Particle {
//   targetX: number;
//   targetY: number;
//   targetZ: number;
//   color: string;
//   delay: number;
//   startX: number;
//   startY: number;
//   pointRadius: number;
// }

// export const LogoParticleReveal: React.FC<LogoParticleRevealProps> = ({
//   src,
//   size = 360,
//   sampleResolution = 120,
//   pointSize = 5.5,
//   duration = 2.2,
//   startDelay = 0.05,
//   soundUrl = "/sounds/reveal.mp3",
//   onComplete,
// }) => {
//   const canvasRef = useRef<HTMLCanvasElement | null>(null);
//   const containerRef = useRef<HTMLDivElement | null>(null);
//   const audioRef = useRef<HTMLAudioElement | null>(null);

//   const targetRotation = useRef({ x: 0, y: 0 });
//   const currentRotation = useRef({ x: 0, y: 0 });

//   // 1. Audio Instance Setup
//   useEffect(() => {
//     if (soundUrl) {
//       const audio = new Audio(soundUrl);
//       audio.preload = "auto";
//       audio.volume = 0.85;
//       audioRef.current = audio;
//     }
//   }, [soundUrl]);

//   // 2. Secret Global Unlocker (Triggers silent unlock on any tiny page movement)
//   useEffect(() => {
//     const unlockAudio = () => {
//       if (audioRef.current) {
//         audioRef.current
//           .play()
//           .then(() => {
//             audioRef.current?.pause();
//             if (audioRef.current) audioRef.current.currentTime = 0;
//           })
//           .catch(() => {});
//       }
//       window.removeEventListener("pointerdown", unlockAudio);
//       window.removeEventListener("keydown", unlockAudio);
//       window.removeEventListener("mousemove", unlockAudio);
//       window.removeEventListener("touchstart", unlockAudio);
//     };

//     window.addEventListener("pointerdown", unlockAudio, { once: true });
//     window.addEventListener("keydown", unlockAudio, { once: true });
//     window.addEventListener("mousemove", unlockAudio, { once: true });
//     window.addEventListener("touchstart", unlockAudio, { once: true });

//     return () => {
//       window.removeEventListener("pointerdown", unlockAudio);
//       window.removeEventListener("keydown", unlockAudio);
//       window.removeEventListener("mousemove", unlockAudio);
//       window.removeEventListener("touchstart", unlockAudio);
//     };
//   }, []);

//   // 3. Play Sound Exactly When Particles Appear
//   const playSound = () => {
//     if (audioRef.current) {
//       audioRef.current.currentTime = 0;
//       audioRef.current.play().catch((err) => {
//         console.warn(
//           "Autoplay blocked by browser. Move mouse or tap page.",
//           err,
//         );
//       });
//     }
//   };

//   useEffect(() => {
//     const canvas = canvasRef.current;
//     if (!canvas) return;
//     const ctx = canvas.getContext("2d");
//     if (!ctx) return;

//     let animationFrameId: number;

//     const buildParticles = (
//       data: Uint8ClampedArray,
//       resW: number,
//       resH: number,
//     ): Particle[] => {
//       const particles: Particle[] = [];
//       const scaleToDisplay = size / resW;
//       const spawnX = 0;
//       const spawnY = size * 0.45;
//       const depthThickness = 28;
//       const depthLayers = 5;

//       for (let y = 0; y < resH; y += 2) {
//         for (let x = 0; x < resW; x += 2) {
//           const idx = (y * resW + x) * 4;
//           const alpha = data[idx + 3];

//           if (alpha > 50) {
//             const r = data[idx];
//             const g = data[idx + 1];
//             const b = data[idx + 2];

//             const targetX = x * scaleToDisplay - size / 2;
//             const targetY = y * scaleToDisplay - size / 2;
//             const heightFactor = (targetY + size / 2) / size;
//             const delay = (1 - heightFactor) * 0.35 + Math.random() * 0.08;

//             for (let layer = 0; layer < depthLayers; layer++) {
//               const zNorm = layer / (depthLayers - 1);
//               const targetZ = (zNorm - 0.5) * depthThickness;

//               const shadowFactor = 0.65 + zNorm * 0.35;
//               const shadedR = Math.floor(r * shadowFactor);
//               const shadedG = Math.floor(g * shadowFactor);
//               const shadedB = Math.floor(b * shadowFactor);

//               particles.push({
//                 targetX,
//                 targetY,
//                 targetZ,
//                 color: `rgba(${shadedR}, ${shadedG}, ${shadedB}, ${alpha / 255})`,
//                 delay: delay + (1 - zNorm) * 0.02,
//                 startX: spawnX,
//                 startY: spawnY,
//                 pointRadius: pointSize,
//               });
//             }
//           }
//         }
//       }
//       return particles;
//     };

//     const runAnimation = (particles: Particle[]) => {
//       const dpr = window.devicePixelRatio || 1;
//       canvas.width = size * dpr;
//       canvas.height = size * dpr;
//       canvas.style.width = `${size}px`;
//       canvas.style.height = `${size}px`;
//       ctx.scale(dpr, dpr);

//       let lastTime = performance.now();
//       let totalProgress = 0;
//       let soundPlayed = false;

//       const easeOutBack = (x: number): number => {
//         const c1 = 1.25;
//         const c3 = c1 + 1;
//         return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
//       };

//       const render = (now: number) => {
//         const deltaTime = (now - lastTime) / 1000;
//         lastTime = now;
//         totalProgress += deltaTime;

//         ctx.clearRect(0, 0, size, size);
//         const activeDuration = Math.max(0.1, duration - startDelay);

//         // Auto trigger sound as soon as animation starts
//         if (totalProgress >= startDelay && !soundPlayed) {
//           soundPlayed = true;
//           playSound();
//         }

//         if (totalProgress >= duration && onComplete) {
//           onComplete();
//         }

//         currentRotation.current.x +=
//           (targetRotation.current.x - currentRotation.current.x) * 0.08;
//         currentRotation.current.y +=
//           (targetRotation.current.y - currentRotation.current.y) * 0.08;

//         const focalLength = 380;
//         const centerX = size / 2;
//         const centerY = size / 2;
//         const projected = [];

//         for (let i = 0; i < particles.length; i++) {
//           const p = particles[i];
//           const particleTime = Math.max(
//             0,
//             totalProgress - startDelay - p.delay,
//           );
//           const t = Math.min(1, particleTime / activeDuration);

//           if (particleTime > 0) {
//             const ease = Math.min(1, easeOutBack(t));
//             const entranceSpin = (1 - ease) * (Math.PI * 5);

//             const rotY = entranceSpin + currentRotation.current.y;
//             const rotX = currentRotation.current.x;

//             const rawX = p.startX + (p.targetX - p.startX) * ease;
//             const rawY = p.startY + (p.targetY - p.startY) * ease;
//             const rawZ = p.targetZ * ease;

//             const cosY = Math.cos(rotY);
//             const sinY = Math.sin(rotY);
//             const cosX = Math.cos(rotX);
//             const sinX = Math.sin(rotX);

//             let rx = rawX * cosY - rawZ * sinY;
//             let rz = rawX * sinY + rawZ * cosY;

//             const ry = rawY * cosX - rz * sinX;
//             rz = rawY * sinX + rz * cosX;

//             const perspective = focalLength / (focalLength + rz);
//             const projX = centerX + rx * perspective;
//             const projY = centerY + ry * perspective;

//             projected.push({
//               x: projX,
//               y: projY,
//               size: Math.max(
//                 0.4,
//                 (p.pointRadius / 2) * Math.min(1, t * 1.8) * perspective,
//               ),
//               color: p.color,
//               z: rz,
//             });
//           }
//         }

//         projected.sort((a, b) => b.z - a.z);

//         for (let i = 0; i < projected.length; i++) {
//           const p = projected[i];
//           ctx.fillStyle = p.color;
//           ctx.beginPath();
//           ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
//           ctx.fill();
//         }

//         animationFrameId = requestAnimationFrame(render);
//       };

//       animationFrameId = requestAnimationFrame(render);
//     };

//     if (src) {
//       const img = new Image();
//       img.crossOrigin = "anonymous";
//       img.src = src;
//       img.onload = () => {
//         const sampleCanvas = document.createElement("canvas");
//         sampleCanvas.width = sampleResolution;
//         sampleCanvas.height = sampleResolution;
//         const sampleCtx = sampleCanvas.getContext("2d");
//         if (!sampleCtx) return;

//         const scale = Math.min(
//           sampleResolution / img.width,
//           sampleResolution / img.height,
//         );
//         const w = img.width * scale;
//         const h = img.height * scale;

//         sampleCtx.drawImage(
//           img,
//           (sampleResolution - w) / 2,
//           (sampleResolution - h) / 2,
//           w,
//           h,
//         );
//         const imgData = sampleCtx.getImageData(
//           0,
//           0,
//           sampleResolution,
//           sampleResolution,
//         );
//         runAnimation(
//           buildParticles(imgData.data, sampleResolution, sampleResolution),
//         );
//       };
//     } else {
//       const sampleCanvas = document.createElement("canvas");
//       sampleCanvas.width = sampleResolution;
//       sampleCanvas.height = sampleResolution;
//       const sampleCtx = sampleCanvas.getContext("2d");
//       if (sampleCtx) {
//         sampleCtx.fillStyle = "#3b82f6";
//         sampleCtx.beginPath();
//         sampleCtx.arc(
//           sampleResolution / 2,
//           sampleResolution / 2,
//           sampleResolution / 3,
//           0,
//           Math.PI * 2,
//         );
//         sampleCtx.fill();
//         const imgData = sampleCtx.getImageData(
//           0,
//           0,
//           sampleResolution,
//           sampleResolution,
//         );
//         runAnimation(
//           buildParticles(imgData.data, sampleResolution, sampleResolution),
//         );
//       }
//     }

//     return () => {
//       if (animationFrameId) cancelAnimationFrame(animationFrameId);
//     };
//   }, [src, size, sampleResolution, pointSize, duration, startDelay]);

//   const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
//     if (!containerRef.current) return;
//     const rect = containerRef.current.getBoundingClientRect();
//     const x = e.clientX - rect.left - rect.width / 2;
//     const y = e.clientY - rect.top - rect.height / 2;

//     targetRotation.current = {
//       x: -(y / (rect.height / 2)) * 0.35,
//       y: (x / (rect.width / 2)) * 0.35,
//     };
//   };

//   const handleMouseLeave = () => {
//     targetRotation.current = { x: 0, y: 0 };
//   };

//   return (
//     <div
//       ref={containerRef}
//       onMouseMove={handleMouseMove}
//       onMouseLeave={handleMouseLeave}
//       className="relative flex items-center justify-center cursor-pointer select-none"
//       style={{ width: size, height: size }}
//     >
//       <canvas ref={canvasRef} className="block pointer-events-none" />
//     </div>
//   );
// };

// export default LogoParticleReveal;

import React, { useRef, useEffect } from "react";

interface LogoParticleRevealProps {
  src?: string;
  size?: number;
  sampleResolution?: number;
  pointSize?: number;
  duration?: number;
  startDelay?: number;
  soundUrl?: string;
  onComplete?: () => void;
}

interface Particle {
  targetX: number;
  targetY: number;
  targetZ: number;
  color: string;
  delay: number;
  startX: number;
  startY: number;
  pointRadius: number;
}

export const LogoParticleReveal: React.FC<LogoParticleRevealProps> = ({
  src,
  size = 360,
  sampleResolution = 120,
  pointSize = 5.5,
  duration = 2.2,
  startDelay = 0.05,
  soundUrl = "/sounds/reveal.mp3",
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const targetRotation = useRef({ x: 0, y: 0 });
  const currentRotation = useRef({ x: 0, y: 0 });

  // Explicit Play Function
  const playSound = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      const playPromise = audioRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch((error) => {
          console.log("Autoplay prevented by browser policy:", error);
        });
      }
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;

    const buildParticles = (
      data: Uint8ClampedArray,
      resW: number,
      resH: number,
    ): Particle[] => {
      const particles: Particle[] = [];
      const scaleToDisplay = size / resW;
      const spawnX = 0;
      const spawnY = size * 0.45;
      const depthThickness = 28;
      const depthLayers = 5;

      for (let y = 0; y < resH; y += 2) {
        for (let x = 0; x < resW; x += 2) {
          const idx = (y * resW + x) * 4;
          const alpha = data[idx + 3];

          if (alpha > 50) {
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];

            const targetX = x * scaleToDisplay - size / 2;
            const targetY = y * scaleToDisplay - size / 2;
            const heightFactor = (targetY + size / 2) / size;
            const delay = (1 - heightFactor) * 0.35 + Math.random() * 0.08;

            for (let layer = 0; layer < depthLayers; layer++) {
              const zNorm = layer / (depthLayers - 1);
              const targetZ = (zNorm - 0.5) * depthThickness;

              const shadowFactor = 0.65 + zNorm * 0.35;
              const shadedR = Math.floor(r * shadowFactor);
              const shadedG = Math.floor(g * shadowFactor);
              const shadedB = Math.floor(b * shadowFactor);

              particles.push({
                targetX,
                targetY,
                targetZ,
                color: `rgba(${shadedR}, ${shadedG}, ${shadedB}, ${alpha / 255})`,
                delay: delay + (1 - zNorm) * 0.02,
                startX: spawnX,
                startY: spawnY,
                pointRadius: pointSize,
              });
            }
          }
        }
      }
      return particles;
    };

    const runAnimation = (particles: Particle[]) => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
      ctx.scale(dpr, dpr);

      let lastTime = performance.now();
      let totalProgress = 0;
      let soundPlayed = false;

      const easeOutBack = (x: number): number => {
        const c1 = 1.25;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
      };

      const render = (now: number) => {
        const deltaTime = (now - lastTime) / 1000;
        lastTime = now;
        totalProgress += deltaTime;

        ctx.clearRect(0, 0, size, size);
        const activeDuration = Math.max(0.1, duration - startDelay);

        if (totalProgress >= startDelay && !soundPlayed) {
          soundPlayed = true;
          playSound();
        }

        if (totalProgress >= duration && onComplete) {
          onComplete();
        }

        currentRotation.current.x +=
          (targetRotation.current.x - currentRotation.current.x) * 0.08;
        currentRotation.current.y +=
          (targetRotation.current.y - currentRotation.current.y) * 0.08;

        const focalLength = 380;
        const centerX = size / 2;
        const centerY = size / 2;
        const projected = [];

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const particleTime = Math.max(
            0,
            totalProgress - startDelay - p.delay,
          );
          const t = Math.min(1, particleTime / activeDuration);

          if (particleTime > 0) {
            const ease = Math.min(1, easeOutBack(t));
            const entranceSpin = (1 - ease) * (Math.PI * 5);

            const rotY = entranceSpin + currentRotation.current.y;
            const rotX = currentRotation.current.x;

            const rawX = p.startX + (p.targetX - p.startX) * ease;
            const rawY = p.startY + (p.targetY - p.startY) * ease;
            const rawZ = p.targetZ * ease;

            const cosY = Math.cos(rotY);
            const sinY = Math.sin(rotY);
            const cosX = Math.cos(rotX);
            const sinX = Math.sin(rotX);

            let rx = rawX * cosY - rawZ * sinY;
            let rz = rawX * sinY + rawZ * cosY;

            const ry = rawY * cosX - rz * sinX;
            rz = rawY * sinX + rz * cosX;

            const perspective = focalLength / (focalLength + rz);
            const projX = centerX + rx * perspective;
            const projY = centerY + ry * perspective;

            projected.push({
              x: projX,
              y: projY,
              size: Math.max(
                0.4,
                (p.pointRadius / 2) * Math.min(1, t * 1.8) * perspective,
              ),
              color: p.color,
              z: rz,
            });
          }
        }

        projected.sort((a, b) => b.z - a.z);

        for (let i = 0; i < projected.length; i++) {
          const p = projected[i];
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }

        animationFrameId = requestAnimationFrame(render);
      };

      animationFrameId = requestAnimationFrame(render);
    };

    if (src) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = src;
      img.onload = () => {
        const sampleCanvas = document.createElement("canvas");
        sampleCanvas.width = sampleResolution;
        sampleCanvas.height = sampleResolution;
        const sampleCtx = sampleCanvas.getContext("2d");
        if (!sampleCtx) return;

        const scale = Math.min(
          sampleResolution / img.width,
          sampleResolution / img.height,
        );
        const w = img.width * scale;
        const h = img.height * scale;

        sampleCtx.drawImage(
          img,
          (sampleResolution - w) / 2,
          (sampleResolution - h) / 2,
          w,
          h,
        );
        const imgData = sampleCtx.getImageData(
          0,
          0,
          sampleResolution,
          sampleResolution,
        );
        runAnimation(
          buildParticles(imgData.data, sampleResolution, sampleResolution),
        );
      };
    } else {
      const sampleCanvas = document.createElement("canvas");
      sampleCanvas.width = sampleResolution;
      sampleCanvas.height = sampleResolution;
      const sampleCtx = sampleCanvas.getContext("2d");
      if (sampleCtx) {
        sampleCtx.fillStyle = "#3b82f6";
        sampleCtx.beginPath();
        sampleCtx.arc(
          sampleResolution / 2,
          sampleResolution / 2,
          sampleResolution / 3,
          0,
          Math.PI * 2,
        );
        sampleCtx.fill();
        const imgData = sampleCtx.getImageData(
          0,
          0,
          sampleResolution,
          sampleResolution,
        );
        runAnimation(
          buildParticles(imgData.data, sampleResolution, sampleResolution),
        );
      }
    }

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, [src, size, sampleResolution, pointSize, duration, startDelay]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    // Re-trigger audio if user moves mouse inside the box
    if (audioRef.current && audioRef.current.paused) {
      playSound();
    }

    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;

    targetRotation.current = {
      x: -(y / (rect.height / 2)) * 0.35,
      y: (x / (rect.width / 2)) * 0.35,
    };
  };

  const handleMouseLeave = () => {
    targetRotation.current = { x: 0, y: 0 };
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={playSound}
      className="relative flex items-center justify-center cursor-pointer select-none"
      style={{ width: size, height: size }}
    >
      <audio ref={audioRef} src={soundUrl} preload="auto" />
      <canvas ref={canvasRef} className="block pointer-events-none" />
    </div>
  );
};

export default LogoParticleReveal;