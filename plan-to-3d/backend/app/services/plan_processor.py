import uuid


def create_initial_plan_geometry(file_bytes: bytes, content_type: str) -> dict:
    """Return starter geometry for the verifier.

    The MVP should replace this placeholder with PDF/image preprocessing and
    OpenCV wall detection. Keeping the response shape stable lets the frontend
    be built before the AI pipeline is mature.
    """
    _ = file_bytes
    _ = content_type

    return {
        "scale_pixels_per_meter": 40,
        "walls": [
            {
                "id": f"wall_{uuid.uuid4().hex[:8]}",
                "start": {"x": 100, "y": 100},
                "end": {"x": 500, "y": 100},
                "thickness": 0.2,
                "height": 3.0,
            },
            {
                "id": f"wall_{uuid.uuid4().hex[:8]}",
                "start": {"x": 500, "y": 100},
                "end": {"x": 500, "y": 380},
                "thickness": 0.2,
                "height": 3.0,
            },
            {
                "id": f"wall_{uuid.uuid4().hex[:8]}",
                "start": {"x": 500, "y": 380},
                "end": {"x": 100, "y": 380},
                "thickness": 0.2,
                "height": 3.0,
            },
            {
                "id": f"wall_{uuid.uuid4().hex[:8]}",
                "start": {"x": 100, "y": 380},
                "end": {"x": 100, "y": 100},
                "thickness": 0.2,
                "height": 3.0,
            },
        ],
        "doors": [],
        "windows": [],
        "rooms": [],
    }

