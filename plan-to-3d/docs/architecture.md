# Architecture

## High-Level System

```text
User Browser
  |
  | uploads plan, edits layout, views 3D
  v
Next.js Frontend
  |
  | calls processing APIs
  v
Python FastAPI Service
  |
  | stores files and metadata
  v
PostgreSQL + Object Storage
```

## Frontend Responsibilities

- user onboarding
- plan upload
- 2D plan verification
- wall, room, door, and window editing
- 3D preview
- project dashboard
- sharing/export UI

Recommended libraries:

- `Konva.js` for 2D editing
- `Three.js` and `react-three-fiber` for 3D viewing
- `Zustand` for editor state
- `Tailwind CSS` for styling

## Backend Responsibilities

- PDF to image conversion
- image cleanup
- wall detection
- OCR later
- geometry generation
- storing processed plan data
- creating export files

Recommended libraries:

- `FastAPI`
- `OpenCV`
- `PyMuPDF`
- `NumPy`
- `Pydantic`

## Plan Processing Pipeline

```text
Upload file
  -> Convert PDF to image if needed
  -> Normalize image
  -> Deskew and crop
  -> Detect strong wall lines
  -> Detect contours/rooms
  -> Return editable 2D geometry
  -> User verifies geometry
  -> Generate 3D mesh
```

## MVP Data Shape

```json
{
  "projectId": "project_123",
  "scale": {
    "pixelsPerMeter": 40
  },
  "walls": [
    {
      "id": "wall_1",
      "start": { "x": 120, "y": 80 },
      "end": { "x": 420, "y": 80 },
      "thickness": 0.2,
      "height": 3
    }
  ],
  "doors": [],
  "windows": [],
  "rooms": []
}
```

## 3D Generation Strategy

For the MVP:

1. Treat each wall line as a rectangular wall.
2. Convert plan pixels to meters.
3. Extrude each wall to default height.
4. Add a floor slab.
5. Render in Three.js.

Doors and windows can be added later by cutting openings or placing simplified visual assets.

