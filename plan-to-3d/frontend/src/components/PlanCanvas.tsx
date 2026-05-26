"use client";

import { useState, useEffect, type PointerEvent } from "react";
import {
  createOpening,
  createWallFromPoints,
  type Opening,
  type OpeningType,
  type PlanGeometry,
  type Point,
  type Wall,
} from "@/lib/geometry";

type PlanCanvasProps = {
  activeTool: "wall" | OpeningType;
  doors: Opening[];
  imageUrl: string | null;
  scalePixelsPerMeter: number;
  selectedWallId: string | null;
  selectedOpeningId: string | null;
  walls: Wall[];
  windows: Opening[];
  onActiveToolChange: (tool: "wall" | OpeningType) => void;
  onBeginGeometryChange: () => void;
  onGeometryChange: (geometry: PlanGeometry, options?: { recordHistory?: boolean }) => void;
  onSelectWall: (id: string | null) => void;
  onSelectOpening: (id: string | null) => void;
  onUndo: () => void;
  onWallsChange: (walls: Wall[]) => void;
  undoDisabled: boolean;
};

const canvasWidth = 640;
const canvasHeight = 480;
const minWallLength = 24;
type ActiveEdit = {
  wallId: string;
  handle: "start" | "end";
};
type ActiveMove = {
  wallId: string;
  pointerStart: Point;
  wallStart: Point;
  wallEnd: Point;
  doorStarts: Opening[];
  windowStarts: Opening[];
};
type OpeningPointer = {
  wallId: string;
  start: Point;
};

