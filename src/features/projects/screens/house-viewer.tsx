"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Button } from "@/components/ui/button";
import { BLOCK_KIND_ORDER, BLOCK_TYPES, DEFAULT_BLOCK_KIND, type BlockKind } from "@/lib/model3d/block-types";
import { makeFloorTexture, makeOpenings, makeRealisticWalls } from "@/lib/model3d/block-meshes";
import {
  buildHouseModel,
  canWalkTo,
  describeWall,
  roomAt,
  wallAtPoint,
  type HouseModel,
  type WallDetails,
} from "@/lib/model3d/house-model";
import { makeConcreteStructure, makeGypsumCeiling, makeMamadWalls, makePaintedWalls, makeRebarCage, makeSteelFrame } from "@/lib/model3d/trade-meshes";
import { formatRebarLayout, type RebarLayout } from "@/lib/plans/rebarParse";
import { floorLabel } from "@/lib/plans/floorDetect";
import { stageFromTrade, type BuildStage } from "@/lib/plans/buildStages";
import type { WorkTrade } from "@/lib/trades/work-trades";
import type { Room } from "@/types/domain";

export type ViewerTrade = WorkTrade | "all";

type ViewMode = "orbit" | "walk";

interface OpeningPick {
  type: "opening";
  kind: "door" | "window";
  widthM: number;
  heightM: number;
  sillM: number;
}

interface WallPick extends WallDetails {
  type: "wall";
}

interface RebarPick {
  type: "rebar";
  kind: "slab" | "wall" | "column";
  detail: string;
}

type ViewerPick = OpeningPick | WallPick | RebarPick;

function formatCm(meters: number, unitLabel: string): string {
  return `${Math.round(meters * 100)} ${unitLabel}`;
}

function formatArea(meters2: number, unitLabel: string): string {
  return `${meters2.toFixed(1)} ${unitLabel}`;
}

function isPickableMesh(object: THREE.Object3D): boolean {
  if (!(object as THREE.Mesh).isMesh) return false;
  let current: THREE.Object3D | null = object;
  while (current) {
    if (!current.visible) return false;
    current = current.parent;
  }
  return true;
}

