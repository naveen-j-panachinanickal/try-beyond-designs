export type Point = {
  x: number;
  y: number;
};

export type Wall = {
  id: string;
  start: Point;
  end: Point;
  thickness: number;
  height: number;
};

export type OpeningType = "door" | "window";

export type Opening = {
  id: string;
  type: OpeningType;
  wallId: string;
  position: Point;
  width: number;
  offset: number;
};

export type PlanGeometry = {
  scale_pixels_per_meter: number;
  walls: Wall[];
  doors: Opening[];
  windows: Opening[];
  rooms: unknown[];
};

export function pixelsToMeters(value: number, pixelsPerMeter: number) {
  return value / pixelsPerMeter;
}

export const sampleGeometry: PlanGeometry = {
  scale_pixels_per_meter: 48,
  walls: [
    {
      id: "outer-north",
      start: { x: 72, y: 72 },
      end: { x: 528, y: 72 },
      thickness: 0.2,
      height: 3,
    },
    {
      id: "outer-east",
      start: { x: 528, y: 72 },
      end: { x: 528, y: 408 },
      thickness: 0.2,
      height: 3,
    },
    {
      id: "outer-south",
      start: { x: 528, y: 408 },
      end: { x: 72, y: 408 },
      thickness: 0.2,
      height: 3,
    },
    {
      id: "outer-west",
      start: { x: 72, y: 408 },
      end: { x: 72, y: 72 },
      thickness: 0.2,
      height: 3,
    },
    {
      id: "bedroom-wall",
      start: { x: 284, y: 72 },
      end: { x: 284, y: 408 },
      thickness: 0.16,
      height: 3,
    },
    {
      id: "kitchen-wall",
      start: { x: 284, y: 248 },
      end: { x: 528, y: 248 },
      thickness: 0.16,
      height: 3,
    },
  ],
  doors: [],
  windows: [],
  rooms: [],
};

export function createWallFromPoints(start: Point, end: Point): Wall {
  return {
    id: `wall-${Date.now()}`,
    start,
    end,
    thickness: 0.18,
    height: 3,
  };
}

export function createOpening(type: OpeningType, wallId: string, position: Point): Opening {
  return {
    id: `${type}-${Date.now()}`,
    type,
    wallId,
    position,
    width: type === "door" ? 0.9 : 1.2,
    offset: 0,
  };
}
