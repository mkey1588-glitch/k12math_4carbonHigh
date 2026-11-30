import React, { useEffect, useId, useRef, useState } from 'react';
import * as THREE from 'three';
import { ConceptNode } from '../types/curriculum';
import { soundEngine } from '../audio/soundEngine';
import { RotateCcw, Box, Sparkles } from 'lucide-react';

interface Interactive3DModelStudioProps {
  node: ConceptNode;
  onInteract: () => void;
}

export const Interactive3DModelStudio: React.FC<Interactive3DModelStudioProps> = ({
  node,
  onInteract,
}) => {
  const paramAId = useId();
  const paramBId = useId();
  const paramCId = useId();
  const { lab3D } = node;
  const [paramA, setParamA] = useState<number>(lab3D.defaultParamA);
  const [paramB, setParamB] = useState<number>(lab3D.defaultParamB);
  const [paramC, setParamC] = useState<number>(lab3D.defaultParamC);

  useEffect(() => {
    setParamA(lab3D.defaultParamA);
    setParamB(lab3D.defaultParamB);
    setParamC(lab3D.defaultParamC);
  }, [node.id, lab3D.defaultParamA, lab3D.defaultParamB, lab3D.defaultParamC]);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const paramsRef = useRef({ paramA, paramB, paramC, variant: lab3D.variant, archetype: lab3D.archetype });
  paramsRef.current = { paramA, paramB, paramC, variant: lab3D.variant, archetype: lab3D.archetype };

  const rebuildFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    rebuildFnRef.current?.();
  }, [paramA, paramB, paramC, node.id]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const w = container.clientWidth || 640;
    const h = container.clientHeight || 380;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 200);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xcbd5e1, 1.05));
    const dir1 = new THREE.DirectionalLight(0xfef08a, 1.6);
    dir1.position.set(10, 16, 12);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0x38bdf8, 1.1);
    dir2.position.set(-12, 8, -10);
    scene.add(dir2);

    const grid = new THREE.GridHelper(16, 16, 0x334155, 0x1e293b);
    grid.position.y = -2.2;
    scene.add(grid);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    const animatedRefs: {
      gear1?: THREE.Object3D;
      gear2?: THREE.Object3D;
      ratio?: number;
      scaleBeam?: THREE.Object3D;
      targetTilt?: number;
      phasorArm?: THREE.Object3D;
      spinner?: THREE.Object3D;
    } = {};

    const clearGroup = () => {
      while (dynamicGroup.children.length > 0) {
        const child = dynamicGroup.children[0];
        dynamicGroup.remove(child);
      }
      animatedRefs.gear1 = undefined;
      animatedRefs.gear2 = undefined;
      animatedRefs.scaleBeam = undefined;
      animatedRefs.phasorArm = undefined;
      animatedRefs.spinner = undefined;
    };

    const buildSceneContent = () => {
      clearGroup();
      const { paramA: A, paramB: B, paramC: C, variant } = paramsRef.current;

      if (variant === 'subitize') {
        // Two 3D Ten-Frame Trays
        const makeTray = (xCenter: number, count: number, hex: number) => {
          const base = new THREE.Mesh(
            new THREE.BoxGeometry(3.2, 0.2, 6.2),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
          );
          base.position.set(xCenter, -2.0, 0);
          dynamicGroup.add(base);
          for (let i = 0; i < 10; i++) {
            const col = Math.floor(i / 5);
            const row = i % 5;
            const slotX = xCenter + (col - 0.5) * 1.3;
            const slotZ = (row - 2) * 1.1;
            const ring = new THREE.Mesh(
              new THREE.RingGeometry(0.35, 0.45, 24),
              new THREE.MeshBasicMaterial({ color: 0x475569, side: THREE.DoubleSide })
            );
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(slotX, -1.88, slotZ);
            dynamicGroup.add(ring);

            if (i < count) {
              const orb = new THREE.Mesh(
                new THREE.SphereGeometry(0.38, 24, 24),
                new THREE.MeshStandardMaterial({
                  color: hex,
                  emissive: hex,
                  emissiveIntensity: 0.65,
                  roughness: 0.2,
                })
              );
              orb.position.set(slotX, -1.45, slotZ);
              dynamicGroup.add(orb);
            }
          }
        };
        makeTray(-2.4, Math.round(A), 0x34d399);
        makeTray(2.4, Math.round(B), 0xfbbf24);
      } else if (variant === 'place-value') {
        const extraRods = Math.floor(B / 10);
        const totalRods = Math.round(A) + extraRods;
        const looseOnes = Math.round(B) % 10;

        for (let r = 0; r < totalRods; r++) {
          const isNewlyBundled = r >= Math.round(A);
          const rodGroup = new THREE.Group();
          for (let k = 0; k < 10; k++) {
            const cube = new THREE.Mesh(
              new THREE.BoxGeometry(0.46, 0.42, 0.46),
              new THREE.MeshStandardMaterial({
                color: isNewlyBundled ? 0x38bdf8 : 0xfbbf24,
                emissive: isNewlyBundled ? 0x0284c7 : 0xd97706,
                emissiveIntensity: 0.4,
              })
            );
            cube.position.y = -1.9 + k * 0.45;
            rodGroup.add(cube);
          }
          rodGroup.position.set(-4.2 + r * 0.85, 0, -0.5);
          dynamicGroup.add(rodGroup);
        }

        for (let u = 0; u < looseOnes; u++) {
          const cube = new THREE.Mesh(
            new THREE.BoxGeometry(0.48, 0.48, 0.48),
            new THREE.MeshStandardMaterial({
              color: 0x34d399,
              emissive: 0x059669,
              emissiveIntensity: 0.5,
            })
          );
          cube.position.set(2.2 + (u % 3) * 0.7, -1.85 + Math.floor(u / 3) * 0.65, 0.8);
          dynamicGroup.add(cube);
        }
      } else if (variant === 'array-grid') {
        const rows = Math.round(A);
        const cols = Math.round(B);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const tile = new THREE.Mesh(
              new THREE.BoxGeometry(0.82, 0.32, 0.82),
              new THREE.MeshStandardMaterial({
                color: (r + c) % 2 === 0 ? 0x2dd4bf : 0x38bdf8,
                emissive: 0x0f766e,
                emissiveIntensity: 0.35,
              })
            );
            tile.position.set(
              (c - (cols - 1) / 2) * 0.95,
              -1.8,
              (r - (rows - 1) / 2) * 0.95
            );
            dynamicGroup.add(tile);
          }
        }
      } else if (variant === 'area-split') {
        const heightA = Math.round(A);
        const widthB = Math.round(B);
        const widthC = Math.round(C);
        const totalW = widthB + widthC;
        for (let r = 0; r < heightA; r++) {
          for (let c = 0; c < totalW; c++) {
            const isLeft = c < widthB;
            const cell = new THREE.Mesh(
              new THREE.BoxGeometry(0.52, 0.52, 0.18),
              new THREE.MeshStandardMaterial({
                color: isLeft ? 0x38bdf8 : 0xfbbf24,
                emissive: isLeft ? 0x0284c7 : 0xd97706,
                emissiveIntensity: 0.4,
              })
            );
            const gap = isLeft ? -0.18 : 0.18;
            cell.position.set(
              (c - (totalW - 1) / 2) * 0.58 + gap,
              -1.4 + r * 0.58,
              0
            );
            dynamicGroup.add(cell);
          }
        }
      } else if (variant === 'fraction-disc') {
        const denom = Math.max(1, Math.round(B));
        const numer = Math.min(denom, Math.max(0, Math.round(A)));
        const sliceAngle = (Math.PI * 2) / denom;

        for (let i = 0; i < denom; i++) {
          const active = i < numer;
          const geo = new THREE.CylinderGeometry(
            2.8,
            2.8,
            active ? 0.85 : 0.35,
            24,
            1,
            false,
            i * sliceAngle + 0.025,
            sliceAngle - 0.05
          );
          const mat = new THREE.MeshStandardMaterial({
            color: active ? 0xf472b6 : 0x334155,
            emissive: active ? 0xdb2777 : 0x0f172a,
            emissiveIntensity: active ? 0.55 : 0.1,
            transparent: true,
            opacity: active ? 0.95 : 0.45,
          });
          const wedge = new THREE.Mesh(geo, mat);
          wedge.position.y = active ? -0.6 : -1.2;
          dynamicGroup.add(wedge);
        }
      } else if (variant === 'angle-lighthouse') {
        const deg = A;
        const rad = (deg * Math.PI) / 180;
        const sides = Math.max(3, Math.round(B));

        // Symmetry Polygon Base
        const polyGeo = new THREE.CylinderGeometry(3.2, 3.2, 0.25, sides);
        const polyMesh = new THREE.Mesh(
          polyGeo,
          new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            emissive: 0x38bdf8,
            emissiveIntensity: 0.22,
          })
        );
        polyMesh.position.y = -1.9;
        dynamicGroup.add(polyMesh);

        const polyEdges = new THREE.LineSegments(
          new THREE.EdgesGeometry(polyGeo),
          new THREE.LineBasicMaterial({ color: 0x38bdf8 })
        );
        polyEdges.position.y = -1.89;
        dynamicGroup.add(polyEdges);

        // Swept Angle Sector
        if (rad > 0.01) {
          const sectorGeo = new THREE.CylinderGeometry(2.6, 2.6, 0.15, 48, 1, false, 0, rad);
          const sectorMesh = new THREE.Mesh(
            sectorGeo,
            new THREE.MeshBasicMaterial({
              color: 0xfbbf24,
              transparent: true,
              opacity: 0.48,
              side: THREE.DoubleSide,
            })
          );
          sectorMesh.position.y = -1.65;
          dynamicGroup.add(sectorMesh);
        }

        // Fixed 0° Ray + Rotating Ray
        const makeRay = (angle: number, color: number) => {
          const bar = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.14, 3.6),
            new THREE.MeshBasicMaterial({ color })
          );
          const pivot = new THREE.Group();
          bar.position.z = 1.8;
          pivot.add(bar);
          pivot.position.y = -1.5;
          pivot.rotation.y = angle;
          dynamicGroup.add(pivot);
        };
        makeRay(0, 0x94a3b8);
        makeRay(rad, 0xfde047);
      } else if (variant === 'volume-cubes') {
        const L = Math.round(A);
        const W = Math.round(B);
        const H = Math.round(C);
        const layerColors = [0x06b6d4, 0x38bdf8, 0x818cf8, 0xc084fc, 0xf472b6, 0xfbbf24];

        for (let y = 0; y < H; y++) {
          for (let x = 0; x < L; x++) {
            for (let z = 0; z < W; z++) {
              const col = layerColors[y % layerColors.length];
              const cube = new THREE.Mesh(
                new THREE.BoxGeometry(0.68, 0.68, 0.68),
                new THREE.MeshStandardMaterial({
                  color: col,
                  emissive: col,
                  emissiveIntensity: 0.28,
                  transparent: true,
                  opacity: 0.88,
                })
              );
              cube.position.set(
                (x - (L - 1) / 2) * 0.74,
                -1.75 + y * 0.74,
                (z - (W - 1) / 2) * 0.74
              );
              dynamicGroup.add(cube);
            }
          }
        }
      } else if (variant === 'sky-grid') {
        // 3D Coordinate Axes & Drone
        const origin = new THREE.Vector3(-2.5, -1.8, -2.5);
        const makeAxis = (dir: THREE.Vector3, col: number) => {
          const arrow = new THREE.ArrowHelper(dir, origin, 6.2, col, 0.35, 0.2);
          dynamicGroup.add(arrow);
        };
        makeAxis(new THREE.Vector3(1, 0, 0), 0xf87171); // X East
        makeAxis(new THREE.Vector3(0, 0, 1), 0x34d399); // Y North
        makeAxis(new THREE.Vector3(0, 1, 0), 0x38bdf8); // Z Altitude

        const target = new THREE.Vector3(
          origin.x + A * 0.85,
          origin.y + C * 0.85,
          origin.z + B * 0.85
        );

        // Orthogonal Step Path
        const p1 = new THREE.Vector3(target.x, origin.y, origin.z);
        const p2 = new THREE.Vector3(target.x, origin.y, target.z);
        const stepGeo = new THREE.BufferGeometry().setFromPoints([origin, p1, p2, target]);
        dynamicGroup.add(
          new THREE.Line(stepGeo, new THREE.LineBasicMaterial({ color: 0xfbbf24 }))
        );

        const drone = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.48, 1),
          new THREE.MeshStandardMaterial({
            color: 0xfde047,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.85,
          })
        );
        drone.position.copy(target);
        dynamicGroup.add(drone);
        animatedRefs.spinner = drone;
      } else if (variant === 'integer-column') {
        // Sea Level Plane at y = 0
        const sea = new THREE.Mesh(
          new THREE.CylinderGeometry(3.2, 3.2, 0.08, 36),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.32,
          })
        );
        sea.position.y = 0;
        dynamicGroup.add(sea);

        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 7.5, 16),
          new THREE.MeshStandardMaterial({ color: 0x64748b })
        );
        dynamicGroup.add(pole);

        const net = A - B;
        const clampedY = Math.max(-3.2, Math.min(3.2, net * 0.35));
        const pod = new THREE.Mesh(
          new THREE.SphereGeometry(0.65, 28, 28),
          new THREE.MeshStandardMaterial({
            color: net >= 0 ? 0x34d399 : 0xf472b6,
            emissive: net >= 0 ? 0x059669 : 0xdb2777,
            emissiveIntensity: 0.6,
          })
        );
        pod.position.y = clampedY;
        dynamicGroup.add(pod);
      } else if (variant === 'gears') {
        const n1 = Math.max(8, Math.round(A));
        const n2 = Math.max(8, Math.round(B));
        const r1 = n1 * 0.095;
        const r2 = n2 * 0.095;

        const makeGear = (radius: number, teeth: number, hex: number) => {
          const g = new THREE.Group();
          const disc = new THREE.Mesh(
            new THREE.CylinderGeometry(radius, radius, 0.45, 32),
            new THREE.MeshStandardMaterial({
              color: hex,
              metalness: 0.6,
              roughness: 0.3,
            })
          );
          disc.rotation.x = Math.PI / 2;
          g.add(disc);
          for (let i = 0; i < teeth; i++) {
            const ang = (i / teeth) * Math.PI * 2;
            const tooth = new THREE.Mesh(
              new THREE.BoxGeometry(0.22, 0.34, 0.48),
              new THREE.MeshStandardMaterial({ color: hex })
            );
            tooth.position.set(Math.cos(ang) * (radius + 0.1), Math.sin(ang) * (radius + 0.1), 0);
            tooth.rotation.z = ang;
            g.add(tooth);
          }
          return g;
        };

        const g1 = makeGear(r1, n1, 0xfbbf24);
        const g2 = makeGear(r2, n2, 0x38bdf8);
        const totalSpan = r1 + r2 + 0.18;
        g1.position.set(-totalSpan * 0.45, 0.2, 0);
        g2.position.set(totalSpan * 0.55 - (totalSpan * 0.45 - (-totalSpan * 0.45) - totalSpan), 0.2, 0);
        g2.position.x = g1.position.x + totalSpan;

        dynamicGroup.add(g1, g2);
        animatedRefs.gear1 = g1;
        animatedRefs.gear2 = g2;
        animatedRefs.ratio = n1 / n2;
      } else if (variant === 'balance-scale') {
        // 2x + b vs 14
        const leftMass = 2 * A + B;
        const rightMass = 14;
        const balanced = Math.abs(leftMass - rightMass) < 0.01;

        const stand = new THREE.Mesh(
          new THREE.ConeGeometry(0.9, 2.6, 4),
          new THREE.MeshStandardMaterial({
            color: balanced ? 0x34d399 : 0x64748b,
            emissive: balanced ? 0x059669 : 0x000000,
            emissiveIntensity: balanced ? 0.7 : 0,
          })
        );
        stand.position.y = -0.9;
        dynamicGroup.add(stand);

        const beamGroup = new THREE.Group();
        beamGroup.position.y = 0.4;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(7.2, 0.22, 0.5),
          new THREE.MeshStandardMaterial({ color: balanced ? 0xfde047 : 0x94a3b8 })
        );
        beamGroup.add(bar);

        // Left 2 mystery crates + b weights
        for (let i = 0; i < 2; i++) {
          const crate = new THREE.Mesh(
            new THREE.BoxGeometry(0.75, 0.75, 0.75),
            new THREE.MeshStandardMaterial({
              color: 0xfbbf24,
              emissive: 0xd97706,
              emissiveIntensity: 0.5,
            })
          );
          crate.position.set(-3.0 + i * 0.9, 0.52, 0);
          beamGroup.add(crate);
        }
        for (let wIdx = 0; wIdx < Math.round(B); wIdx++) {
          const wt = new THREE.Mesh(
            new THREE.CylinderGeometry(0.22, 0.22, 0.35, 16),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8 })
          );
          wt.position.set(-3.2 + (wIdx % 4) * 0.5, 1.15 + Math.floor(wIdx / 4) * 0.4, 0);
          beamGroup.add(wt);
        }

        // Right 14 weights
        for (let rIdx = 0; rIdx < 14; rIdx++) {
          const wt = new THREE.Mesh(
            new THREE.CylinderGeometry(0.22, 0.22, 0.35, 16),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8 })
          );
          wt.position.set(1.8 + (rIdx % 5) * 0.46, 0.35 + Math.floor(rIdx / 5) * 0.4, 0);
          beamGroup.add(wt);
        }

        dynamicGroup.add(beamGroup);
        animatedRefs.scaleBeam = beamGroup;
        animatedRefs.targetTilt = Math.max(-0.38, Math.min(0.38, (leftMass - rightMass) * -0.045));
      } else if (variant === 'circle-wedges') {
        const N = Math.max(4, Math.round(A));
        const tUnzip = B / 100;
        const r = 2.4;
        const dTheta = (Math.PI * 2) / N;
        const halfN = N / 2;

        for (let i = 0; i < N; i++) {
          const geo = new THREE.CylinderGeometry(r, r, 0.4, 16, 1, false, -dTheta / 2, dTheta);
          const isTop = i >= halfN;
          const mat = new THREE.MeshStandardMaterial({
            color: isTop ? 0xfbbf24 : 0x38bdf8,
            emissive: isTop ? 0xb45309 : 0x0369a1,
            emissiveIntensity: 0.35,
          });
          const mesh = new THREE.Mesh(geo, mat);

          // Circle pose vs Interlocked Parallelogram pose
          const circleRot = i * dTheta;
          const idxInRow = i % halfN;
          const rowX = (idxInRow - (halfN - 1) / 2) * (r * dTheta) + (isTop ? (r * dTheta) / 2 : 0);
          const rectZ = isTop ? r * 0.5 : -r * 0.5;
          const rectRot = isTop ? Math.PI * 1.5 : Math.PI * 0.5;

          mesh.position.set(rowX * tUnzip, -1.2, rectZ * tUnzip);
          mesh.rotation.y = circleRot * (1 - tUnzip) + rectRot * tUnzip;
          dynamicGroup.add(mesh);
        }
      } else if (variant === 'pythagoras-squares') {
        const a = A * 0.48;
        const b = B * 0.48;
        const c = Math.hypot(a, b);
        const angle = Math.atan2(b, a);

        // Central right triangle
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(a, 0);
        shape.lineTo(0, b);
        shape.closePath();
        const triMesh = new THREE.Mesh(
          new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: false }),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc })
        );
        triMesh.position.set(-a * 0.4, -1.0, -0.12);
        dynamicGroup.add(triMesh);

        // Square a² below leg a
        const sqA = new THREE.Mesh(
          new THREE.BoxGeometry(a, a, 0.25),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4 })
        );
        sqA.position.set(-a * 0.4 + a / 2, -1.0 - a / 2, 0);
        dynamicGroup.add(sqA);

        // Square b² left of leg b
        const sqB = new THREE.Mesh(
          new THREE.BoxGeometry(b, b, 0.25),
          new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.4 })
        );
        sqB.position.set(-a * 0.4 - b / 2, -1.0 + b / 2, 0);
        dynamicGroup.add(sqB);

        // Tilted Square c² on hypotenuse from (a,0) to (0,b)
        const midX = -a * 0.4 + a / 2;
        const midY = -1.0 + b / 2;
        const nx = b / c;
        const ny = a / c;
        const sqC = new THREE.Mesh(
          new THREE.BoxGeometry(c, c, 0.25),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.5 })
        );
        sqC.position.set(midX + nx * (c / 2), midY + ny * (c / 2), 0);
        sqC.rotation.z = -angle;
        dynamicGroup.add(sqC);
      } else if (variant === 'trig-theodolite') {
        const rad = (A * Math.PI) / 180;
        const d = B * 0.48;
        const hTower = Math.min(6.5, d * Math.tan(rad));

        const base = new THREE.Mesh(
          new THREE.BoxGeometry(d, 0.12, 0.2),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        base.position.set(-2 + d / 2, -1.8, 0);
        dynamicGroup.add(base);

        const spire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.35, hTower, 16),
          new THREE.MeshStandardMaterial({
            color: 0xfbbf24,
            emissive: 0xd97706,
            emissiveIntensity: 0.5,
          })
        );
        spire.position.set(-2 + d, -1.8 + hTower / 2, 0);
        dynamicGroup.add(spire);

        const laserPts = [
          new THREE.Vector3(-2, -1.8, 0),
          new THREE.Vector3(-2 + d, -1.8 + hTower, 0),
        ];
        dynamicGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(laserPts),
            new THREE.LineBasicMaterial({ color: 0xf472b6 })
          )
        );
      } else if (variant === 'conic-slicer') {
        // Double Cone + Tilted Laser Plane
        const coneMat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
        });
        const topCone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.6, 40, 1, true), coneMat);
        topCone.rotation.x = Math.PI;
        topCone.position.y = 1.3;

        const botCone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.6, 40, 1, true), coneMat);
        botCone.position.y = -1.3;
        dynamicGroup.add(topCone, botCone);

        const plane = new THREE.Mesh(
          new THREE.PlaneGeometry(6.2, 6.2),
          new THREE.MeshStandardMaterial({
            color: 0xfbbf24,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.45,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
          })
        );
        plane.position.y = B - 0.5;
        plane.rotation.x = Math.PI / 2 - (A * Math.PI) / 180;
        dynamicGroup.add(plane);
      } else if (variant === 'linear-beams') {
        const makeTrack = (m: number, b: number, hex: number) => {
          const pts: THREE.Vector3[] = [];
          for (let x = 0; x <= 6; x += 0.2) {
            const y = m * x + b;
            pts.push(new THREE.Vector3(x - 3, (y - 6) * 0.35, 0));
          }
          const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.08, 8, false);
          dynamicGroup.add(new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: hex })));
        };
        makeTrack(3, 2, 0xfbbf24);
        makeTrack(A, B, 0x22d3ee);

        if (Math.abs(A - 3) > 0.01) {
          const ix = (B - 2) / (3 - A);
          if (ix >= -0.5 && ix <= 6.5) {
            const iy = 3 * ix + 2;
            const hit = new THREE.Mesh(
              new THREE.SphereGeometry(0.28, 20, 20),
              new THREE.MeshBasicMaterial({ color: 0xf472b6 })
            );
            hit.position.set(ix - 3, (iy - 6) * 0.35, 0);
            dynamicGroup.add(hit);
          }
        }
      } else if (variant === 'parabola-arc') {
        const pts: THREE.Vector3[] = [];
        for (let x = 0; x <= 8; x += 0.2) {
          const y = A * Math.pow(x - B, 2) + C;
          if (y >= -2) {
            pts.push(new THREE.Vector3(x - 4, y * 0.48 - 1.8, 0));
          }
        }
        if (pts.length > 2) {
          const curve = new THREE.CatmullRomCurve3(pts);
          const tube = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 64, 0.1, 12, false),
            new THREE.MeshStandardMaterial({
              color: 0xfbbf24,
              emissive: 0xf59e0b,
              emissiveIntensity: 0.7,
            })
          );
          dynamicGroup.add(tube);
        }
        // Apex ring gate
        const gate = new THREE.Mesh(
          new THREE.TorusGeometry(0.55, 0.06, 16, 32),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        gate.rotation.y = Math.PI / 2;
        gate.position.set(B - 4, C * 0.48 - 1.8, 0);
        dynamicGroup.add(gate);
      } else if (variant === 'exponential-towers') {
        for (let x = 0; x <= 6; x++) {
          const hExp = Math.min(7.5, Math.max(0.15, A * Math.pow(B, x) * 0.3));
          const hLin = Math.min(7.5, Math.max(0.15, (A + B * x) * 0.3));

          const expBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, hExp, 0.55),
            new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.45 })
          );
          expBar.position.set((x - 3) * 1.1, -2.0 + hExp / 2, -0.6);

          const linBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, hLin, 0.55),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.3 })
          );
          linBar.position.set((x - 3) * 1.1, -2.0 + hLin / 2, 0.6);

          dynamicGroup.add(expBar, linBar);
        }
      } else if (variant === 'unit-helix') {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(A * 0.75, 0.05, 16, 64),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(-3.4, 0, 0);
        dynamicGroup.add(ring);

        const pts: THREE.Vector3[] = [];
        for (let t = 0; t <= 6.8; t += 0.08) {
          pts.push(
            new THREE.Vector3(
              -3.4 + t,
              Math.sin(B * t) * A * 0.75,
              Math.cos(B * t) * A * 0.75
            )
          );
        }
        const helix = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.08, 10, false),
          new THREE.MeshStandardMaterial({
            color: 0xf472b6,
            emissive: 0xdb2777,
            emissiveIntensity: 0.65,
          })
        );
        dynamicGroup.add(helix);
      } else if (variant === 'complex-rotor') {
        const rMod = A;
        const thetaRad = (B * Math.PI) / 180;
        const disc = new THREE.Mesh(
          new THREE.RingGeometry(1.95, 2.02, 64),
          new THREE.MeshBasicMaterial({ color: 0x475569, side: THREE.DoubleSide })
        );
        disc.rotation.x = -Math.PI / 2;
        disc.position.y = -1.8;
        dynamicGroup.add(disc);

        for (let p = 1; p <= 5; p++) {
          const rp = Math.pow(rMod, p) * 1.8;
          const ang = p * thetaRad;
          const x = Math.cos(ang) * rp;
          const z = -Math.sin(ang) * rp;
          const y = -1.8 + p * 0.55;

          const rod = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, -1.8, 0),
            new THREE.Vector3(x, y, z),
          ]);
          dynamicGroup.add(new THREE.Line(rod, new THREE.LineBasicMaterial({ color: 0x38bdf8 })));

          const tip = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 20, 20),
            new THREE.MeshStandardMaterial({
              color: p === 1 ? 0x34d399 : 0xfbbf24,
              emissive: p === 1 ? 0x059669 : 0xd97706,
              emissiveIntensity: 0.7,
            })
          );
          tip.position.set(x, y, z);
          dynamicGroup.add(tip);
        }
      } else if (variant === 'basis-cube') {
        // Matrix [[sx, k, 0], [0, sy, 0], [0, 0, 1]]
        const sx = A;
        const sy = B;
        const k = C;
        const det = sx * sy;

        const mapPt = (x: number, y: number, z: number) =>
          new THREE.Vector3((sx * x + k * y) * 1.35, (sy * y) * 1.35 - 1.2, z * 1.35);

        const corners = [
          [0, 0, 0],
          [1, 0, 0],
          [1, 1, 0],
          [0, 1, 0],
          [0, 0, 1],
          [1, 0, 1],
          [1, 1, 1],
          [0, 1, 1],
        ].map(([x, y, z]) => mapPt(x, y, z));

        const edgePairs = [
          [0, 1], [1, 2], [2, 3], [3, 0],
          [4, 5], [5, 6], [6, 7], [7, 4],
          [0, 4], [1, 5], [2, 6], [3, 7],
        ];
        const col = Math.abs(det) < 0.01 ? 0xef4444 : det < 0 ? 0xe879f9 : 0x38bdf8;
        edgePairs.forEach(([i, j]) => {
          const g = new THREE.BufferGeometry().setFromPoints([corners[i], corners[j]]);
          dynamicGroup.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: col })));
        });
        corners.forEach((pt) => {
          const sp = new THREE.Mesh(
            new THREE.SphereGeometry(0.13, 12, 12),
            new THREE.MeshBasicMaterial({ color: 0xfde047 })
          );
          sp.position.copy(pt);
          dynamicGroup.add(sp);
        });
      } else if (variant === 'normal-bell-3d') {
        const mu = A;
        const sigma = Math.max(0.4, B);
        const segs = 38;
        const geo = new THREE.PlaneGeometry(8, 8, segs, segs);
        geo.rotateX(-Math.PI / 2);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const r2 = Math.pow(x - mu, 2) + z * z;
          const height = (4.5 / sigma) * Math.exp(-r2 / (2 * sigma * sigma));
          pos.setY(i, -1.9 + height);
        }
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({
            color: 0xa78bfa,
            emissive: 0x6d28d9,
            emissiveIntensity: 0.35,
            wireframe: false,
            side: THREE.DoubleSide,
          })
        );
        const wire = new THREE.Mesh(
          geo,
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.35 })
        );
        dynamicGroup.add(mesh, wire);
      } else if (variant === 'secant-tangent-3d') {
        const f = (x: number) => -0.25 * x * x * x + 1.5 * x + 0.5;
        const df = (x: number) => -0.75 * x * x + 1.5;

        const pts: THREE.Vector3[] = [];
        for (let x = -3.2; x <= 3.2; x += 0.1) {
          pts.push(new THREE.Vector3(x * 1.2, f(x), 0));
        }
        dynamicGroup.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.08, 10, false),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc })
          )
        );

        const x0 = A;
        const hStep = B;
        const y0 = f(x0);
        const y1 = f(x0 + hStep);
        const mTan = df(x0);
        const mSec = (y1 - y0) / hStep;

        const makeBeam = (slope: number, hex: number, zOff: number) => {
          const pA = new THREE.Vector3((x0 - 2.2) * 1.2, y0 - slope * 2.2, zOff);
          const pB = new THREE.Vector3((x0 + 2.2) * 1.2, y0 + slope * 2.2, zOff);
          const tube = new THREE.TubeGeometry(new THREE.LineCurve3(pA, pB), 8, 0.055, 8, false);
          dynamicGroup.add(new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: hex })));
        };
        makeBeam(mTan, 0xfbbf24, 0.08);
        makeBeam(mSec, 0x22d3ee, -0.08);

        const dot0 = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 16, 16),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
        );
        dot0.position.set(x0 * 1.2, y0, 0.08);
        const dot1 = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 16, 16),
          new THREE.MeshBasicMaterial({ color: 0x22d3ee })
        );
        dot1.position.set((x0 + hStep) * 1.2, y1, -0.08);
        dynamicGroup.add(dot0, dot1);
      } else {
        // 'revolution-lathe': 3D Solids of Revolution & Riemann Disks
        const N = Math.max(3, Math.round(A));
        const sweepRad = (B * Math.PI) / 180;
        const radiusFn = (u: number) => 0.55 + 1.45 * Math.sin(u * 0.85) + 0.25 * u;
        const xSpan = 5.6;
        const dx = xSpan / N;

        for (let i = 0; i < N; i++) {
          const uMid = (i + 0.5) * (3.2 / N);
          const rVal = radiusFn(uMid);
          const diskGeo = new THREE.CylinderGeometry(
            rVal,
            rVal,
            dx * 0.92,
            36,
            1,
            false,
            0,
            sweepRad
          );
          diskGeo.rotateZ(Math.PI / 2);
          const hueColor = new THREE.Color().setHSL(0.09 + (i / N) * 0.45, 0.85, 0.58);
          const disk = new THREE.Mesh(
            diskGeo,
            new THREE.MeshStandardMaterial({
              color: hueColor,
              transparent: true,
              opacity: 0.82,
              side: THREE.DoubleSide,
              roughness: 0.25,
              metalness: 0.35,
            })
          );
          disk.position.set(-2.8 + (i + 0.5) * dx, 0, 0);
          dynamicGroup.add(disk);
        }
      }
    };

    rebuildFnRef.current = buildSceneContent;
    buildSceneContent();

    // Camera Orbit Controls
    let isDown = false;
    let prev = { x: 0, y: 0 };
    let theta = 0.65;
    let phi = 1.08;
    let radius = 11.2;

    const onDown = (e: PointerEvent) => {
      isDown = true;
      prev = { x: e.clientX, y: e.clientY };
      onInteract();
    };
    const onMove = (e: PointerEvent) => {
      if (!isDown) return;
      theta += (e.clientX - prev.x) * 0.008;
      phi = Math.max(0.25, Math.min(1.48, phi - (e.clientY - prev.y) * 0.007));
      prev = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => {
      isDown = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      radius = Math.max(5.5, Math.min(22, radius + e.deltaY * 0.012));
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    const clock = new THREE.Clock();
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const t = clock.getElapsedTime();

      if (!isDown) {
        theta += 0.0018;
      }

      camera.position.set(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi) + 0.5,
        radius * Math.sin(phi) * Math.sin(theta)
      );
      camera.lookAt(0, -0.4, 0);

      if (animatedRefs.gear1 && animatedRefs.gear2 && animatedRefs.ratio) {
        animatedRefs.gear1.rotation.z = t * 1.1;
        animatedRefs.gear2.rotation.z = -t * 1.1 * animatedRefs.ratio;
      }
      if (animatedRefs.scaleBeam && animatedRefs.targetTilt !== undefined) {
        animatedRefs.scaleBeam.rotation.z +=
          (animatedRefs.targetTilt - animatedRefs.scaleBeam.rotation.z) * 0.1;
      }
      if (animatedRefs.spinner) {
        animatedRefs.spinner.rotation.y = t * 1.8;
      }

      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      domEl.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      domEl.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, [node.id, onInteract]);

  // Live telemetry summary line tailored to variant
  const getTelemetryBadge = (): string => {
    const v = lab3D.variant;
    if (v === 'subitize') return `${paramA} + ${paramB} = ${paramA + paramB} Total Fireflies`;
    if (v === 'place-value') {
      const tens = paramA + Math.floor(paramB / 10);
      const ones = paramB % 10;
      return `${tens} Ten-Rods + ${ones} Units = ${tens * 10 + ones}`;
    }
    if (v === 'array-grid') return `${paramA} × ${paramB} = ${paramA * paramB} Tiles (${(paramA * paramB) % 2 === 0 ? 'Even' : 'Odd'})`;
    if (v === 'area-split') return `${paramA}×(${paramB}+${paramC}) = ${paramA * paramB} + ${paramA * paramC} = ${paramA * (paramB + paramC)}`;
    if (v === 'fraction-disc') {
      const num = Math.min(paramA, paramB);
      return `Fraction ${num}/${paramB} = ${((num / Math.max(1, paramB)) * 100).toFixed(1)}%`;
    }
    if (v === 'angle-lighthouse') return `Turn = ${paramA}° (${(paramA / 360).toFixed(2)} rev) · ${paramB}-gon Symmetry`;
    if (v === 'volume-cubes') return `Base ${paramA * paramB} × Height ${paramC} = ${paramA * paramB * paramC} Unit³`;
    if (v === 'sky-grid') return `Drone Vector (${paramA}, ${paramB}, ${paramC}) · Distance = ${Math.hypot(paramA, paramB, paramC).toFixed(2)}`;
    if (v === 'integer-column') return `(+${paramA}) + (−${paramB}) = ${paramA - paramB} m · |Depth| = ${Math.abs(paramA - paramB)} m`;
    if (v === 'gears') return `Gear Ratio ${paramA}:${paramB} → Driven Speed = ${(paramA / paramB).toFixed(2)}× Driver`;
    if (v === 'balance-scale') {
      const left = 2 * paramA + paramB;
      return `Left (2·${paramA}+${paramB} = ${left} kg) ${left === 14 ? '=== BALANCED! ===' : 'vs'} Right (14 kg)`;
    }
    if (v === 'circle-wedges') return `${paramA} Wedges · Unzip ${paramB}% → Base πr × Height r = πr²`;
    if (v === 'pythagoras-squares') return `a²(${paramA * paramA}) + b²(${paramB * paramB}) = c²(${paramA * paramA + paramB * paramB}) → c = ${Math.hypot(paramA, paramB).toFixed(2)}`;
    if (v === 'trig-theodolite') return `Height = ${paramB}·tan(${paramA}°) = ${(paramB * Math.tan((paramA * Math.PI) / 180)).toFixed(2)} m`;
    if (v === 'conic-slicer') {
      const conicType =
        paramA === 0 ? 'Circle' : paramA < 38 ? 'Ellipse' : paramA <= 44 ? 'Parabola!' : 'Hyperbola';
      return `Slice Angle ${paramA}° → Conic Section: ${conicType}`;
    }
    if (v === 'linear-beams') {
      const parallel = Math.abs(paramA - 3) < 0.01;
      return parallel
        ? `Slopes Match (m = 3) → Parallel Tracks (0 Intersections!)`
        : `Crosses Gold y=3x+2 at x = ${((paramB - 2) / (3 - paramA)).toFixed(2)}`;
    }
    if (v === 'parabola-arc') return `y = ${paramA}(x − ${paramB})² + ${paramC} · Vertex (${paramB}, ${paramC})`;
    if (v === 'exponential-towers') return `At x=6: Exp = ${(paramA * Math.pow(paramB, 6)).toFixed(1)} vs Linear = ${(paramA + paramB * 6).toFixed(1)}`;
    if (v === 'unit-helix') return `y = ${paramA}·sin(${paramB}t) · Period T = ${((2 * Math.PI) / paramB).toFixed(2)} rad`;
    if (v === 'complex-rotor') return `z = ${paramA.toFixed(2)}·e^(i·${paramB}°) → z³ angle = ${(3 * paramB) % 360}°`;
    if (v === 'basis-cube') return `Determinant det(A) = (${paramA})(${paramB}) = ${(paramA * paramB).toFixed(2)}× Volume`;
    if (v === 'normal-bell-3d') return `Gaussian N(μ=${paramA}, σ=${paramB}) · 95% within [${(paramA - 2 * paramB).toFixed(1)}, ${(paramA + 2 * paramB).toFixed(1)}]`;
    if (v === 'secant-tangent-3d') {
      const mTan = -0.75 * paramA * paramA + 1.5;
      return `x = ${paramA.toFixed(1)}, Δx = ${paramB.toFixed(2)} → Instantaneous Tangent f′(x) = ${mTan.toFixed(2)}`;
    }
    return `${paramA} Riemann Disks · ${paramB}° Revolution Sweep`;
  };

  return (
    <div className="flex flex-col h-full gap-3">
      {/* 3D Viewport */}
      <div className="relative flex-1 min-h-[290px] rounded-2xl overflow-hidden bg-slate-950/85 border border-slate-800/90">
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Overlay Header */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
          <div className="bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-3 py-1.5">
            <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
              <Box className="w-3.5 h-3.5" />
              {lab3D.title}
            </div>
            <div className="text-[11px] text-cyan-200 font-mono-tech mt-0.5">
              {getTelemetryBadge()}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick(0.9);
              setParamA(lab3D.defaultParamA);
              setParamB(lab3D.defaultParamB);
              setParamC(lab3D.defaultParamC);
            }}
            className="pointer-events-auto flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/85 border border-slate-700 text-xs text-slate-300 hover:text-white hover:border-slate-500 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

        <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 text-[11px] text-slate-300/90 bg-slate-950/75 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-slate-800/80">
          {lab3D.instructions}
        </div>
      </div>

      {/* Parametric Sliders */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 prism-panel rounded-xl p-3">
        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-xs">
            <label htmlFor={paramAId} className="text-slate-300 font-medium">{lab3D.paramALabel}</label>
            <span className="font-mono-tech font-bold text-amber-300">{paramA}</span>
          </div>
          <input
            id={paramAId}
            type="range"
            className="prism-slider w-full"
            min={lab3D.paramAMin}
            max={lab3D.paramAMax}
            step={lab3D.paramAStep}
            value={paramA}
            onChange={(e) => {
              const val = Number(e.target.value);
              setParamA(val);
              onInteract();
              soundEngine.playHarmonicTone(240 + val * 18, 0.08);
            }}
          />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-xs">
            <label htmlFor={paramBId} className="text-slate-300 font-medium">{lab3D.paramBLabel}</label>
            <span className="font-mono-tech font-bold text-cyan-300">{paramB}</span>
          </div>
          <input
            id={paramBId}
            type="range"
            className="prism-slider w-full"
            min={lab3D.paramBMin}
            max={lab3D.paramBMax}
            step={lab3D.paramBStep}
            value={paramB}
            onChange={(e) => {
              const val = Number(e.target.value);
              setParamB(val);
              onInteract();
              soundEngine.playHarmonicTone(300 + val * 12, 0.08);
            }}
          />
        </div>

        {lab3D.paramCLabel ? (
          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-xs">
              <label htmlFor={paramCId} className="text-slate-300 font-medium">{lab3D.paramCLabel}</label>
              <span className="font-mono-tech font-bold text-emerald-300">{paramC}</span>
            </div>
            <input
              id={paramCId}
              type="range"
              className="prism-slider w-full"
              min={lab3D.paramCMin ?? 0}
              max={lab3D.paramCMax ?? 10}
              step={lab3D.paramCStep ?? 1}
              value={paramC}
              onChange={(e) => {
                const val = Number(e.target.value);
                setParamC(val);
                onInteract();
                soundEngine.playHarmonicTone(360 + val * 15, 0.08);
              }}
            />
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-900/60 rounded-lg px-3 py-2 border border-slate-800">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <span>Drag inside 3D viewport to orbit 360° & scroll to zoom.</span>
          </div>
        )}
      </div>
    </div>
  );
};