export function HouseViewer({
  rooms,
  orbitLabel,
  walkLabel,
  ceilingLabel,
  walkHint,
  emptyLabel,
  blockLabels,
  doorLabel,
  windowLabel,
  wallExternalLabel,
  wallInternalLabel,
  wallMamadLabel,
  wallConcreteLabel,
  widthLabel,
  heightLabel,
  lengthLabel,
  thicknessLabel,
  areaLabel,
  netAreaLabel,
  blockTypeLabel,
  openingsLabel,
  roomsLabel,
  sillLabel,
  unitLabel,
  areaUnitLabel,
  trade = "all",
  stage,
  rebar = null,
}: {
  rooms: Room[];
  orbitLabel: string;
  walkLabel: string;
  ceilingLabel: string;
  walkHint: string;
  emptyLabel: string;
  blockLabels: Record<BlockKind, string>;
  doorLabel: string;
  windowLabel: string;
  wallExternalLabel: string;
  wallInternalLabel: string;
  wallMamadLabel: string;
  wallConcreteLabel: string;
  widthLabel: string;
  heightLabel: string;
  lengthLabel: string;
  thicknessLabel: string;
  areaLabel: string;
  netAreaLabel: string;
  blockTypeLabel: string;
  openingsLabel: string;
  roomsLabel: string;
  sillLabel: string;
  unitLabel: string;
  areaUnitLabel: string;
  trade?: ViewerTrade;
  stage?: BuildStage;
  rebar?: RebarLayout | null;
}) {
  const viewStage = stage ?? stageFromTrade(trade);
  const hostRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<ViewMode>("orbit");
  const ceilingRef = useRef(false);
  const keysRef = useRef(new Set<string>());
  const [mode, setMode] = useState<ViewMode>("orbit");
  const [showCeiling, setShowCeiling] = useState(false);
  const [here, setHere] = useState<string | null>(null);
  const [picked, setPicked] = useState<ViewerPick | null>(null);
  const [pickedTrade, setPickedTrade] = useState(trade);
  const [blockKind, setBlockKind] = useState<BlockKind>(DEFAULT_BLOCK_KIND);
  const model = useMemo(() => buildHouseModel(rooms, blockKind), [rooms, blockKind]);

  if (pickedTrade !== trade) {
    setPickedTrade(trade);
    setPicked(null);
  }

  useEffect(() => {
    if (viewStage !== "finishes" && viewStage !== "complete" && mode === "walk") {
      setMode("orbit");
    }
  }, [mode, viewStage]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    ceilingRef.current = showCeiling;
  }, [showCeiling]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !model) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#dbeafe");
    scene.fog = new THREE.Fog("#dbeafe", Math.max(28, model.height * 2), Math.max(70, model.height * 6 + 40));

    const camera = new THREE.PerspectiveCamera(62, 1, 0.08, Math.max(120, model.height * 8 + 40));
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.tabIndex = 0;

    scene.add(new THREE.HemisphereLight("#f8fafc", "#d6d3d1", 1.28));
    const sun = new THREE.DirectionalLight("#fff7ed", 0.95);
    sun.position.set(model.width * 0.6, 12, model.depth * 0.2);
    sun.castShadow = true;
    scene.add(sun);
    const roomLights = new THREE.Group();
    const lightRooms = model.rooms.length > 24
      ? model.rooms.filter((room) => !room.external).slice(0, 12)
      : model.rooms;
    for (const room of lightRooms) {
      if (room.external) continue;
      const light = new THREE.PointLight("#fff8ee", 1.05, Math.max(6, Math.max(room.width, room.depth) * 2.4), 1.4);
      light.position.set(room.x + room.width / 2, room.yBase + Math.max(1.9, room.height - 0.28), room.z + room.depth / 2);
      roomLights.add(light);
    }
    scene.add(roomLights);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(40, model.width + 16), Math.max(40, model.depth + 16)),
      new THREE.MeshStandardMaterial({ color: viewStage === "site" ? "#a3845b" : "#86a36b", roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(model.width / 2, -0.02, model.depth / 2);
    ground.receiveShadow = true;
    scene.add(ground);

    const floors = new THREE.Group();
    const labels = new THREE.Group();
    const ceilings = new THREE.Group();
    const floorTexture = makeFloorTexture();
    for (const room of model.rooms) {
      const tile = floorTexture.clone();
      tile.repeat.set(Math.max(1, room.width / 0.6), Math.max(1, room.depth / 0.6));
      tile.needsUpdate = true;
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(room.width, 0.06, room.depth),
        new THREE.MeshStandardMaterial({ map: tile, color: "#eceae6", roughness: 0.7 }),
      );
      floor.position.set(room.x + room.width / 2, room.yBase + 0.03, room.z + room.depth / 2);
      floor.receiveShadow = true;
      floors.add(floor);

      const ceiling = new THREE.Mesh(
        new THREE.BoxGeometry(room.width, 0.05, room.depth),
        new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.95, emissive: "#f8fafc", emissiveIntensity: 0.22 }),
      );
      ceiling.position.set(room.x + room.width / 2, room.yBase + room.height, room.z + room.depth / 2);
      ceilings.add(ceiling);

      const multiFloor = model.rooms.some((item) => item.floorNo !== room.floorNo);
      const showLabel = model.rooms.length <= 40 || !room.name.startsWith("חלל");
      if (showLabel) {
        const sprite = makeLabel(multiFloor ? `${floorLabel(room.floorNo)} · ${room.name}` : room.name);
        sprite.position.set(room.x + room.width / 2, room.yBase + 1.55, room.z + room.depth / 2);
        labels.add(sprite);
      }
    }
    const slabMaterial = new THREE.MeshStandardMaterial({ color: "#d6d3d1", roughness: 0.92 });
    for (const slab of model.slabs) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(slab.width + 0.35, slab.thickness, slab.depth + 0.35), slabMaterial);
      plate.position.set(slab.x + slab.width / 2, slab.y + slab.thickness / 2, slab.z + slab.depth / 2);
      plate.receiveShadow = true;
      plate.castShadow = true;
      floors.add(plate);
    }
    scene.add(floors, labels, ceilings);

    const showSite = viewStage === "site";
    const showStructure = viewStage === "structure" || viewStage === "complete";
    const showBlocks = viewStage === "masonry" || viewStage === "openings" || viewStage === "complete";
    const showPaint = viewStage === "finishes";
    const showPlainWalls = viewStage === "finishes";
    const showOpenings = viewStage === "openings" || viewStage === "finishes" || viewStage === "complete";
    const showGypsum = viewStage === "finishes" || viewStage === "complete";
    if (showSite) {
      labels.visible = false;
      ceilings.visible = false;
    }
    const masonry = new THREE.Group();
    const painted = makePaintedWalls(model);
    const plainWalls = makeWallCores(model);
    const mamadWalls = makeMamadWalls(model);
    const gypsum = makeGypsumCeiling(model);
    const concrete = makeConcreteStructure(model);
    const steel = makeSteelFrame(model);
    const rebarCage = rebar ? makeRebarCage(model, rebar) : new THREE.Group();
    if (showBlocks) {
      masonry.add(makeWallCores(model));
      if (model.blocks.length > 0) masonry.add(makeRealisticWalls(model));
    }
    scene.add(masonry, painted, plainWalls, mamadWalls, gypsum, concrete, steel, rebarCage);
    const openings = makeOpenings(model, trade === "doors" ? "doors" : trade === "aluminum" ? "aluminum" : "all");
    openings.visible = showOpenings;
    scene.add(openings);
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    const orbitHome = {
      x: model.width * 1.45,
      y: Math.max(6, model.height * 0.42 + 5),
      z: model.depth * 1.55,
    };
    const resetOrbit = () => {
      orbit.target.set(model.width / 2, Math.max(1.2, model.height / 2), model.depth / 2);
      camera.position.set(orbitHome.x, orbitHome.y, orbitHome.z);
      orbit.update();
    };
    resetOrbit();
    let lastMode: ViewMode = modeRef.current;

    const player = {
      x: model.spawn.x,
      z: model.spawn.z,
      yaw: model.spawn.yaw,
      pitch: -0.12,
    };
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let downX = 0;
    let downY = 0;

    const resize = () => {
      const width = host.clientWidth || 640;
      const height = host.clientHeight || 420;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (modeRef.current === "walk" && ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
        event.preventDefault();
      }
      keysRef.current.add(key);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keysRef.current.delete(event.key.toLowerCase());
    };
    const onPointerDown = (event: PointerEvent) => {
      lastX = event.clientX;
      lastY = event.clientY;
      downX = event.clientX;
      downY = event.clientY;
      if (modeRef.current !== "walk") return;
      dragging = true;
      try {
        renderer.domElement.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic or already-released pointers cannot be captured.
      }
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging || modeRef.current !== "walk") return;
      player.yaw -= (event.clientX - lastX) * 0.005;
      player.pitch = Math.max(-1.1, Math.min(1.1, player.pitch - (event.clientY - lastY) * 0.004));
      lastX = event.clientX;
      lastY = event.clientY;
    };
    const onPointerUp = (event: PointerEvent) => {
      dragging = false;
      const moved = Math.hypot(event.clientX - downX, event.clientY - downY);
      if (moved > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      for (const hit of hits) {
        if (!isPickableMesh(hit.object)) continue;
        const opening = hit.object.userData.opening as Omit<OpeningPick, "type"> | undefined;
        if (opening) {
          setPicked({ type: "opening", ...opening });
          return;
        }
        const rebarKind = hit.object.userData.rebar as RebarPick["kind"] | undefined;
        if (rebarKind && rebar) {
          const text = formatRebarLayout(rebar);
          setPicked({
            type: "rebar",
            kind: rebarKind,
            detail: rebarKind === "slab" ? text.slab : rebarKind === "column" ? text.column : text.wall,
          });
          return;
        }
        if (!hit.object.userData.wall) break;
        const wall = wallAtPoint(model, hit.point.x, hit.point.y, hit.point.z);
        if (wall) {
          setPicked({
            type: "wall",
            ...describeWall(model, wall, blockKind),
          });
          return;
        }
      }
      setPicked(null);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const walk = modeRef.current === "walk";
      const finishedInterior = walk && (viewStage === "complete" || viewStage === "finishes");
      masonry.visible = showBlocks && !finishedInterior && !showSite;
      painted.visible = (showPaint || finishedInterior) && !showSite;
      plainWalls.visible = showPlainWalls && !finishedInterior && !showSite;
      mamadWalls.visible = !showSite;
      gypsum.visible = showGypsum && !(walk && viewStage === "complete") && !showSite;
      concrete.visible = showStructure && !walk && !showSite;
      steel.visible = !rebar && showStructure && !walk && !showSite;
      rebarCage.visible = Boolean(rebar) && showStructure && !walk && !showSite;
      openings.visible = showOpenings && !showSite;
      ground.visible = true;
      roomLights.visible = walk;
      sun.castShadow = !walk;
      ceilings.visible = !showSite && (walk || (ceilingRef.current && !walk && viewStage !== "complete" && viewStage !== "finishes"));
      labels.visible = !walk && !showSite;
      floors.visible = true;
      const nextFov = walk ? 68 : 62;
      if (camera.fov !== nextFov) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
      if (modeRef.current === "orbit") {
        if (lastMode !== "orbit") resetOrbit();
        orbit.enabled = true;
        orbit.update();
      } else {
        orbit.enabled = false;
        const speed = 2.6 * dt;
        const keys = keysRef.current;
        let dx = 0;
        let dz = 0;
        if (keys.has("w") || keys.has("arrowup")) {
          dx -= Math.sin(player.yaw) * speed;
          dz -= Math.cos(player.yaw) * speed;
        }
        if (keys.has("s") || keys.has("arrowdown")) {
          dx += Math.sin(player.yaw) * speed;
          dz += Math.cos(player.yaw) * speed;
        }
        if (keys.has("a") || keys.has("arrowleft")) {
          dx -= Math.cos(player.yaw) * speed;
          dz += Math.sin(player.yaw) * speed;
        }
        if (keys.has("d") || keys.has("arrowright")) {
          dx += Math.cos(player.yaw) * speed;
          dz -= Math.sin(player.yaw) * speed;
        }
        const nextX = player.x + dx;
        const nextZ = player.z + dz;
        const walkFloor = model.spawn.floorNo;
        const walkY = (model.rooms.find((room) => room.floorNo === walkFloor)?.yBase ?? 0) + 1.62;
        if (canWalkTo(model, nextX, player.z, 0.42, walkFloor)) player.x = nextX;
        if (canWalkTo(model, player.x, nextZ, 0.42, walkFloor)) player.z = nextZ;
        camera.position.set(player.x, walkY, player.z);
        const look = new THREE.Vector3(
          player.x - Math.sin(player.yaw) * Math.cos(player.pitch),
          walkY + Math.sin(player.pitch),
          player.z - Math.cos(player.yaw) * Math.cos(player.pitch),
        );
        camera.lookAt(look);
        const current = roomAt(model, player.x, player.z, walkFloor);
        setHere((prev) => (prev === (current?.name ?? null) ? prev : current?.name ?? null));
      }
      lastMode = modeRef.current;
      renderer.render(scene, camera);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      orbit.dispose();
      renderer.dispose();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const material = object.material;
          if (Array.isArray(material)) material.forEach((item) => item.dispose());
          else material.dispose();
        }
        if (object instanceof THREE.Sprite) {
          object.material.map?.dispose();
          object.material.dispose();
        }
      });
      host.removeChild(renderer.domElement);
    };
  }, [model, trade, viewStage, blockKind, rebar]);

  if (!model) {
    return <p className="text-sm text-muted">{emptyLabel}</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={mode === "orbit" ? "primary" : "outline"}
          onClick={() => {
            setPicked(null);
            setMode("orbit");
          }}
        >
          {orbitLabel}
        </Button>
        {(viewStage === "finishes" || viewStage === "complete") && (
          <Button variant={mode === "walk" ? "primary" : "outline"} onClick={() => setMode("walk")}>
            {walkLabel}
          </Button>
        )}
        {(viewStage === "finishes" || viewStage === "complete") && (
          <Button variant={showCeiling ? "primary" : "outline"} onClick={() => setShowCeiling((value) => !value)}>
            {ceilingLabel}
          </Button>
        )}
        {here && mode === "walk" && <span className="text-sm font-semibold text-primary">{here}</span>}
      </div>
      {(viewStage === "masonry" || viewStage === "complete") && (
        <BlockPicker label={blockTypeLabel} value={blockKind} labels={blockLabels} onChange={setBlockKind} />
      )}
      {mode === "walk" && <p className="text-sm text-muted">{walkHint}</p>}
      <div className="relative">
        <div ref={hostRef} className="h-[min(72vh,640px)] min-h-[420px] overflow-hidden rounded-xl border border-border bg-slate-100" />
        {picked && (
          <div className="absolute top-3 end-3 max-w-[min(100%-1.5rem,16rem)] rounded-xl border border-border bg-white/95 px-4 py-3 text-sm shadow">
            {picked.type === "opening" ? (
              <>
                <p className="font-bold">{picked.kind === "door" ? doorLabel : windowLabel}</p>
                <p>
                  {widthLabel}: {formatCm(picked.widthM, unitLabel)}
                </p>
                <p>
                  {heightLabel}: {formatCm(picked.heightM, unitLabel)}
                </p>
                {picked.kind === "window" && (
                  <p>
                    {sillLabel}: {formatCm(picked.sillM, unitLabel)}
                  </p>
                )}
              </>
            ) : picked.type === "rebar" ? (
              <>
                <p className="font-bold">{picked.kind === "slab" ? "זיון תקרה" : picked.kind === "column" ? "זיון עמוד" : "זיון קיר"}</p>
                <p>{picked.detail}</p>
              </>
            ) : (
              <>
                <p className="font-bold">{picked.mamad ? wallMamadLabel : picked.external ? wallExternalLabel : wallInternalLabel}</p>
                <p>
                  {lengthLabel}: {formatCm(picked.lengthM, unitLabel)}
                </p>
                <p>
                  {heightLabel}: {formatCm(picked.heightM, unitLabel)}
                </p>
                <p>
                  {thicknessLabel}: {formatCm(picked.thicknessM, unitLabel)}
                </p>
                <p>
                  {areaLabel}: {formatArea(picked.grossAreaM2, areaUnitLabel)}
                </p>
                <p>
                  {netAreaLabel}: {formatArea(picked.netAreaM2, areaUnitLabel)}
                </p>
                <p>
                  {picked.mamad ? `${wallConcreteLabel}` : `${blockTypeLabel}: ${blockLabels[picked.blockKind]}`}
                </p>
                <p>
                  {openingsLabel}: {picked.windowCount} {windowLabel} · {picked.doorCount} {doorLabel}
                </p>
                {picked.roomNames.length > 0 && (
                  <p>
                    {roomsLabel}: {picked.roomNames.join(", ")}
                  </p>
                )}
              </>
            )}
          </div>
        )}
        {mode === "walk" && (
          <div dir="ltr" className="absolute bottom-3 start-3 grid grid-cols-3 gap-1">
            <span />
            <WalkKey label="↑" keyName="arrowup" keysRef={keysRef} />
            <span />
            <WalkKey label="←" keyName="arrowleft" keysRef={keysRef} />
            <WalkKey label="↓" keyName="arrowdown" keysRef={keysRef} />
            <WalkKey label="→" keyName="arrowright" keysRef={keysRef} />
          </div>
        )}
      </div>
    </div>
  );
}

