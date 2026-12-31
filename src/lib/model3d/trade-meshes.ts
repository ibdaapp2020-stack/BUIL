import * as THREE from "three";
import type { HouseModel } from "@/lib/model3d/house-model";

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
  for (const room of model.rooms) {
    if (room.external || room.mamad) continue;
    const cols = Math.max(1, Math.ceil(room.width / BOARD_W));
    const rows = Math.max(1, Math.ceil(room.depth / BOARD_L));
    for (let col = 0; col < cols; col++) {
      for (let row = 0; row < rows; row++) {
        const width = Math.min(BOARD_W - 0.02, room.width - col * BOARD_W);
        const depth = Math.min(BOARD_L - 0.02, room.depth - row * BOARD_L);
        if (width < 0.15 || depth < 0.15) continue;
        const board = new THREE.Mesh(new THREE.BoxGeometry(width, 0.025, depth), material);
        board.position.set(room.x + col * BOARD_W + width / 2, room.height - 0.03, room.z + row * BOARD_L + depth / 2);
        board.castShadow = true;
        group.add(board);
      }
    }
    const plate = new THREE.Mesh(new THREE.BoxGeometry(room.width, 0.01, room.depth), joint);
    plate.position.set(room.x + room.width / 2, room.height - 0.05, room.z + room.depth / 2);
    group.add(plate);
  }
  return group;
}

export function makeConcreteStructure(model: HouseModel): THREE.Group {
  const group = new THREE.Group();
  const concrete = new THREE.MeshStandardMaterial({ color: "#9ca3af", roughness: 0.86 });
  for (const room of model.rooms) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(room.width + 0.2, 0.18, room.depth + 0.2), concrete);
    slab.position.set(room.x + room.width / 2, room.height + 0.04, room.z + room.depth / 2);
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
    for (const [x, z] of [
      [room.x, room.z],
      [room.x + room.width, room.z],
      [room.x, room.z + room.depth],
      [room.x + room.width, room.z + room.depth],
    ] as const) {
      const column = new THREE.Mesh(new THREE.BoxGeometry(0.25, room.height, 0.25), concrete);
      column.position.set(x, room.height / 2, z);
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

export function makeSteelFrame(model: HouseModel): THREE.Group {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: "#b45309", metalness: 0.45, roughness: 0.4 });
  for (const room of model.rooms) {
    for (const [x, z] of [
      [room.x, room.z],
      [room.x + room.width, room.z],
      [room.x, room.z + room.depth],
      [room.x + room.width, room.z + room.depth],
    ] as const) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, room.height, 8), steel);
      bar.position.set(x, room.height / 2, z);
      group.add(bar);
    }
    const beamX = new THREE.Mesh(new THREE.BoxGeometry(room.width, 0.06, 0.06), steel);
    beamX.position.set(room.x + room.width / 2, room.height - 0.08, room.z);
    group.add(beamX);
    const beamZ = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, room.depth), steel);
    beamZ.position.set(room.x, room.height - 0.08, room.z + room.depth / 2);
    group.add(beamZ);
  }
  return group;
}
