import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ConceptNode, RealmId, MathStrandId } from '../types/curriculum';
import {
  ALL_CONCEPTS,
  DEPENDENCY_EDGES,
  getFullAncestry,
  getFullDescendants,
  isNodeUnlocked,
} from '../data/dependencyGraph';
import { REALMS } from '../data/realmsAndStrands';
import { soundEngine } from '../audio/soundEngine';
import { Lock, Sparkles, Star } from 'lucide-react';

interface Constellation3DProps {
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onEnterChamber: (nodeId: string, triggerEl?: HTMLElement | null) => void;
  masteredIds: ReadonlySet<string>;
  getNodeStars: (nodeId: string, challengeIds: string[]) => number;
  sandboxUnlockAll: boolean;
  realmFilter: RealmId | 'all';
  strandFilter: MathStrandId | 'all';
  isModalOpen?: boolean;
}

interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  distance: number;
}

function getNodePosition(node: ConceptNode): THREE.Vector3 {
  const x = Math.cos(node.orbitAngle) * node.orbitRadius;
  const z = Math.sin(node.orbitAngle) * node.orbitRadius;
  const y = node.orbitElevation * 3.0;
  return new THREE.Vector3(x, y, z);
}

export const Constellation3D: React.FC<Constellation3DProps> = ({
  selectedNodeId,
  onSelectNode,
  onEnterChamber,
  masteredIds,
  getNodeStars,
  sandboxUnlockAll,
  realmFilter,
  strandFilter,
  isModalOpen = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);

  // Refs for reactive loop reading latest props without recreating WebGL context
  const stateRef = useRef({
    selectedNodeId,
    hoveredId,
    realmFilter,
    strandFilter,
    masteredIds,
    sandboxUnlockAll,
  });
  stateRef.current = {
    selectedNodeId,
    hoveredId,
    realmFilter,
    strandFilter,
    masteredIds,
    sandboxUnlockAll,
  };

  const cameraTargetRef = useRef<{
    theta: number;
    phi: number;
    radius: number;
    lookAt: THREE.Vector3;
  }>({
    theta: 0.75,
    phi: 0.92,
    radius: 42,
    lookAt: new THREE.Vector3(0, 0, 0),
  });

  // Smooth camera focus when a node is selected
  useEffect(() => {
    if (selectedNodeId) {
      const node = ALL_CONCEPTS.find((c) => c.id === selectedNodeId);
      if (node) {
        const pos = getNodePosition(node);
        cameraTargetRef.current.lookAt = pos.clone().multiplyScalar(0.55);
        cameraTargetRef.current.theta = Math.atan2(pos.z, pos.x) + 0.35;
        cameraTargetRef.current.radius = Math.max(24, node.orbitRadius * 1.35);
        cameraTargetRef.current.phi = 1.02;
      }
    } else {
      cameraTargetRef.current.lookAt = new THREE.Vector3(0, 0, 0);
      cameraTargetRef.current.radius = 42;
      cameraTargetRef.current.phi = 0.92;
    }
  }, [selectedNodeId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050816, 0.0085);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 300);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x94a3b8, 0.9);
    scene.add(ambientLight);

    const coreLight = new THREE.PointLight(0xfbbf24, 3.2, 80);
    coreLight.position.set(0, 2, 0);
    scene.add(coreLight);

    const rimLight1 = new THREE.DirectionalLight(0x38bdf8, 1.3);
    rimLight1.position.set(25, 35, 20);
    scene.add(rimLight1);

    const rimLight2 = new THREE.DirectionalLight(0xc084fc, 1.0);
    rimLight2.position.set(-30, 20, -25);
    scene.add(rimLight2);

    // Central Astrolabe Core
    const coreGroup = new THREE.Group();
    const sunGeo = new THREE.IcosahedronGeometry(1.9, 2);
    const sunMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      metalness: 0.6,
      wireframe: false,
    });
    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    coreGroup.add(sunMesh);

    const armillary1 = new THREE.Mesh(
      new THREE.TorusGeometry(2.9, 0.055, 16, 80),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.7 })
    );
    const armillary2 = new THREE.Mesh(
      new THREE.TorusGeometry(3.5, 0.045, 16, 80),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 })
    );
    armillary2.rotation.x = Math.PI / 3;
    coreGroup.add(armillary1, armillary2);
    scene.add(coreGroup);

    // 4 Realm Orbital Rings
    Object.values(REALMS).forEach((realm) => {
      const ringGeo = new THREE.RingGeometry(realm.ringRadius - 0.08, realm.ringRadius + 0.08, 128);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(realm.color),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.22,
      });
      scene.add(new THREE.Mesh(ringGeo, ringMat));
    });

    // Deep-space starfield
    const starCount = 1600;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color('#e2e8f0'),
      new THREE.Color('#fde047'),
      new THREE.Color('#38bdf8'),
      new THREE.Color('#c084fc'),
    ];
    for (let i = 0; i < starCount; i++) {
      const r = 38 + Math.random() * 95;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi) * 0.65;
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const col = palette[i % palette.length];
      starColors[i * 3] = col.r;
      starColors[i * 3 + 1] = col.g;
      starColors[i * 3 + 2] = col.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.35,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
    });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // 24 Concept Shrines
    const nodeMeshes: Map<
      string,
      {
        group: THREE.Group;
        core: THREE.Mesh;
        halo: THREE.Mesh;
        basePos: THREE.Vector3;
        node: ConceptNode;
      }
    > = new Map();
    const pickableMeshes: THREE.Object3D[] = [];

    ALL_CONCEPTS.forEach((node) => {
      const pos = getNodePosition(node);
      const group = new THREE.Group();
      group.position.copy(pos);

      let geo: THREE.BufferGeometry;
      switch (node.strand) {
        case 'number':
          geo = new THREE.OctahedronGeometry(0.85, 0);
          break;
        case 'algebra':
          geo = new THREE.DodecahedronGeometry(0.82, 0);
          break;
        case 'ratios':
          geo = new THREE.TorusKnotGeometry(0.5, 0.16, 48, 8);
          break;
        case 'geometry':
          geo = new THREE.IcosahedronGeometry(0.85, 0);
          break;
        case 'data':
          geo = new THREE.CylinderGeometry(0.65, 0.65, 1.1, 6);
          break;
        case 'calculus':
        default:
          geo = new THREE.IcosahedronGeometry(0.92, 1);
          break;
      }

      const color = new THREE.Color(node.accentColor);
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.55,
      });
      const core = new THREE.Mesh(geo, mat);
      core.userData = { nodeId: node.id };
      group.add(core);
      pickableMeshes.push(core);

      const haloGeo = new THREE.RingGeometry(1.1, 1.28, 32);
      haloGeo.rotateX(-Math.PI / 2);
      const haloMat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      group.add(halo);

      scene.add(group);
      nodeMeshes.set(node.id, { group, core, halo, basePos: pos, node });
    });

    // 46 Dependency Energy Conduits
    const edgeObjects: {
      line: THREE.Line;
      mat: THREE.LineBasicMaterial;
      from: string;
      to: string;
      type: string;
    }[] = [];

    DEPENDENCY_EDGES.forEach((edge) => {
      const fromEntry = nodeMeshes.get(edge.from);
      const toEntry = nodeMeshes.get(edge.to);
      if (!fromEntry || !toEntry) return;

      const p1 = fromEntry.basePos;
      const p2 = toEntry.basePos;
      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      const dist = p1.distanceTo(p2);
      mid.y += Math.min(4.2, dist * 0.16);

      const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
      const pts = curve.getPoints(32);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0x475569,
        transparent: true,
        opacity: 0.24,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      scene.add(line);
      edgeObjects.push({
        line,
        mat: lineMat,
        from: edge.from,
        to: edge.to,
        type: edge.type,
      });
    });

    // Mouse / Pointer Orbit + Raycasting
    let isDragging = false;
    let pointerDownPos = { x: 0, y: 0 };
    let prevPointer = { x: 0, y: 0 };
    let currentTheta = cameraTargetRef.current.theta;
    let currentPhi = cameraTargetRef.current.phi;
    let currentRadius = cameraTargetRef.current.radius;
    const currentLookAt = new THREE.Vector3(0, 0, 0);
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      prevPointer = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (isDragging) {
        const dx = e.clientX - prevPointer.x;
        const dy = e.clientY - prevPointer.y;
        cameraTargetRef.current.theta += dx * 0.0065;
        cameraTargetRef.current.phi = Math.max(
          0.32,
          Math.min(1.42, cameraTargetRef.current.phi - dy * 0.0055)
        );
        prevPointer = { x: e.clientX, y: e.clientY };
        return;
      }

      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId as string;
        renderer.domElement.style.cursor = 'pointer';
        if (stateRef.current.hoveredId !== hitId) {
          setHoveredId(hitId);
        }
      } else {
        renderer.domElement.style.cursor = 'grab';
        if (stateRef.current.hoveredId !== null) {
          setHoveredId(null);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      const movedDist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (movedDist < 6) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(pickableMeshes, false);
        if (hits.length > 0) {
          const hitId = hits[0].object.userData.nodeId as string;
          const node = ALL_CONCEPTS.find((c) => c.id === hitId);
          if (node) soundEngine.playNodeSelect(node.gradeOrder);
          onSelectNode(hitId);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraTargetRef.current.radius = Math.max(
        16,
        Math.min(68, cameraTargetRef.current.radius + e.deltaY * 0.03)
      );
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop
    let animId = 0;
    let frameCounter = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      frameCounter++;

      // Gentle auto-drift when idle and no node locked
      if (!isDragging && !stateRef.current.selectedNodeId) {
        cameraTargetRef.current.theta += 0.0007;
      }

      // Smooth camera damping
      currentTheta += (cameraTargetRef.current.theta - currentTheta) * 0.07;
      currentPhi += (cameraTargetRef.current.phi - currentPhi) * 0.07;
      currentRadius += (cameraTargetRef.current.radius - currentRadius) * 0.07;
      currentLookAt.lerp(cameraTargetRef.current.lookAt, 0.07);

      camera.position.set(
        currentLookAt.x + currentRadius * Math.sin(currentPhi) * Math.cos(currentTheta),
        currentLookAt.y + currentRadius * Math.cos(currentPhi),
        currentLookAt.z + currentRadius * Math.sin(currentPhi) * Math.sin(currentTheta)
      );
      camera.lookAt(currentLookAt);

      // Animate core astrolabe
      sunMesh.rotation.y = t * 0.35;
      armillary1.rotation.z = t * 0.4;
      armillary1.rotation.x = Math.sin(t * 0.5) * 0.4;
      armillary2.rotation.y = -t * 0.5;
      starField.rotation.y = t * 0.015;

      const focusId = stateRef.current.hoveredId || stateRef.current.selectedNodeId;
      const ancestors = focusId ? getFullAncestry(focusId) : null;
      const descendants = focusId ? getFullDescendants(focusId) : null;

      // Update nodes
      nodeMeshes.forEach((entry, id) => {
        const { group, core, halo, basePos, node } = entry;
        group.position.y = basePos.y + Math.sin(t * 1.6 + node.orbitAngle * 3) * 0.22;
        core.rotation.y = t * 0.65 + node.gradeOrder;
        core.rotation.x = Math.sin(t * 0.4 + node.gradeOrder) * 0.25;

        const matchesFilter =
          (stateRef.current.realmFilter === 'all' ||
            node.realm === stateRef.current.realmFilter) &&
          (stateRef.current.strandFilter === 'all' ||
            node.strand === stateRef.current.strandFilter);

        const isFocused = focusId === id;
        const isRelated =
          !focusId ||
          isFocused ||
          (ancestors && ancestors.has(id)) ||
          (descendants && descendants.has(id));

        const targetScale = isFocused ? 1.48 : matchesFilter && isRelated ? 1.0 : 0.62;
        group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);

        const stdMat = core.material as THREE.MeshStandardMaterial;
        const unlocked = isNodeUnlocked(
          id,
          stateRef.current.masteredIds,
          stateRef.current.sandboxUnlockAll
        );
        stdMat.emissiveIntensity = !matchesFilter
          ? 0.08
          : isFocused
          ? 1.15
          : unlocked
          ? 0.52
          : 0.14;
        (halo.material as THREE.MeshBasicMaterial).opacity = isFocused
          ? 0.9
          : matchesFilter && isRelated
          ? 0.42
          : 0.08;
      });

      // Update dependency edges
      edgeObjects.forEach((eo) => {
        if (!focusId) {
          eo.mat.color.setHex(
            eo.type === 'geometric-algebraic-bridge' ? 0x818cf8 : 0x38bdf8
          );
          eo.mat.opacity = 0.2;
        } else if (eo.to === focusId || (ancestors && ancestors.has(eo.to) && ancestors.has(eo.from))) {
          // Ancestor incoming chain -> Luminous Cyan
          eo.mat.color.setHex(0x22d3ee);
          eo.mat.opacity = 0.92;
        } else if (
          eo.from === focusId ||
          (descendants && descendants.has(eo.from) && descendants.has(eo.to))
        ) {
          // Unlocked downstream chain -> Radiant Gold
          eo.mat.color.setHex(0xfbbf24);
          eo.mat.opacity = 0.92;
        } else {
          eo.mat.color.setHex(0x334155);
          eo.mat.opacity = 0.06;
        }
      });

      renderer.render(scene, camera);

      // Update projected 2D labels every 2 frames for silky 60fps with minimal React overhead
      if (frameCounter % 2 === 0 && container) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        const nextLabels: ProjectedLabel[] = [];
        const tempV = new THREE.Vector3();

        nodeMeshes.forEach((entry, id) => {
          tempV.copy(entry.group.position);
          tempV.y += 1.25;
          const dist = camera.position.distanceTo(tempV);
          tempV.project(camera);
          const visible = tempV.z < 1 && tempV.x >= -1.05 && tempV.x <= 1.05 && tempV.y >= -1.05 && tempV.y <= 1.05;
          nextLabels.push({
            id,
            x: (tempV.x * 0.5 + 0.5) * w,
            y: (-tempV.y * 0.5 + 0.5) * h,
            visible,
            distance: dist,
          });
        });
        setLabels(nextLabels);
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, [onSelectNode]);

  const activeFocusId = hoveredId || selectedNodeId;
  const activeAncestors = activeFocusId ? getFullAncestry(activeFocusId) : null;
  const activeDescendants = activeFocusId ? getFullDescendants(activeFocusId) : null;

  return (
    <div className="relative w-full h-full select-none overflow-hidden">
      <div ref={containerRef} className="w-full h-full" />

      {/* Projected Screen-Space Interactive Shrine Badges */}
      {!isModalOpen ? (
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {labels.map((lbl) => {
          if (!lbl.visible) return null;
          const node = ALL_CONCEPTS.find((c) => c.id === lbl.id);
          if (!node) return null;

          const matchesFilter =
            (realmFilter === 'all' || node.realm === realmFilter) &&
            (strandFilter === 'all' || node.strand === strandFilter);
          if (!matchesFilter) return null;

          const isSelected = selectedNodeId === node.id;
          const isHovered = hoveredId === node.id;
          const isAncestor = activeAncestors?.has(node.id) ?? false;
          const isDescendant = activeDescendants?.has(node.id) ?? false;
          const dimmed =
            Boolean(activeFocusId) &&
            !isSelected &&
            !isHovered &&
            !isAncestor &&
            !isDescendant;

          const stars = getNodeStars(
            node.id,
            node.challenges.map((c) => c.id)
          );
          const unlocked = isNodeUnlocked(node.id, masteredIds, sandboxUnlockAll);

          return (
            <button
              key={node.id}
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                soundEngine.playNodeSelect(node.gradeOrder);
                if (isSelected) {
                  onEnterChamber(node.id, e.currentTarget);
                } else {
                  onSelectNode(node.id);
                }
              }}
              onMouseEnter={() => setHoveredId(node.id)}
              onMouseLeave={() => setHoveredId(null)}
              style={{
                transform: `translate(-50%, -100%) translate(${lbl.x}px, ${lbl.y}px)`,
                zIndex: isSelected || isHovered ? 15 : Math.max(1, Math.min(12, Math.round(60 - lbl.distance))),
              }}
              className={`pointer-events-auto absolute top-0 left-0 transition-opacity duration-200 group ${
                dimmed ? 'opacity-25' : 'opacity-95'
              }`}
            >
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border backdrop-blur-md transition-all ${
                  isSelected
                    ? 'bg-amber-400/25 border-amber-300 text-amber-100 scale-110 shadow-[0_0_20px_rgba(251,191,36,0.45)]'
                    : isAncestor
                    ? 'bg-cyan-950/85 border-cyan-400/80 text-cyan-100'
                    : isDescendant
                    ? 'bg-amber-950/85 border-amber-400/80 text-amber-100'
                    : 'bg-slate-900/80 border-slate-700/80 text-slate-200 hover:border-slate-400'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: node.accentColor }}
                />
                <span className="text-[10px] font-mono-tech uppercase opacity-75">
                  {node.gradeOrder === 0 ? 'K' : `G${Math.floor(node.gradeOrder)}`}
                </span>
                <span className="max-w-[145px] truncate">{node.title}</span>
                {!unlocked ? (
                  <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                ) : stars > 0 ? (
                  <span className="flex items-center text-amber-300 ml-0.5">
                    <Star className="w-3 h-3 fill-amber-300" />
                    <span className="text-[10px] ml-0.5">{stars}</span>
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
      ) : null}

      {/* Bottom-Left Constellation Legend */}
      <div className="pointer-events-none absolute bottom-4 left-4 hidden md:flex flex-col gap-1.5 prism-panel rounded-xl px-3.5 py-2.5 text-xs text-slate-300">
        <div className="flex items-center gap-2 font-semibold text-slate-100">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>3D Celestial Atlas Controls</span>
        </div>
        <div className="text-[11px] text-slate-400">
          Drag to orbit · Scroll to zoom · Click any Shrine to trace K–12 lineage
        </div>
        <div className="flex items-center gap-4 pt-1 text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-cyan-400 inline-block" /> Foundations (Prerequisites)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-amber-400 inline-block" /> Unlocks (Future Topics)
          </span>
        </div>
      </div>
    </div>
  );
};
