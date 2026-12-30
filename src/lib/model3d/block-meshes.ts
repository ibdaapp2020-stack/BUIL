import * as THREE from "three";
import { BLOCK_TYPES, type BlockKind } from "@/lib/model3d/block-types";
import type { BlockInstance, HouseModel } from "@/lib/model3d/house-model";

export function makeRealisticWalls(model: HouseModel): THREE.Group {
  const group = new THREE.Group();
  const byKind = new Map<BlockKind, BlockInstance[]>();
  for (const block of model.blocks) {
    const list = byKind.get(block.kind) ?? [];
    list.push(block);
    byKind.set(block.kind, list);
  }
  for (const [kind, blocks] of byKind) {
    const spec = BLOCK_TYPES[kind];
    const texture = makeBlockTexture(kind);
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: spec.roughness,
      metalness: 0.02,
    });
    const full = blocks.filter((block) => !block.cut);
    const cut = blocks.filter((block) => block.cut);
    if (full.length > 0) {
      const mesh = instanceBlocks(full, spec.hollow ? hollowGeometry(spec.holes) : new THREE.BoxGeometry(1, 1, 1), material);
      mesh.userData.wall = true;
      group.add(mesh);
    }
    if (cut.length > 0) {
      const mesh = instanceBlocks(cut, new THREE.BoxGeometry(1, 1, 1), material.clone());
      mesh.userData.wall = true;
      group.add(mesh);
    }
  }
  return group;
}

export function makeOpenings(model: HouseModel, focus: "all" | "doors" | "aluminum" = "all"): THREE.Group {
  const group = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#dbeafe",
    transparent: true,
    opacity: focus === "doors" ? 0.12 : 0.28,
    roughness: 0.05,
    metalness: 0.1,
    transmission: 0.65,
    thickness: 0.02,
  });
  const frame = new THREE.MeshStandardMaterial({
    color: focus === "aluminum" ? "#94a3b8" : "#f8fafc",
    metalness: focus === "aluminum" ? 0.7 : 0.05,
    roughness: focus === "aluminum" ? 0.28 : 0.45,
  });
  const door = new THREE.MeshStandardMaterial({
    color: focus === "aluminum" ? "#a8a29e" : "#7c5a3a",
    roughness: 0.7,
    transparent: focus === "aluminum",
    opacity: focus === "aluminum" ? 0.35 : 1,
  });
  for (const wall of model.walls) {
    for (const opening of wall.openings) {
      const width = opening.end - opening.start;
      const height = opening.top - opening.bottom;
      const isWindow = opening.bottom > 0.2;
      const info = {
        kind: isWindow ? "window" : "door",
        widthM: width,
        heightM: height,
        sillM: opening.bottom,
      };
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(wall.axis === "x" ? width : 0.04, height, wall.axis === "x" ? 0.04 : width),
        isWindow ? glass : door,
      );
      mesh.position.set(
        wall.axis === "x" ? (opening.start + opening.end) / 2 : wall.fixed,
        (opening.bottom + opening.top) / 2,
        wall.axis === "x" ? wall.fixed : (opening.start + opening.end) / 2,
      );
      mesh.userData.opening = info;
      group.add(mesh);
      const jamb = 0.05;
      const bars = [
        { along: opening.start, y: (opening.bottom + opening.top) / 2, w: jamb, h: height + jamb },
        { along: opening.end, y: (opening.bottom + opening.top) / 2, w: jamb, h: height + jamb },
        { along: (opening.start + opening.end) / 2, y: opening.top, w: width + jamb, h: jamb },
        { along: (opening.start + opening.end) / 2, y: opening.bottom, w: width + jamb, h: jamb },
      ];
      for (const bar of bars) {
        const frameMesh = new THREE.Mesh(
          new THREE.BoxGeometry(wall.axis === "x" ? bar.w : 0.06, bar.h, wall.axis === "x" ? 0.06 : bar.w),
          frame,
        );
        frameMesh.position.set(
          wall.axis === "x" ? bar.along : wall.fixed,
          bar.y,
          wall.axis === "x" ? wall.fixed : bar.along,
        );
        frameMesh.userData.opening = info;
        group.add(frameMesh);
      }
    }
  }
  return group;
}

export function makeFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#d6d3d1";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#c4c0bb";
    ctx.lineWidth = 3;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function instanceBlocks(blocks: BlockInstance[], geometry: THREE.BufferGeometry, material: THREE.Material): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, blocks.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  blocks.forEach((block, index) => {
    dummy.position.set(block.x, block.y, block.z);
    dummy.rotation.set(0, block.rotY, 0);
    dummy.scale.set(block.length, block.height, block.thickness);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function hollowGeometry(holes: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.5);
  shape.lineTo(0.5, -0.5);
  shape.lineTo(0.5, 0.5);
  shape.lineTo(-0.5, 0.5);
  shape.closePath();
  const holeW = 0.16;
  const holeD = 0.58;
  const gap = (1 - holes * holeW) / (holes + 1);
  for (let i = 0; i < holes; i += 1) {
    const x = -0.5 + gap + i * (holeW + gap);
    const hole = new THREE.Path();
    hole.moveTo(x, -holeD / 2);
    hole.lineTo(x + holeW, -holeD / 2);
    hole.lineTo(x + holeW, holeD / 2);
    hole.lineTo(x, holeD / 2);
    hole.closePath();
    shape.holes.push(hole);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, steps: 1 });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -0.5, 0);
  geometry.computeVertexNormals();
  return geometry;
}

function makeBlockTexture(kind: BlockKind): THREE.CanvasTexture {
  const spec = BLOCK_TYPES[kind];
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = spec.color;
    ctx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 900; i += 1) {
      const shade = kind === "gypsum" ? 230 + Math.random() * 20 : kind === "aac" ? 190 + Math.random() * 40 : 70 + Math.random() * 50;
      ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${kind === "pumice" ? 0.28 : 0.16})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 128, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    if (kind === "gypsum") {
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(0, 0, 10, 128);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