export function PlanCanvas({
  activeTool,
  doors,
  imageUrl,
  scalePixelsPerMeter,
  selectedWallId,
  selectedOpeningId,
  walls,
  windows,
  onActiveToolChange,
  onBeginGeometryChange,
  onGeometryChange,
  onSelectWall,
  onSelectOpening,
  onUndo,
  onWallsChange,
  undoDisabled,
}: PlanCanvasProps) {
  const [draftWall, setDraftWall] = useState<{ start: Point; end: Point } | null>(null);
  const [activeEdit, setActiveEdit] = useState<ActiveEdit | null>(null);
  const [activeMove, setActiveMove] = useState<ActiveMove | null>(null);
  const [openingPointer, setOpeningPointer] = useState<OpeningPointer | null>(null);
  const [bgOpacity, setBgOpacity] = useState(0.45);

  function addWall(start: Point, end: Point) {
    const normalizedEnd = snapWallEnd(start, end);
    if (getDistance(start, normalizedEnd) < minWallLength) return;
    const wall = createWallFromPoints(start, normalizedEnd);
    onWallsChange([...walls, wall]);
    onSelectWall(wall.id);
    onSelectOpening(null);
  }

  function handleDeleteSelected() {
    if (selectedWallId) {
      onGeometryChange({
        scale_pixels_per_meter: scalePixelsPerMeter,
        walls: walls.filter((wall) => wall.id !== selectedWallId),
        doors: doors.filter((door) => door.wallId !== selectedWallId),
        windows: windows.filter((window) => window.wallId !== selectedWallId),
        rooms: [],
      });
      onSelectWall(null);
    } else if (selectedOpeningId) {
      onGeometryChange({
        scale_pixels_per_meter: scalePixelsPerMeter,
        walls: walls,
        doors: doors.filter((door) => door.id !== selectedOpeningId),
        windows: windows.filter((window) => window.id !== selectedOpeningId),
        rooms: [],
      });
      onSelectOpening(null);
    }
  }

  function clearWalls() {
    onGeometryChange({
      scale_pixels_per_meter: scalePixelsPerMeter,
      walls: [],
      doors: [],
      windows: [],
      rooms: [],
    });
    onSelectWall(null);
    onSelectOpening(null);
    setActiveEdit(null);
    setActiveMove(null);
    setOpeningPointer(null);
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Delete" || event.key === "Backspace") {
        if (
          document.activeElement?.tagName === "INPUT" ||
          document.activeElement?.tagName === "TEXTAREA"
        ) {
          return;
        }
        if (selectedWallId || selectedOpeningId) {
          event.preventDefault();
          handleDeleteSelected();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedWallId, selectedOpeningId, walls, doors, windows, scalePixelsPerMeter]);

  function getPointerPosition(event: PointerEvent<SVGSVGElement>): Point {
    const svg = event.currentTarget;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const transformed = point.matrixTransform(svg.getScreenCTM()?.inverse());

    return {
      x: clamp(Math.round(transformed.x), 0, canvasWidth),
      y: clamp(Math.round(transformed.y), 0, canvasHeight),
    };
  }

  function startDrawing(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0) return;
    const target = event.target as SVGElement;
    if (target.dataset.wallTarget === "true") return;

    onSelectWall(null);
    onSelectOpening(null);

    if (activeTool !== "wall") return;

    const position = getPointerPosition(event);
    setDraftWall({ start: position, end: position });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function updateDrawing(event: PointerEvent<SVGSVGElement>) {
    if (activeMove) {
      updateWallMove(activeMove, getPointerPosition(event));
      return;
    }

    if (activeEdit) {
      updateEndpoint(activeEdit, getPointerPosition(event));
      return;
    }

    if (!draftWall || activeTool !== "wall") return;
    const end = snapWallEnd(draftWall.start, getPointerPosition(event));
    setDraftWall({ ...draftWall, end });
  }

  function finishDrawing() {
    if (activeMove) {
      setActiveMove(null);
      return;
    }

    if (activeEdit) {
      setActiveEdit(null);
      return;
    }

    if (!draftWall) return;
    addWall(draftWall.start, draftWall.end);
    setDraftWall(null);
    setOpeningPointer(null);
  }

  function startEndpointEdit(
    event: PointerEvent<SVGCircleElement>,
    wallId: string,
    handle: "start" | "end",
  ) {
    event.stopPropagation();
    setDraftWall(null);
    onBeginGeometryChange();
    setActiveEdit({ wallId, handle });
    onSelectWall(wallId);
    event.currentTarget.ownerSVGElement?.setPointerCapture(event.pointerId);
  }

  function startWallMove(event: PointerEvent<SVGLineElement>, wall: Wall) {
    if (activeTool !== "wall") {
      setOpeningPointer({ wallId: wall.id, start: getPointerPositionFromElement(event) });
      return;
    }

    event.stopPropagation();
    setDraftWall(null);
    setActiveEdit(null);
    onBeginGeometryChange();
    setActiveMove({
      wallId: wall.id,
      pointerStart: getPointerPositionFromElement(event),
      wallStart: wall.start,
      wallEnd: wall.end,
      doorStarts: doors,
      windowStarts: windows,
    });
    onSelectWall(wall.id);
    event.currentTarget.ownerSVGElement?.setPointerCapture(event.pointerId);
  }

  function updateEndpoint(edit: ActiveEdit, position: Point) {
    const nextWalls = walls.map((wall) => {
        if (wall.id !== edit.wallId) return wall;

        const fixedPoint = edit.handle === "start" ? wall.end : wall.start;
        const snappedPosition = snapWallEnd(fixedPoint, position);
        if (getDistance(fixedPoint, snappedPosition) < minWallLength) return wall;

        return {
          ...wall,
          [edit.handle]: snappedPosition,
        };
      });
    const editedWall = nextWalls.find((wall) => wall.id === edit.wallId);

    onGeometryChange({
      scale_pixels_per_meter: scalePixelsPerMeter,
      walls: nextWalls,
      doors: editedWall ? doors.map((door) => reprojectOpening(door, editedWall)) : doors,
      windows: editedWall ? windows.map((window) => reprojectOpening(window, editedWall)) : windows,
      rooms: [],
    }, { recordHistory: false });
  }

  function updateWallMove(move: ActiveMove, position: Point) {
    const dx = position.x - move.pointerStart.x;
    const dy = position.y - move.pointerStart.y;
    const minX = Math.min(move.wallStart.x, move.wallEnd.x);
    const maxX = Math.max(move.wallStart.x, move.wallEnd.x);
    const minY = Math.min(move.wallStart.y, move.wallEnd.y);
    const maxY = Math.max(move.wallStart.y, move.wallEnd.y);
    const clampedDx = clamp(dx, -minX, canvasWidth - maxX);
    const clampedDy = clamp(dy, -minY, canvasHeight - maxY);

    onGeometryChange({
      scale_pixels_per_meter: scalePixelsPerMeter,
      walls: walls.map((wall) => {
        if (wall.id !== move.wallId) return wall;

        return {
          ...wall,
          start: translatePoint(move.wallStart, clampedDx, clampedDy),
          end: translatePoint(move.wallEnd, clampedDx, clampedDy),
        };
      }),
      doors: move.doorStarts.map((door) =>
        door.wallId === move.wallId
          ? { ...door, position: translatePoint(door.position, clampedDx, clampedDy) }
          : door,
      ),
      windows: move.windowStarts.map((window) =>
        window.wallId === move.wallId
          ? { ...window, position: translatePoint(window.position, clampedDx, clampedDy) }
          : window,
      ),
      rooms: [],
    }, { recordHistory: false });
  }

  function addOpening(event: PointerEvent<SVGLineElement>, wall: Wall) {
    if (activeTool === "wall") return;

    event.stopPropagation();
    const pointerPosition = getPointerPositionFromElement(event);
    if (
      openingPointer?.wallId === wall.id &&
      getDistance(openingPointer.start, pointerPosition) > 8
    ) {
      setOpeningPointer(null);
      return;
    }

    const position = projectPointToWall(pointerPosition, wall);
    const opening = {
      ...createOpening(activeTool, wall.id, position),
      offset: getWallOffset(position, wall),
    };
    onGeometryChange({
      scale_pixels_per_meter: scalePixelsPerMeter,
      walls,
      doors: activeTool === "door" ? [...doors, opening] : doors,
      windows: activeTool === "window" ? [...windows, opening] : windows,
      rooms: [],
    });
    onSelectWall(wall.id);
    setOpeningPointer(null);
  }

  function getPointerPositionFromElement(event: PointerEvent<SVGElement>): Point {
    const svg = event.currentTarget.ownerSVGElement;
    const point = svg?.createSVGPoint();
    if (!svg || !point) return { x: 0, y: 0 };

    point.x = event.clientX;
    point.y = event.clientY;
    const transformed = point.matrixTransform(svg.getScreenCTM()?.inverse());

    return {
      x: clamp(Math.round(transformed.x), 0, canvasWidth),
      y: clamp(Math.round(transformed.y), 0, canvasHeight),
    };
  }

  return (
    <div className="plan-panel">
      <div className="panel-header">
        <div>
          <h2>Plan verifier</h2>
          <p>
            {walls.length} walls, {doors.length} doors, {windows.length} windows.
          </p>
          {imageUrl && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "6px", fontSize: "12px", color: "#475569" }}>
              <span>Plan Opacity:</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={bgOpacity}
                onChange={(e) => setBgOpacity(parseFloat(e.target.value))}
                style={{ width: "80px", cursor: "pointer", accentColor: "#0f766e" }}
              />
              <span>{Math.round(bgOpacity * 100)}%</span>
            </div>
          )}
        </div>
        <div className="tool-switch" aria-label="Editor mode">
          <button
            type="button"
            className={activeTool === "wall" ? "tool-button is-active" : "tool-button"}
            onClick={() => onActiveToolChange("wall")}
          >
            Wall
          </button>
          <button
            type="button"
            className={activeTool === "door" ? "tool-button is-active" : "tool-button"}
            onClick={() => onActiveToolChange("door")}
          >
            Door
          </button>
          <button
            type="button"
            className={activeTool === "window" ? "tool-button is-active" : "tool-button"}
            onClick={() => onActiveToolChange("window")}
          >
            Window
          </button>
        </div>
        <div className="button-row">
          <button
            type="button"
            className="secondary-button"
            disabled={undoDisabled}
            onClick={onUndo}
          >
            Undo
          </button>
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
            disabled={!selectedWallId && !selectedOpeningId}
            onClick={handleDeleteSelected}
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
        onPointerDown={startDrawing}
        onPointerMove={updateDrawing}
        onPointerUp={finishDrawing}
        onPointerCancel={() => {
          setDraftWall(null);
          setActiveEdit(null);
          setActiveMove(null);
          setOpeningPointer(null);
        }}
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
            opacity={bgOpacity}
          />
        ) : null}
        {walls.map((wall) => {
          const isSelected = wall.id === selectedWallId;

          return (
            <g key={wall.id}>
              <line
                data-wall-target="true"
                className="wall-line"
                x1={wall.start.x}
                y1={wall.start.y}
                x2={wall.end.x}
                y2={wall.end.y}
                stroke={isSelected ? "#0f766e" : "#18212f"}
                strokeWidth={isSelected ? 12 : 8}
                strokeLinecap="round"
                onPointerDown={(event) => startWallMove(event, wall)}
                onPointerUp={(event) => addOpening(event, wall)}
                onClick={() => onSelectWall(wall.id)}
              />
              <circle
                data-wall-target="true"
                className={isSelected ? "wall-handle is-selected" : "wall-handle"}
                cx={wall.start.x}
                cy={wall.start.y}
                r={isSelected ? "8" : "5"}
                onPointerDown={(event) => startEndpointEdit(event, wall.id, "start")}
              />
              <circle
                data-wall-target="true"
                className={isSelected ? "wall-handle is-selected" : "wall-handle"}
                cx={wall.end.x}
                cy={wall.end.y}
                r={isSelected ? "8" : "5"}
                onPointerDown={(event) => startEndpointEdit(event, wall.id, "end")}
              />
            </g>
          );
        })}
        {[...doors, ...windows].map((opening) => {
          const wall = walls.find((candidate) => candidate.id === opening.wallId);
          if (!wall) return null;

          return (
            <OpeningSymbol
              key={opening.id}
              opening={opening}
              wall={wall}
              isSelected={opening.id === selectedOpeningId}
              onClick={() => onSelectOpening(opening.id)}
            />
          );
        })}
        {draftWall ? (
          <line
            x1={draftWall.start.x}
            y1={draftWall.start.y}
            x2={draftWall.end.x}
            y2={draftWall.end.y}
            stroke="#0f766e"
            strokeDasharray="12 8"
            strokeLinecap="round"
            strokeWidth="10"
          />
        ) : null}
      </svg>
    </div>
  );
}

