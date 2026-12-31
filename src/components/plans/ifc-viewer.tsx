"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export function IfcModelView({ bytes, failedLabel }: { bytes: Uint8Array; failedLabel: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let frame = 0;

    async function load() {
      try {
        const webIfc = await import("web-ifc");
        const api = new webIfc.IfcAPI();
        api.SetWasmPath("/web-ifc/", true);
        await api.Init();
        if (disposed) return;
        const modelID = api.OpenModel(bytes);
        if (modelID < 0) throw new Error("IFC_OPEN");

        const scene = new THREE.Scene();
        scene.background = new THREE.Color("#f8fafc");
        const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
        renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        host!.replaceChildren(renderer.domElement);
        scene.add(new THREE.AmbientLight(0xffffff, 0.85));
        const sun = new THREE.DirectionalLight(0xffffff, 0.7);
        sun.position.set(8, 14, 6);
        scene.add(sun);

        const group = new THREE.Group();
        api.StreamAllMeshes(modelID, (mesh) => {
          for (let i = 0; i < mesh.geometries.size(); i += 1) {
            const placed = mesh.geometries.get(i);
            const geometry = api.GetGeometry(modelID, placed.geometryExpressID);
            const verts = api.GetVertexArray(geometry.GetVertexData(), geometry.GetVertexDataSize());
            const indices = api.GetIndexArray(geometry.GetIndexData(), geometry.GetIndexDataSize());
            const buffer = new THREE.BufferGeometry();
            const positions = new Float32Array(verts.length / 2);
            for (let v = 0, p = 0; v < verts.length; v += 6, p += 3) {
              positions[p] = verts[v]!;
              positions[p + 1] = verts[v + 1]!;
              positions[p + 2] = verts[v + 2]!;
            }
            buffer.setAttribute("position", new THREE.BufferAttribute(positions, 3));
            buffer.setIndex(Array.from(indices));
            buffer.computeVertexNormals();
            const color = new THREE.Color(placed.color.x, placed.color.y, placed.color.z);
            const material = new THREE.MeshLambertMaterial({
              color,
              transparent: placed.color.w < 1,
              opacity: placed.color.w,
              side: THREE.DoubleSide,
            });
            const object = new THREE.Mesh(buffer, material);
            object.applyMatrix4(new THREE.Matrix4().fromArray(placed.flatTransformation));
            group.add(object);
            geometry.delete();
          }
        });
        api.CloseModel(modelID);
        scene.add(group);

        const box = new THREE.Box3().setFromObject(group);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        group.position.sub(center);
        const radius = Math.max(size.x, size.y, size.z, 4);
        camera.position.set(radius, radius * 0.8, radius);
        camera.lookAt(0, 0, 0);

        const resize = () => {
          if (!renderer || !host) return;
          const width = host.clientWidth || 640;
          const height = host.clientHeight || 480;
          renderer.setSize(width, height, false);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
        };
        resize();
        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        const tick = () => {
          if (disposed || !renderer) return;
          controls?.update();
          renderer.render(scene, camera);
          frame = window.requestAnimationFrame(tick);
        };
        tick();
        window.addEventListener("resize", resize);
        return () => window.removeEventListener("resize", resize);
      } catch (err) {
        if (!disposed) setError(err instanceof Error ? err.message : failedLabel);
      }
    }

    const cleanupPromise = load();
    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      controls?.dispose();
      renderer?.dispose();
      void cleanupPromise;
    };
  }, [bytes, failedLabel]);

  return (
    <div>
      {error && <p className="mb-2 text-sm text-destructive">{failedLabel}</p>}
      <div ref={hostRef} className="h-[480px] w-full overflow-hidden rounded-lg border border-border bg-slate-50" />
    </div>
  );
}
