"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { type Opening, type Wall, pixelsToMeters } from "@/lib/geometry";

type ThreePreviewProps = {
  doors: Opening[];
  pixelsPerMeter: number;
  selectedWallId: string | null;
  selectedOpeningId: string | null;
  walls: Wall[];
  windows: Opening[];
  showRoof: boolean;
  onShowRoofChange: (show: boolean) => void;
  roofType: "flat" | "gable" | "hip";
  onRoofTypeChange: (type: "flat" | "gable" | "hip") => void;
  stories: number;
  onStoriesChange: (stories: number) => void;
};

function WallMesh({
  openings,
  pixelsPerMeter,
  selected,
  wall,
}: {
  openings: Opening[];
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
  const wallColor = selected ? "#0f766e" : "#d8b47a";
  const sortedOpenings = openings
    .filter((opening) => opening.wallId === wall.id)
    .map((opening) => {
      const halfWidth = Math.min(opening.width / 2, length / 2);
      const center = opening.offset * length;

      return {
        ...opening,
        from: Math.max(0, center - halfWidth),
        to: Math.min(length, center + halfWidth),
      };
    })
    .sort((a, b) => a.from - b.from);
  const segments: Array<{ from: number; to: number; y: number; height: number }> = [];
  let cursor = 0;

  for (const opening of sortedOpenings) {
    if (opening.from > cursor) {
      segments.push({ from: cursor, to: opening.from, y: wall.height / 2, height: wall.height });
    }

    if (opening.type === "window") {
      const sillHeight = 1.05;
      const windowHeight = 0.95;
      const topHeight = Math.max(0.1, wall.height - sillHeight - windowHeight);
      segments.push({ from: opening.from, to: opening.to, y: sillHeight / 2, height: sillHeight });
      segments.push({
        from: opening.from,
        to: opening.to,
        y: sillHeight + windowHeight + topHeight / 2,
        height: topHeight,
      });
    } else if (opening.type === "door") {
      const doorHeight = 2.05;
      const topHeight = Math.max(0.1, wall.height - doorHeight);
      segments.push({
        from: opening.from,
        to: opening.to,
        y: doorHeight + topHeight / 2,
        height: topHeight,
      });
    }

    cursor = Math.max(cursor, opening.to);
  }

  if (cursor < length) {
    segments.push({ from: cursor, to: length, y: wall.height / 2, height: wall.height });
  }

  if (segments.length === 0 && sortedOpenings.length === 0) {
    segments.push({ from: 0, to: length, y: wall.height / 2, height: wall.height });
  }

  return (
    <>
      {segments.map((segment) => {
        const segmentLength = segment.to - segment.from;
        if (segmentLength <= 0.02) return null;

        const centerDistance = (segment.from + segment.to) / 2;
        const t = length === 0 ? 0 : centerDistance / length;
        const centerX = startX + dx * t;
        const centerZ = startZ + dz * t;

        return (
          <mesh
            key={`${wall.id}-${segment.from}-${segment.to}-${segment.y}`}
            position={[centerX, segment.y, centerZ]}
            rotation={[0, -angle, 0]}
          >
            <boxGeometry args={[segmentLength, segment.height, wall.thickness]} />
            <meshStandardMaterial color={wallColor} roughness={0.72} />
          </mesh>
        );
      })}
    </>
  );
}

function OpeningMarker({
  opening,
  pixelsPerMeter,
  wall,
  selected,
}: {
  opening: Opening;
  pixelsPerMeter: number;
  wall: Wall;
  selected: boolean;
}) {
  const x = pixelsToMeters(opening.position.x, pixelsPerMeter);
  const z = pixelsToMeters(opening.position.y, pixelsPerMeter);
  const wallStartX = pixelsToMeters(wall.start.x, pixelsPerMeter);
  const wallStartZ = pixelsToMeters(wall.start.y, pixelsPerMeter);
  const wallEndX = pixelsToMeters(wall.end.x, pixelsPerMeter);
  const wallEndZ = pixelsToMeters(wall.end.y, pixelsPerMeter);
  const angle = Math.atan2(wallEndZ - wallStartZ, wallEndX - wallStartX);
  const normalX = -Math.sin(angle);
  const normalZ = Math.cos(angle);
  const isDoor = opening.type === "door";
  const width = opening.width;
  const height = isDoor ? 2.05 : 0.95;
  const y = isDoor ? height / 2 : 1.525;
  const offset = wall.thickness / 2 + 0.045;

  const glassColor = selected ? "#0f766e" : (isDoor ? "#6f4a32" : "#75c0df");
  const frameColor = selected ? "#115e59" : (isDoor ? "#3d281b" : "#f2fbff");

  return (
    <group position={[x + normalX * offset, y, z + normalZ * offset]} rotation={[0, -angle, 0]}>
      <mesh>
        <boxGeometry args={[width, height, 0.08]} />
        <meshStandardMaterial color={glassColor} transparent opacity={0.95} />
      </mesh>
      {isDoor ? (
        <mesh position={[width / 2 - 0.08, 0, 0.07]}>
          <boxGeometry args={[0.05, height * 0.92, 0.08]} />
          <meshStandardMaterial color={frameColor} />
        </mesh>
      ) : (
        <mesh position={[0, 0, 0.08]}>
          <boxGeometry args={[width * 0.92, 0.08, 0.05]} />
          <meshStandardMaterial color={frameColor} />
        </mesh>
      )}
    </group>
  );
}

export function ThreePreview({
  doors,
  pixelsPerMeter,
  selectedWallId,
  selectedOpeningId,
  walls,
  windows,
  showRoof,
  onShowRoofChange,
  roofType,
  onRoofTypeChange,
  stories,
  onStoriesChange,
}: ThreePreviewProps) {
  // Calculate dynamic bounding box of the walls
  let floorWidth = 10.2;
  let floorDepth = 7.4;
  let centerX = 6.25;
  let centerZ = 5.0;
  let wallHeight = 3.0;

  if (walls.length > 0) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    walls.forEach((wall) => {
      const startX = pixelsToMeters(wall.start.x, pixelsPerMeter);
      const startZ = pixelsToMeters(wall.start.y, pixelsPerMeter);
      const endX = pixelsToMeters(wall.end.x, pixelsPerMeter);
      const endZ = pixelsToMeters(wall.end.y, pixelsPerMeter);

      minX = Math.min(minX, startX, endX);
      maxX = Math.max(maxX, startX, endX);
      minZ = Math.min(minZ, startZ, endZ);
      maxZ = Math.max(maxZ, startZ, endZ);

      if (wall.height > 0) {
        wallHeight = Math.max(wallHeight, wall.height);
      }
    });

    const padding = 0.8; // padding around the layout
    floorWidth = maxX - minX + padding * 2;
    floorDepth = maxZ - minZ + padding * 2;
    centerX = (minX + maxX) / 2;
    centerZ = (minZ + maxZ) / 2;
  }

  const baseWallHeight = wallHeight;
  const totalHeight = baseWallHeight * stories;
  const isLongerX = floorWidth >= floorDepth;
  const roofPitchHeight = Math.max(1.0, Math.min(2.5, (isLongerX ? floorWidth : floorDepth) * 0.25));

  const gableShape = useMemo(() => {
    const shape = new THREE.Shape();
    const base = isLongerX ? floorDepth + 0.1 : floorWidth + 0.1;
    shape.moveTo(-base / 2, 0);
    shape.lineTo(0, roofPitchHeight);
    shape.lineTo(base / 2, 0);
    shape.closePath();
    return shape;
  }, [isLongerX, floorWidth, floorDepth, roofPitchHeight]);

  const extrudeSettings = useMemo(() => {
    return {
      depth: isLongerX ? floorWidth + 0.1 : floorDepth + 0.1,
      bevelEnabled: false,
    };
  }, [isLongerX, floorWidth, floorDepth]);

  return (
    <div className="preview-panel">
      <div className="panel-header">
        <div>
          <h2>3D preview</h2>
          <p>Live model</p>
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <div className="roof-type-selector" aria-label="Number of stories">
            <button
              type="button"
              className={stories === 1 ? "roof-type-button is-active" : "roof-type-button"}
              onClick={() => onStoriesChange(1)}
            >
              1 Floor
            </button>
            <button
              type="button"
              className={stories === 2 ? "roof-type-button is-active" : "roof-type-button"}
              onClick={() => onStoriesChange(2)}
            >
              2 Floors
            </button>
            <button
              type="button"
              className={stories === 3 ? "roof-type-button is-active" : "roof-type-button"}
              onClick={() => onStoriesChange(3)}
            >
              3 Floors
            </button>
          </div>
          {showRoof && (
            <div className="roof-type-selector">
              <button
                type="button"
                className={roofType === "flat" ? "roof-type-button is-active" : "roof-type-button"}
                onClick={() => onRoofTypeChange("flat")}
              >
                Flat
              </button>
              <button
                type="button"
                className={roofType === "gable" ? "roof-type-button is-active" : "roof-type-button"}
                onClick={() => onRoofTypeChange("gable")}
              >
                Gable
              </button>
              <button
                type="button"
                className={roofType === "hip" ? "roof-type-button is-active" : "roof-type-button"}
                onClick={() => onRoofTypeChange("hip")}
              >
                Hip
              </button>
            </div>
          )}
          <button
            type="button"
            className={showRoof ? "roof-toggle-button is-active" : "roof-toggle-button"}
            onClick={() => onShowRoofChange(!showRoof)}
          >
            {showRoof ? "Hide Roof" : "Show Roof"}
          </button>
        </div>
      </div>
      <div className="preview-canvas">
        <Canvas camera={{ position: [5, 6, 9], fov: 45 }}>
          <color attach="background" args={["#eef3f7"]} />
          <ambientLight intensity={0.7} />
          <directionalLight position={[6, 8, 4]} intensity={1.4} />
          <gridHelper args={[16, 16, "#9aa7b4", "#d6dce3"]} />
          <mesh position={[centerX, -0.04, centerZ]}>
            <boxGeometry args={[floorWidth, 0.08, floorDepth]} />
            <meshStandardMaterial color="#f3eee5" roughness={0.8} />
          </mesh>
          {showRoof && roofType === "flat" && (
            <mesh position={[centerX, totalHeight + 0.06, centerZ]}>
              <boxGeometry args={[floorWidth + 0.1, 0.12, floorDepth + 0.1]} />
              <meshStandardMaterial color="#d1d5db" roughness={0.7} />
            </mesh>
          )}
          {showRoof && roofType === "gable" && (
            <mesh
              position={
                isLongerX
                  ? [centerX - (floorWidth + 0.1) / 2, totalHeight, centerZ]
                  : [centerX, totalHeight, centerZ - (floorDepth + 0.1) / 2]
              }
              rotation={isLongerX ? [0, Math.PI / 2, 0] : [0, 0, 0]}
            >
              <extrudeGeometry args={[gableShape, extrudeSettings]} />
              <meshStandardMaterial color="#b91c1c" roughness={0.5} />
            </mesh>
          )}
          {showRoof && roofType === "hip" && (
            <mesh
              position={[centerX, totalHeight + roofPitchHeight / 2, centerZ]}
              rotation={[0, Math.PI / 4, 0]}
              scale={[floorWidth + 0.1, roofPitchHeight, floorDepth + 0.1]}
            >
              <coneGeometry args={[Math.SQRT1_2, 1, 4]} />
              <meshStandardMaterial color="#1e3a8a" roughness={0.6} />
            </mesh>
          )}
          {Array.from({ length: stories }).map((_, floorIndex) => (
            <group key={floorIndex} position={[0, floorIndex * baseWallHeight, 0]}>
              {floorIndex > 0 && (
                <mesh position={[centerX, -0.04, centerZ]}>
                  <boxGeometry args={[floorWidth, 0.08, floorDepth]} />
                  <meshStandardMaterial color="#e2e8f0" roughness={0.8} />
                </mesh>
              )}
              {walls.map((wall) => (
                <WallMesh
                  key={wall.id}
                  openings={[...doors, ...windows]}
                  pixelsPerMeter={pixelsPerMeter}
                  selected={wall.id === selectedWallId}
                  wall={wall}
                />
              ))}
              {[...doors, ...windows].map((opening) => {
                const wall = walls.find((candidate) => candidate.id === opening.wallId);
                if (!wall) return null;

                return (
                  <OpeningMarker
                    key={opening.id}
                    opening={opening}
                    pixelsPerMeter={pixelsPerMeter}
                    wall={wall}
                    selected={opening.id === selectedOpeningId}
                  />
                );
              })}
            </group>
          ))}
          <OrbitControls makeDefault />
        </Canvas>
      </div>
    </div>
  );
}
