"use client";

import { useEffect, useMemo, useState } from "react";
import { PlanCanvas } from "@/components/PlanCanvas";
import { PlanUploader } from "@/components/PlanUploader";
import { ThreePreview } from "@/components/ThreePreview";
import { analyzePlan } from "@/lib/api";
import { sampleGeometry, type OpeningType, type PlanGeometry } from "@/lib/geometry";
import {
  getProjectList,
  saveProjectList,
  getProjectData,
  saveProjectData,
  deleteProjectData,
  type ProjectMetadata,
} from "@/lib/project-storage";

const emptyGeometry: PlanGeometry = {
  scale_pixels_per_meter: 48,
  walls: [],
  doors: [],
  windows: [],
  rooms: [],
};

export function PlanWorkspace() {
  const [geometry, setGeometry] = useState<PlanGeometry>(emptyGeometry);
  const [geometryHistory, setGeometryHistory] = useState<PlanGeometry[]>([]);
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);
  const [selectedOpeningId, setSelectedOpeningId] = useState<string | null>(null);
  const [showRoof, setShowRoof] = useState(false);
  const [roofType, setRoofType] = useState<"flat" | "gable" | "hip">("flat");
  const [stories, setStories] = useState<number>(1);
  const [activeTool, setActiveTool] = useState<"wall" | OpeningType>("wall");
  const [fileName, setFileName] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisMessage, setAnalysisMessage] = useState("New project ready");
  const [hasLoadedStoredProject, setHasLoadedStoredProject] = useState(false);

  // Multiple Projects State
  const [activeProjectId, setActiveProjectId] = useState<string>("default");
  const [projectList, setProjectList] = useState<ProjectMetadata[]>([]);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editNameText, setEditNameText] = useState<string>("");

  const selectedWall = useMemo(
    () => geometry.walls.find((wall) => wall.id === selectedWallId),
    [geometry.walls, selectedWallId],
  );

  const selectedOpening = useMemo(() => {
    if (!selectedOpeningId) return null;
    return (
      geometry.doors.find((d) => d.id === selectedOpeningId) ||
      geometry.windows.find((w) => w.id === selectedOpeningId)
    );
  }, [geometry.doors, geometry.windows, selectedOpeningId]);

  const planStatus = useMemo(() => {
    if (fileName) return fileName;
    if (geometry.walls.length === 0 && geometry.doors.length === 0 && geometry.windows.length === 0) {
      return "Blank canvas";
    }
    if (geometry === sampleGeometry) {
      return "Sample plan active";
    }
    return "Custom plan";
  }, [fileName, geometry]);

  useEffect(() => {
    const list = getProjectList();
    setProjectList(list);

    const activeId = window.localStorage.getItem("plan-to-3d-active-project-id-v1") || "default";
    setActiveProjectId(activeId);

    const storedProject = getProjectData(activeId);
    if (storedProject) {
      setGeometry(storedProject.geometry);
      setFileName(storedProject.fileName);
      setStories(storedProject.stories ?? 1);
      setRoofType(storedProject.roofType ?? "flat");
      setShowRoof(storedProject.showRoof ?? false);
      setAnalysisMessage("Restored saved plan");
    }

    setHasLoadedStoredProject(true);
  }, []);

  useEffect(() => {
    if (!hasLoadedStoredProject || isAnalyzing) return;

    saveProjectData(activeProjectId, {
      analysisMessage,
      fileName,
      geometry,
      stories,
      roofType,
      showRoof,
    });

    setProjectList((prevList) => {
      const nextList = prevList.map((p) =>
        p.id === activeProjectId ? { ...p, updatedAt: new Date().toISOString() } : p
      );
      saveProjectList(nextList);
      return nextList;
    });
  }, [analysisMessage, fileName, geometry, stories, roofType, showRoof, activeProjectId, hasLoadedStoredProject, isAnalyzing]);

  function recordUndoPoint() {
    setGeometryHistory((history) => {
      const lastGeometry = history.at(-1);
      if (lastGeometry === geometry) return history;

      return [...history.slice(-29), geometry];
    });
  }

  function commitGeometry(nextGeometry: PlanGeometry, options?: { recordHistory?: boolean }) {
    if (options?.recordHistory !== false) {
      recordUndoPoint();
    }

    setGeometry(nextGeometry);
  }

  function replaceGeometry(nextGeometry: PlanGeometry) {
    setGeometryHistory([]);
    setGeometry(nextGeometry);
  }

  function undoGeometryChange() {
    setGeometryHistory((history) => {
      const previousGeometry = history.at(-1);
      if (!previousGeometry) return history;

      setGeometry(previousGeometry);
      setSelectedWallId(null);
      setSelectedOpeningId(null);
      return history.slice(0, -1);
    });
  }

  async function handleFileSelect(file: File) {
    setFileName(file.name);
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageUrl(file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
    setSelectedWallId(null);
    setSelectedOpeningId(null);
    setIsAnalyzing(true);
    setAnalysisMessage("Analyzing plan...");

    try {
      const analyzedGeometry = await analyzePlan(file);
      replaceGeometry(analyzedGeometry);
      setAnalysisMessage(`Detected ${analyzedGeometry.walls.length} starter walls`);
    } catch {
      replaceGeometry(emptyGeometry);
      setAnalysisMessage("Backend analysis unavailable. You can draw walls manually over the plan.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  function loadSample() {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setFileName(null);
    setImageUrl(null);
    setSelectedWallId(null);
    setSelectedOpeningId(null);
    const sampleData = {
      analysisMessage: "Sample plan ready",
      fileName: null,
      geometry: sampleGeometry,
      stories: 1,
      roofType: "flat" as const,
      showRoof: false,
    };
    saveProjectData(activeProjectId, sampleData);
    setGeometry(sampleGeometry);
    setStories(1);
    setRoofType("flat");
    setShowRoof(false);
    setAnalysisMessage("Sample plan ready");
  }

  function handleExportProject() {
    const projectData = {
      version: "1.0.0",
      fileName,
      geometry,
      stories,
      roofType,
      showRoof,
    };
    const jsonString = JSON.stringify(projectData, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const nameWithoutExt = fileName ? fileName.replace(/\.[^/.]+$/, "") : "house";
    link.href = url;
    link.download = `${nameWithoutExt}-project.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleImportProject(file: File) {
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const rawContent = event.target?.result as string;
        const project = JSON.parse(rawContent);

        if (!project || !project.geometry || !project.geometry.walls) {
          alert("Invalid project file format: missing geometry.");
          return;
        }

        setGeometry(project.geometry);
        setFileName(project.fileName ?? "Imported plan");
        setStories(project.stories ?? 1);
        setRoofType(project.roofType ?? "flat");
        setShowRoof(project.showRoof ?? false);
        setSelectedWallId(null);
        setSelectedOpeningId(null);
        setAnalysisMessage("Imported project successfully");
      } catch (err) {
        alert("Failed to parse project file: " + (err as Error).message);
      }
    };
    reader.readAsText(file);
  }

  function handleSwitchProject(id: string, name: string) {
    saveProjectData(activeProjectId, {
      analysisMessage,
      fileName,
      geometry,
      stories,
      roofType,
      showRoof,
    });

    const targetProject = getProjectData(id);
    if (targetProject) {
      setGeometry(targetProject.geometry);
      setFileName(targetProject.fileName);
      setStories(targetProject.stories ?? 1);
      setRoofType(targetProject.roofType ?? "flat");
      setShowRoof(targetProject.showRoof ?? false);
    } else {
      const initialData = {
        analysisMessage: `Initialized ${name}`,
        fileName: null,
        geometry: emptyGeometry,
        stories: 1,
        roofType: "flat" as const,
        showRoof: false,
      };
      saveProjectData(id, initialData);
      setGeometry(initialData.geometry);
      setFileName(initialData.fileName);
      setStories(initialData.stories);
      setRoofType(initialData.roofType);
      setShowRoof(initialData.showRoof);
    }

    setSelectedWallId(null);
    setSelectedOpeningId(null);
    setActiveProjectId(id);
    window.localStorage.setItem("plan-to-3d-active-project-id-v1", id);
    setAnalysisMessage(`Switched to ${name}`);
  }

  function handleCreateProject() {
    const newId = `project-${Date.now()}`;
    const nextNum = projectList.length + 1;
    const newName = `Project ${nextNum}`;

    const newProject: ProjectMetadata = {
      id: newId,
      name: newName,
      updatedAt: new Date().toISOString(),
    };

    const nextList = [...projectList, newProject];
    setProjectList(nextList);
    saveProjectList(nextList);

    const initialData = {
      analysisMessage: `Initialized ${newName}`,
      fileName: null,
      geometry: emptyGeometry,
      stories: 1,
      roofType: "flat" as const,
      showRoof: false,
    };
    saveProjectData(newId, initialData);

    handleSwitchProject(newId, newName);
  }

  function handleRenameProject(id: string, newName: string) {
    if (!newName.trim()) return;

    setProjectList((prevList) => {
      const nextList = prevList.map((p) =>
        p.id === id ? { ...p, name: newName, updatedAt: new Date().toISOString() } : p
      );
      saveProjectList(nextList);
      return nextList;
    });

    setEditingProjectId(null);
  }

  function handleDeleteProject(id: string, name: string) {
    if (projectList.length <= 1) {
      alert("You must keep at least one project!");
      return;
    }

    if (!confirm(`Are you sure you want to delete "${name}"?`)) {
      return;
    }

    deleteProjectData(id);

    const nextList = projectList.filter((p) => p.id !== id);
    setProjectList(nextList);
    saveProjectList(nextList);

    if (activeProjectId === id) {
      const nextActive = nextList[0];
      handleSwitchProject(nextActive.id, nextActive.name);
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <h1>Plan To 3D</h1>
          <p>{analysisMessage}</p>
        </div>
        <div className="status-pill">
          {isAnalyzing
            ? "Analyzing"
            : selectedWall
            ? "Wall selected"
            : selectedOpening
            ? `${selectedOpening.type === "door" ? "Door" : "Window"} selected`
            : "Ready"}
        </div>
      </header>

      <section className="workspace">
        <div className="left-column">
          <PlanUploader
            fileName={fileName}
            isAnalyzing={isAnalyzing}
            onFileSelect={handleFileSelect}
            onLoadSample={loadSample}
            onExportProject={handleExportProject}
            onImportProject={handleImportProject}
            planStatus={planStatus}
          />
          <div className="projects-panel">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2>My projects</h2>
              <button
                type="button"
                className="secondary-button"
                style={{ minHeight: "30px", padding: "0 10px", fontSize: "12px" }}
                onClick={handleCreateProject}
              >
                + New Project
              </button>
            </div>
            <div className="projects-list">
              {projectList.map((project) => {
                const isActive = project.id === activeProjectId;
                const isEditing = project.id === editingProjectId;

                return (
                  <div
                    key={project.id}
                    className={isActive ? "project-item is-active" : "project-item"}
                  >
                    {isEditing ? (
                      <input
                        type="text"
                        className="project-name-input"
                        value={editNameText}
                        onChange={(e) => setEditNameText(e.target.value)}
                        onBlur={() => handleRenameProject(project.id, editNameText)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            handleRenameProject(project.id, editNameText);
                          } else if (e.key === "Escape") {
                            setEditingProjectId(null);
                          }
                        }}
                        autoFocus
                      />
                    ) : (
                      <span
                        className="project-name-display"
                        onClick={() => handleSwitchProject(project.id, project.name)}
                      >
                        {project.name}
                      </span>
                    )}
                    <div className="project-actions">
                      {!isEditing && (
                        <button
                          type="button"
                          className="project-action-btn"
                          title="Rename project"
                          onClick={() => {
                            setEditingProjectId(project.id);
                            setEditNameText(project.name);
                          }}
                        >
                          ✎
                        </button>
                      )}
                      <button
                        type="button"
                        className="project-action-btn is-delete"
                        title="Delete project"
                        onClick={() => handleDeleteProject(project.id, project.name)}
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <PlanCanvas
            activeTool={activeTool}
            doors={geometry.doors}
            imageUrl={imageUrl}
            scalePixelsPerMeter={geometry.scale_pixels_per_meter}
            selectedWallId={selectedWallId}
            selectedOpeningId={selectedOpeningId}
            walls={geometry.walls}
            windows={geometry.windows}
            onActiveToolChange={setActiveTool}
            onBeginGeometryChange={recordUndoPoint}
            onGeometryChange={commitGeometry}
            onSelectWall={(id) => {
              setSelectedWallId(id);
              if (id !== null) setSelectedOpeningId(null);
            }}
            onSelectOpening={(id) => {
              setSelectedOpeningId(id);
              if (id !== null) setSelectedWallId(null);
            }}
            onUndo={undoGeometryChange}
            onWallsChange={(walls) => commitGeometry({ ...geometry, walls })}
            undoDisabled={geometryHistory.length === 0}
          />
        </div>
        <ThreePreview
          doors={geometry.doors}
          pixelsPerMeter={geometry.scale_pixels_per_meter}
          selectedWallId={selectedWallId}
          selectedOpeningId={selectedOpeningId}
          walls={geometry.walls}
          windows={geometry.windows}
          showRoof={showRoof}
          onShowRoofChange={setShowRoof}
          roofType={roofType}
          onRoofTypeChange={setRoofType}
          stories={stories}
          onStoriesChange={setStories}
        />
      </section>
    </main>
  );
}