function OpeningSymbol({
  opening,
  wall,
  isSelected,
  onClick,
}: {
  opening: Opening;
  wall: Wall;
  isSelected: boolean;
  onClick: () => void;
}) {
  const length = getDistance(wall.start, wall.end);
  if (length === 0) return null;

  const unitX = (wall.end.x - wall.start.x) / length;
  const unitY = (wall.end.y - wall.start.y) / length;
  const normalX = -unitY;
  const normalY = unitX;
  const markerWidth = opening.type === "door" ? 42 : 54;
  const halfWidth = markerWidth / 2;
  const start = {
    x: opening.position.x - unitX * halfWidth,
    y: opening.position.y - unitY * halfWidth,
  };
  const end = {
    x: opening.position.x + unitX * halfWidth,
    y: opening.position.y + unitY * halfWidth,
  };

  if (opening.type === "window") {
    return (
      <g
        className="opening-marker"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          onClick();
        }}
      >
        {isSelected && (
          <line
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            stroke="#0f766e"
            strokeWidth="14"
            strokeLinecap="round"
            opacity="0.3"
          />
        )}
        <line
          x1={start.x}
          y1={start.y}
          x2={end.x}
          y2={end.y}
          className="window-symbol"
        />
        <line
          x1={start.x + normalX * 7}
          y1={start.y + normalY * 7}
          x2={end.x + normalX * 7}
          y2={end.y + normalY * 7}
          className="window-symbol is-secondary"
        />
      </g>
    );
  }

  const arcStart = {
    x: start.x + normalX * markerWidth,
    y: start.y + normalY * markerWidth,
  };
  const arcEnd = end;

  return (
    <g
      className="opening-marker"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      {isSelected && (
        <line
          x1={start.x}
          y1={start.y}
          x2={end.x}
          y2={end.y}
          stroke="#0f766e"
          strokeWidth="18"
          strokeLinecap="round"
          opacity="0.3"
        />
      )}
      <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} className="door-gap" />
      <line
        x1={start.x}
        y1={start.y}
        x2={arcStart.x}
        y2={arcStart.y}
        className="door-leaf"
      />
      <path
        d={`M ${arcStart.x} ${arcStart.y} Q ${opening.position.x + normalX * markerWidth} ${
          opening.position.y + normalY * markerWidth
        } ${arcEnd.x} ${arcEnd.y}`}
        className="door-swing"
      />
    </g>
  );
}

