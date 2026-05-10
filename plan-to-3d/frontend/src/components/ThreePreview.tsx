"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { type Wall, pixelsToMeters } from "@/lib/geometry";

type ThreePreviewProps = {
  pixelsPerMeter: number;
  selectedWallId: string | null;
  walls: Wall[];
};

function WallMesh({
  pixelsPerMeter,
  selected,
  wall,
}: {
  pixelsPerMeter: number;
  selected: boolean;
  wall: Wall;
}) {
  const startX = pixelsToMeters(wall.start.x, pixelsPerMeter);
  const startZ = pixelsToMeters(wall.start.y, pixelsPerMeter);
  const endX = pixelsToMeters(wall.end.x, pixelsPerMeter);
  const endZ = pixelsToMeters(wall.end.y, pixelsPerMeter);
  const dx = endX - startX;
  const dz = endZ - startZ;
  const length = Math.hypot(dx, dz);
  const angle = Math.atan2(dz, dx);
  const centerX = (startX + endX) / 2;
  const centerZ = (startZ + endZ) / 2;

  return (
    <mesh position={[centerX, wall.height / 2, centerZ]} rotation={[0, -angle, 0]}>
      <boxGeometry args={[length, wall.height, wall.thickness]} />
      <meshStandardMaterial color={selected ? "#0f766e" : "#d8b47a"} roughness={0.72} />
    </mesh>
  );
}

export function ThreePreview({ pixelsPerMeter, selectedWallId, walls }: ThreePreviewProps) {
  return (
    <div className="preview-panel">
      <div className="panel-header">
        <div>
          <h2>3D preview</h2>
          <p>Live model</p>
        </div>
      </div>
      <div className="preview-canvas">
        <Canvas camera={{ position: [5, 6, 9], fov: 45 }}>
          <color attach="background" args={["#eef3f7"]} />
          <ambientLight intensity={0.7} />
          <directionalLight position={[6, 8, 4]} intensity={1.4} />
          <gridHelper args={[16, 16, "#9aa7b4", "#d6dce3"]} />
          <mesh position={[6.25, -0.04, 5]}>
            <boxGeometry args={[10.2, 0.08, 7.4]} />
            <meshStandardMaterial color="#f3eee5" roughness={0.8} />
          </mesh>
          {walls.map((wall) => (
            <WallMesh
              key={wall.id}
              pixelsPerMeter={pixelsPerMeter}
              selected={wall.id === selectedWallId}
              wall={wall}
            />
          ))}
          <OrbitControls makeDefault />
        </Canvas>
      </div>
    </div>
  );
}
