"use client";

import { createWallFromPoints, type Point, type Wall } from "@/lib/geometry";

type PlanCanvasProps = {
  imageUrl: string | null;
  selectedWallId: string | null;
  walls: Wall[];
  onSelectWall: (id: string | null) => void;
  onWallsChange: (walls: Wall[]) => void;
};

const canvasWidth = 640;
const canvasHeight = 480;

export function PlanCanvas({
  imageUrl,
  selectedWallId,
  walls,
  onSelectWall,
  onWallsChange,
}: PlanCanvasProps) {
  function addWall(start: Point, end: Point) {
    onWallsChange([...walls, createWallFromPoints(start, end)]);
  }

  function removeSelectedWall() {
    if (!selectedWallId) return;
    onWallsChange(walls.filter((wall) => wall.id !== selectedWallId));
    onSelectWall(null);
  }

  function clearWalls() {
    onWallsChange([]);
    onSelectWall(null);
  }

  return (
    <div className="plan-panel">
      <div className="panel-header">
        <div>
          <h2>Plan verifier</h2>
          <p>{walls.length} walls ready</p>
        </div>
        <div className="button-row">
          <button
            type="button"
            className="secondary-button"
            onClick={() => addWall({ x: 120, y: 160 }, { x: 360, y: 160 })}
          >
            Add wall
          </button>
          <button
            type="button"
            className="secondary-button"
            disabled={!selectedWallId}
            onClick={removeSelectedWall}
          >
            Delete
          </button>
          <button type="button" className="secondary-button" onClick={clearWalls}>
            Clear
          </button>
        </div>
      </div>

      <svg
        className="plan-canvas"
        viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
        role="img"
        aria-label="Editable floor plan wall layout"
      >
        <defs>
          <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e4e9f0" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={canvasWidth} height={canvasHeight} fill="#f8fafc" />
        <rect width={canvasWidth} height={canvasHeight} fill="url(#grid)" />
        {imageUrl ? (
          <image
            href={imageUrl}
            x="24"
            y="24"
            width={canvasWidth - 48}
            height={canvasHeight - 48}
            preserveAspectRatio="xMidYMid meet"
            opacity="0.42"
          />
        ) : null}
        {walls.map((wall) => {
          const isSelected = wall.id === selectedWallId;

          return (
            <g key={wall.id}>
              <line
                x1={wall.start.x}
                y1={wall.start.y}
                x2={wall.end.x}
                y2={wall.end.y}
                stroke={isSelected ? "#0f766e" : "#18212f"}
                strokeWidth={isSelected ? 12 : 8}
                strokeLinecap="round"
                onClick={() => onSelectWall(wall.id)}
              />
              <circle cx={wall.start.x} cy={wall.start.y} r="5" fill="#ffffff" stroke="#18212f" />
              <circle cx={wall.end.x} cy={wall.end.y} r="5" fill="#ffffff" stroke="#18212f" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
