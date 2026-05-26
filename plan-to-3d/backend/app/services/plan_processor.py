import math
import uuid
from typing import Any


def create_initial_plan_geometry(file_bytes: bytes, content_type: str) -> dict[str, Any]:
    """Create editable starter geometry from an uploaded plan.

    This is intentionally conservative. It extracts strong horizontal and
    vertical lines from clear plan images, then falls back to a sample layout
    when the upload cannot be processed yet.
    """
    image = _load_image(file_bytes, content_type)
    if image is None:
        return _sample_geometry()

    walls = _detect_wall_lines(image)
    if not walls:
        return _sample_geometry()

    return {
        "scale_pixels_per_meter": 48,
        "walls": walls[:24],
        "doors": [],
        "windows": [],
        "rooms": [],
    }


def _load_image(file_bytes: bytes, content_type: str):
    try:
        import cv2
        import numpy as np
    except ImportError:
        return None

    if "pdf" in content_type:
        image_bytes = _render_first_pdf_page(file_bytes)
        if image_bytes is None:
            return None
        file_bytes = image_bytes

    image_array = np.frombuffer(file_bytes, dtype=np.uint8)
    image = cv2.imdecode(image_array, cv2.IMREAD_COLOR)
    return image


def _render_first_pdf_page(file_bytes: bytes) -> bytes | None:
    try:
        import fitz
    except ImportError:
        return None

    try:
        document = fitz.open(stream=file_bytes, filetype="pdf")
        page = document.load_page(0)
        pixmap = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
        return pixmap.tobytes("png")
    except Exception:
        return None


def _detect_wall_lines(image) -> list[dict[str, Any]]:
    import cv2

    max_size = 900
    height, width = image.shape[:2]
    scale = min(max_size / max(width, height), 1)
    if scale < 1:
        image = cv2.resize(image, (int(width * scale), int(height * scale)))

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    gray = cv2.GaussianBlur(gray, (3, 3), 0)
    threshold = cv2.adaptiveThreshold(
        gray,
        255,
        cv2.ADAPTIVE_THRESH_MEAN_C,
        cv2.THRESH_BINARY_INV,
        31,
        12,
    )
    edges = cv2.Canny(threshold, 50, 150, apertureSize=3)
    lines = cv2.HoughLinesP(
        edges,
        rho=1,
        theta=math.pi / 180,
        threshold=80,
        minLineLength=55,
        maxLineGap=10,
    )

    if lines is None:
        return []

    horizontal_candidates = []
    vertical_candidates = []

    for line in lines:
        x1, y1, x2, y2 = [int(value) for value in line[0]]
        dx = x2 - x1
        dy = y2 - y1
        length = math.hypot(dx, dy)
        if length < 55:
            continue

        angle = abs(math.degrees(math.atan2(dy, dx)))
        is_horizontal = angle <= 8 or angle >= 172
        is_vertical = 82 <= angle <= 98
        if not (is_horizontal or is_vertical):
            continue

        if is_horizontal:
            y = round((y1 + y2) / 2)
            start_x, end_x = sorted((x1, x2))
            horizontal_candidates.append((start_x, y, end_x, y))
        else:
            x = round((x1 + x2) / 2)
            start_y, end_y = sorted((y1, y2))
            vertical_candidates.append((x, start_y, x, end_y))

    # Merge parallel and collinear line segments to collapse double-edges into single centerlines
    merged_horiz = _merge_line_list(horizontal_candidates, is_horizontal=True)
    merged_vert = _merge_line_list(vertical_candidates, is_horizontal=False)

    all_merged = merged_horiz + merged_vert
    # Sort by length descending to prioritize key structural walls
    all_merged.sort(key=lambda l: math.hypot(l[2] - l[0], l[3] - l[1]), reverse=True)

    # Let's keep up to 60 walls to avoid cutting off larger floor plans
    return [_wall_from_line(line, index) for index, line in enumerate(all_merged[:60])]


def _merge_line_list(lines: list[tuple[int, int, int, int]], is_horizontal: bool) -> list[tuple[int, int, int, int]]:
    merged_any = True
    current = list(lines)

    while merged_any:
        merged_any = False
        next_generation = []
        used = [False] * len(current)

        for i in range(len(current)):
            if used[i]:
                continue

            for j in range(i + 1, len(current)):
                if used[j]:
                    continue

                l1 = current[i]
                l2 = current[j]

                if is_horizontal:
                    x1_1, y_1, x2_1, _ = l1
                    x1_2, y_2, x2_2, _ = l2

                    track_dist = abs(y_1 - y_2)
                    overlap = min(x2_1, x2_2) - max(x1_1, x1_2)

                    # Merge if they are on same track (within 22px) and overlap or are within a 30px gap
                    if track_dist <= 22 and overlap >= -30:
                        new_y = int(round((y_1 + y_2) / 2))
                        new_x1 = min(x1_1, x1_2)
                        new_x2 = max(x2_1, x2_2)
                        current[i] = (new_x1, new_y, new_x2, new_y)
                        used[j] = True
                        merged_any = True
                        break
                else:
                    x_1, y1_1, _, y2_1 = l1
                    x_2, y1_2, _, y2_2 = l2

                    track_dist = abs(x_1 - x_2)
                    overlap = min(y2_1, y2_2) - max(y1_1, y1_2)

                    # Merge if they are on same track (within 22px) and overlap or are within a 30px gap
                    if track_dist <= 22 and overlap >= -30:
                        new_x = int(round((x_1 + x_2) / 2))
                        new_y1 = min(y1_1, y1_2)
                        new_y2 = max(y2_1, y2_2)
                        current[i] = (new_x, new_y1, new_x, new_y2)
                        used[j] = True
                        merged_any = True
                        break

            if not used[i]:
                next_generation.append(current[i])

        current = next_generation

    return current


def _wall_from_line(line: tuple[int, int, int, int], index: int) -> dict[str, Any]:
    x1, y1, x2, y2 = line
    return {
        "id": f"wall_{index}_{uuid.uuid4().hex[:6]}",
        "start": {"x": x1, "y": y1},
        "end": {"x": x2, "y": y2},
        "thickness": 0.18,
        "height": 3.0,
    }


def _sample_geometry() -> dict[str, Any]:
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
