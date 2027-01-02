import * as THREE from "three";
import type { HouseModel } from "@/lib/model3d/house-model";
import type { RebarLayout } from "@/lib/plans/rebarParse";

const BOARD_W = 1.2;
const BOARD_L = 2.6;

export function makePaintedWalls(model: HouseModel): THREE.Group {
  const group = new THREE.Group();
  for (const solid of model.solids) {
    if (solid.mamad) continue;
    const length = solid.end - solid.start;
    const height = solid.top - solid.bottom;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(solid.axis === "x" ? length : solid.thickness, height, solid.axis === "x" ? solid.thickness : length),
      new THREE.MeshStandardMaterial({ color: "#f4efe6", roughness: 0.92 }),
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

export function makeGypsumCeiling(model: HouseModel): THREE.Group {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.78 });
  const joint = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.9 });
  const simple = model.rooms.length > 40;
  for (const room of model.rooms) {
    if (room.external || room.mamad) continue;
    if (simple) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(room.width, 0.03, room.depth), material);
      plate.position.set(room.x + room.width / 2, room.yBase + room.height - 0.03, room.z + room.depth / 2);
      group.add(plate);
      continue;
    }
    const cols = Math.max(1, Math.ceil(room.width / BOARD_W));
    const rows = Math.max(1, Math.ceil(room.depth / BOARD_L));
    for (let col = 0; col < cols; col++) {
      for (let row = 0; row < rows; row++) {
        const width = Math.min(BOARD_W - 0.02, room.width - col * BOARD_W);
        const depth = Math.min(BOARD_L - 0.02, room.depth - row * BOARD_L);
        if (width < 0.15 || depth < 0.15) continue;
        const board = new THREE.Mesh(new THREE.BoxGeometry(width, 0.025, depth), material);
        board.position.set(room.x + col * BOARD_W + width / 2, room.yBase + room.height - 0.03, room.z + row * BOARD_L + depth / 2);
        board.castShadow = true;
        group.add(board);
      }
    }
    const plate = new THREE.Mesh(new THREE.BoxGeometry(room.width, 0.01, room.depth), joint);
    plate.position.set(room.x + room.width / 2, room.yBase + room.height - 0.05, room.z + room.depth / 2);
    group.add(plate);
  }
  return group;
}

