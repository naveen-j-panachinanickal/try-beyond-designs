"use client";

import { useMemo, useState } from "react";
import { PlanCanvas } from "@/components/PlanCanvas";
import { PlanUploader } from "@/components/PlanUploader";
import { ThreePreview } from "@/components/ThreePreview";
import { sampleGeometry, type PlanGeometry } from "@/lib/geometry";

export function PlanWorkspace() {
  const [geometry, setGeometry] = useState<PlanGeometry>(sampleGeometry);
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const selectedWall = useMemo(
    () => geometry.walls.find((wall) => wall.id === selectedWallId),
    [geometry.walls, selectedWallId],
  );

  function handleFileSelect(file: File) {
    setFileName(file.name);
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageUrl(file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
  }

  function loadSample() {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setFileName(null);
    setImageUrl(null);
    setSelectedWallId(null);
    setGeometry(sampleGeometry);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <h1>Plan To 3D</h1>
          <p>Visual home model generator</p>
        </div>
        <div className="status-pill">{selectedWall ? "Wall selected" : "Ready"}</div>
      </header>

      <section className="workspace">
        <div className="left-column">
          <PlanUploader fileName={fileName} onFileSelect={handleFileSelect} onLoadSample={loadSample} />
          <PlanCanvas
            imageUrl={imageUrl}
            selectedWallId={selectedWallId}
            walls={geometry.walls}
            onSelectWall={setSelectedWallId}
            onWallsChange={(walls) => setGeometry({ ...geometry, walls })}
          />
        </div>
        <ThreePreview
          pixelsPerMeter={geometry.scale_pixels_per_meter}
          selectedWallId={selectedWallId}
          walls={geometry.walls}
        />
      </section>
    </main>
  );
}
