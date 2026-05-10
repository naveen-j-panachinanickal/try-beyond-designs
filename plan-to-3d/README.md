# Plan To 3D

An AI-assisted product for common people to upload a house plan, verify it visually, and generate a simple 3D home preview.

## Target User

Common people who have a floor plan image or PDF and want to understand how the house will look in 3D without learning CAD, BIM, or architectural software.

## MVP Goal

The first version should create a useful visual 3D model, not a construction-ready architectural model.

Core flow:

1. Upload a plan image or PDF.
2. Convert the plan into a clean image.
3. Detect basic walls and room boundaries.
4. Let the user visually correct mistakes.
5. Generate a simple 3D model.
6. View the model in the browser.

## Recommended MVP Stack

Frontend:

- Next.js
- TypeScript
- Tailwind CSS
- Konva.js for 2D plan verification/editor
- Three.js with react-three-fiber for 3D preview

Backend:

- Python
- FastAPI
- OpenCV
- PyMuPDF
- Celery and Redis later for background processing

Storage:

- PostgreSQL for projects and metadata
- Cloudflare R2 or AWS S3 for uploaded plans and generated models

## Why Python

Python should be used for the plan-processing service because the hard part of this product is computer vision:

- cleaning floor plan images
- detecting lines and contours
- finding wall boundaries
- reading labels and dimensions
- running future AI models for doors, windows, and rooms

The main app can still use Next.js. Python only needs to handle plan understanding and geometry generation.

## Folder Structure

```text
plan-to-3d/
  backend/
    app/
      main.py
      models/
      services/
    requirements.txt
  frontend/
    package.json
    src/
      app/
      components/
      lib/
  docs/
    architecture.md
    mvp-roadmap.md
    product-requirements.md
```

## Next Build Step

The frontend now has the first manual MVP screen:

- upload a plan
- show a plan verifier
- add, select, delete, and clear wall lines
- generate a live 3D wall preview from those lines

Next, connect the upload flow to the backend `/plans/analyze` endpoint and replace the placeholder backend geometry with OpenCV-assisted wall detection.

## Local Setup Note

Use Python 3.12 or 3.11 for the backend. Python 3.14 is too new for some compiled packages in the current backend stack.