export function makeConcreteStructure(model: HouseModel): THREE.Group {
  const group = new THREE.Group();
  const concrete = new THREE.MeshStandardMaterial({ color: "#9ca3af", roughness: 0.86 });
  const seen = new Set<string>();
  const simple = model.rooms.length > 40;
  for (const room of model.rooms) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(room.width + 0.2, 0.18, room.depth + 0.2), concrete);
    slab.position.set(room.x + room.width / 2, room.yBase + room.height + 0.04, room.z + room.depth / 2);
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
    if (simple && !room.mamad && room !== largestRoomOnFloor(model.rooms, room.floorNo)) continue;
    for (const [x, z] of [
      [room.x, room.z],
      [room.x + room.width, room.z],
      [room.x, room.z + room.depth],
      [room.x + room.width, room.z + room.depth],
    ] as const) {
      const key = `${room.floorNo}:${x.toFixed(2)}:${z.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const column = new THREE.Mesh(new THREE.BoxGeometry(0.25, room.height, 0.25), concrete);
      column.position.set(x, room.yBase + room.height / 2, z);
      column.castShadow = true;
      group.add(column);
    }
  }
  return group;
}

export function makeMamadWalls(model: HouseModel): THREE.Group {
  const group = new THREE.Group();
  const concrete = new THREE.MeshStandardMaterial({ color: "#9ca3af", roughness: 0.9 });
  for (const solid of model.solids) {
    if (!solid.mamad) continue;
    const length = solid.end - solid.start;
    const height = solid.top - solid.bottom;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(solid.axis === "x" ? length : solid.thickness, height, solid.axis === "x" ? solid.thickness : length),
      concrete,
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

function addBar(
  group: THREE.Group,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  length: number,
  radius: number,
  axis: "x" | "y" | "z",
  kind: "slab" | "wall" | "column",
): void {
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, Math.max(0.08, length), 6), material);
  if (axis === "x") bar.rotation.z = Math.PI / 2;
  if (axis === "z") bar.rotation.x = Math.PI / 2;
  bar.position.set(x, y, z);
  bar.userData.rebar = kind;
  group.add(bar);
}

function largestRoomOnFloor(rooms: HouseModel["rooms"], floorNo: number) {
  return rooms
    .filter((room) => room.floorNo === floorNo && !room.external)
    .sort((a, b) => b.width * b.depth - a.width * a.depth)[0];
}

export function makeRebarCage(model: HouseModel, layout: RebarLayout): THREE.Group {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: "#9a3412", metalness: 0.55, roughness: 0.35 });
  const slabSpace = Math.max(0.18, layout.slabBottom.spacingCm / 100);
  const slabRadius = Math.max(0.008, layout.slabBottom.diameterMm / 2000);
  const floors = [...new Set(model.rooms.map((room) => room.floorNo))];
  const slabRooms = model.rooms.length > 24
    ? floors.map((floorNo) => largestRoomOnFloor(model.rooms, floorNo)).filter((room): room is NonNullable<typeof room> => Boolean(room))
    : model.rooms.filter((room) => !room.external);
  for (const room of slabRooms) {
    if (room.external) continue;
    const yBottom = room.yBase + room.height + 0.03;
    const yTop = yBottom + Math.max(0.08, layout.slabThicknessCm / 100 - 0.06);
    const cols = Math.min(28, Math.max(2, Math.round(room.width / slabSpace)));
    const rows = Math.min(28, Math.max(2, Math.round(room.depth / slabSpace)));
    for (let i = 0; i <= cols; i += 1) {
      const x = room.x + (room.width * i) / cols;
      addBar(group, steel, x, yBottom, room.z + room.depth / 2, room.depth, slabRadius, "z", "slab");
      addBar(group, steel, x, yTop, room.z + room.depth / 2, room.depth, slabRadius, "z", "slab");
    }
    for (let i = 0; i <= rows; i += 1) {
      const z = room.z + (room.depth * i) / rows;
      addBar(group, steel, room.x + room.width / 2, yBottom + 0.012, z, room.width, slabRadius, "x", "slab");
      addBar(group, steel, room.x + room.width / 2, yTop + 0.012, z, room.width, slabRadius, "x", "slab");
    }
  }
  const wallSpace = Math.max(0.16, layout.wall.spacingCm / 100);
  const wallRadius = Math.max(0.007, layout.wall.diameterMm / 2000);
  const wallSample = model.walls.length > 36 ? model.walls.filter((wall) => wall.external || wall.mamad).slice(0, 24) : model.walls;
  for (const wall of wallSample) {
    const length = wall.end - wall.start;
    const count = Math.min(24, Math.max(2, Math.round(length / wallSpace)));
    const mesh = wall.mamad ? layout.mamadWall : layout.wall;
    const radius = wall.mamad ? Math.max(0.008, mesh.diameterMm / 2000) : wallRadius;
    for (let i = 0; i <= count; i += 1) {
      const along = wall.start + (length * i) / count;
      const x = wall.axis === "x" ? along : wall.fixed;
      const z = wall.axis === "x" ? wall.fixed : along;
      addBar(group, steel, x, wall.yBase + wall.height / 2, z, wall.height - 0.08, radius, "y", "wall");
    }
    const rows = Math.min(12, Math.max(2, Math.round(wall.height / wallSpace)));
    for (let i = 1; i < rows; i += 1) {
      const y = wall.yBase + (wall.height * i) / rows;
      const mid = (wall.start + wall.end) / 2;
      addBar(
        group,
        steel,
        wall.axis === "x" ? mid : wall.fixed,
        y,
        wall.axis === "x" ? wall.fixed : mid,
        length,
        radius,
        wall.axis === "x" ? "x" : "z",
        "wall",
      );
    }
  }
  const seen = new Set<string>();
  const columnRadius = Math.max(0.01, layout.column.diameterMm / 2000);
  const columnRooms = model.rooms.length > 24
    ? floors.map((floorNo) => largestRoomOnFloor(model.rooms, floorNo)).filter((room): room is NonNullable<typeof room> => Boolean(room))
    : model.rooms;
  for (const room of columnRooms) {
    for (const [x, z] of [
      [room.x, room.z],
      [room.x + room.width, room.z],
      [room.x, room.z + room.depth],
      [room.x + room.width, room.z + room.depth],
    ] as const) {
      const key = `${room.floorNo}:${x.toFixed(2)}:${z.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const half = layout.column.sizeCm / 200;
      const inset = Math.max(0.04, half - 0.04);
      const corners = [
        [x - inset, z - inset],
        [x + inset, z - inset],
        [x - inset, z + inset],
        [x + inset, z + inset],
      ] as const;
      const bars = corners.slice(0, Math.min(4, layout.column.count));
      for (const [bx, bz] of bars) {
        addBar(group, steel, bx, room.yBase + room.height / 2, bz, room.height - 0.06, columnRadius, "y", "column");
      }
      const stirrupSpace = Math.max(0.15, layout.column.stirrupSpacingCm / 100);
      const stirrups = Math.min(14, Math.max(3, Math.round(room.height / stirrupSpace)));
      for (let i = 1; i < stirrups; i += 1) {
        const y = room.yBase + (room.height * i) / stirrups;
        addBar(group, steel, x, y, z - inset, inset * 2, 0.006, "x", "column");
        addBar(group, steel, x, y, z + inset, inset * 2, 0.006, "x", "column");
        addBar(group, steel, x - inset, y, z, inset * 2, 0.006, "z", "column");
        addBar(group, steel, x + inset, y, z, inset * 2, 0.006, "z", "column");
      }
    }
  }
  return group;
}

export function makeSteelFrame(model: HouseModel): THREE.Group {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: "#b45309", metalness: 0.45, roughness: 0.4 });
  const rooms = model.rooms.length > 40
    ? [...new Set(model.rooms.map((room) => room.floorNo))]
        .map((floorNo) => largestRoomOnFloor(model.rooms, floorNo))
        .filter((room): room is NonNullable<typeof room> => Boolean(room))
    : model.rooms;
  for (const room of rooms) {
    for (const [x, z] of [
      [room.x, room.z],
      [room.x + room.width, room.z],
      [room.x, room.z + room.depth],
      [room.x + room.width, room.z + room.depth],
    ] as const) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, room.height, 8), steel);
      bar.position.set(x, room.yBase + room.height / 2, z);
      group.add(bar);
    }
    const beamX = new THREE.Mesh(new THREE.BoxGeometry(room.width, 0.06, 0.06), steel);
    beamX.position.set(room.x + room.width / 2, room.yBase + room.height - 0.08, room.z);
    group.add(beamX);
    const beamZ = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, room.depth), steel);
    beamZ.position.set(room.x, room.yBase + room.height - 0.08, room.z + room.depth / 2);
    group.add(beamZ);
  }
  return group;
}