function projectPointToWall(point: Point, wall: Wall): Point {
  const dx = wall.end.x - wall.start.x;
  const dy = wall.end.y - wall.start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return wall.start;

  const rawT = ((point.x - wall.start.x) * dx + (point.y - wall.start.y) * dy) / lengthSquared;
  const t = clamp(rawT, 0, 1);

  return {
    x: Math.round(wall.start.x + dx * t),
    y: Math.round(wall.start.y + dy * t),
  };
}

function getWallOffset(point: Point, wall: Wall) {
  const dx = wall.end.x - wall.start.x;
  const dy = wall.end.y - wall.start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return 0;

  return clamp(((point.x - wall.start.x) * dx + (point.y - wall.start.y) * dy) / lengthSquared, 0, 1);
}

function reprojectOpening(opening: Opening, wall: Wall): Opening {
  if (opening.wallId !== wall.id) return opening;

  return {
    ...opening,
    position: {
      x: Math.round(wall.start.x + (wall.end.x - wall.start.x) * opening.offset),
      y: Math.round(wall.start.y + (wall.end.y - wall.start.y) * opening.offset),
    },
  };
}

function snapWallEnd(start: Point, end: Point): Point {
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  if (Math.abs(dx) > Math.abs(dy) * 1.35) {
    return { x: end.x, y: start.y };
  }

  if (Math.abs(dy) > Math.abs(dx) * 1.35) {
    return { x: start.x, y: end.y };
  }

  return end;
}

function getDistance(start: Point, end: Point) {
  return Math.hypot(end.x - start.x, end.y - start.y);
}

function translatePoint(point: Point, dx: number, dy: number): Point {
  return {
    x: Math.round(point.x + dx),
    y: Math.round(point.y + dy),
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