function WalkKey({
  label,
  keyName,
  keysRef,
}: {
  label: string;
  keyName: string;
  keysRef: { current: Set<string> };
}) {
  return (
    <button
      type="button"
      className="h-10 w-10 rounded-lg bg-white/90 text-sm font-bold shadow"
      onPointerDown={() => keysRef.current.add(keyName)}
      onPointerUp={() => keysRef.current.delete(keyName)}
      onPointerLeave={() => keysRef.current.delete(keyName)}
    >
      {label}
    </button>
  );
}

function BlockPicker({
  label,
  value,
  labels,
  onChange,
}: {
  label: string;
  value: BlockKind;
  labels: Record<BlockKind, string>;
  onChange: (kind: BlockKind) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">{label}</span>
      {BLOCK_KIND_ORDER.map((kind) => (
        <button
          key={kind}
          type="button"
          onClick={() => onChange(kind)}
          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
            value === kind ? "border-primary bg-blue-50 font-bold text-primary" : "border-border bg-white"
          }`}
        >
          <span className="h-4 w-4 rounded-sm border border-black/10" style={{ background: BLOCK_TYPES[kind].color }} />
          {labels[kind]}
        </button>
      ))}
    </div>
  );
}

function makeWallCores(model: HouseModel): THREE.Group {
  const group = new THREE.Group();
  for (const solid of model.solids) {
    if (solid.mamad) continue;
    const length = solid.end - solid.start;
    const height = solid.top - solid.bottom;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(solid.axis === "x" ? length : solid.thickness, height, solid.axis === "x" ? solid.thickness : length),
      new THREE.MeshStandardMaterial({ color: solid.mamad ? "#9ca3af" : "#8a8178", roughness: 0.86 }),
    );
    mesh.position.set(
      solid.axis === "x" ? (solid.start + solid.end) / 2 : solid.fixed,
      (solid.bottom + solid.top) / 2,
      solid.axis === "x" ? solid.fixed : (solid.start + solid.end) / 2,
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.wall = true;
    group.add(mesh);
  }
  return group;
}

function makeLabel(text: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "rgba(15,23,42,0.72)";
    ctx.fillRect(16, 28, 480, 72);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 42px Heebo, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 64, 460);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.raycast = () => undefined;
  sprite.scale.set(2.4, 0.6, 1);
  return sprite;
}
