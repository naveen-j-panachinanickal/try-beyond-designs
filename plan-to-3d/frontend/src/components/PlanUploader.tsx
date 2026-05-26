"use client";

type PlanUploaderProps = {
  fileName: string | null;
  isAnalyzing: boolean;
  onFileSelect: (file: File) => void;
  onLoadSample: () => void;
  onExportProject: () => void;
  onImportProject: (file: File) => void;
  planStatus: string;
};

export function PlanUploader({
  fileName,
  isAnalyzing,
  onFileSelect,
  onLoadSample,
  onExportProject,
  onImportProject,
  planStatus,
}: PlanUploaderProps) {
  return (
    <div className="upload-panel">
      <div>
        <h2>Plan source</h2>
        <p>{isAnalyzing ? "Analyzing uploaded plan..." : planStatus}</p>
      </div>
      <div className="upload-actions">
        <label className={`primary-button ${isAnalyzing ? "is-disabled" : ""}`}>
          {isAnalyzing ? "Analyzing" : "Upload plan"}
          <input
            type="file"
            accept="image/png,image/jpeg,application/pdf"
            disabled={isAnalyzing}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onFileSelect(file);
            }}
          />
        </label>
        <button type="button" className="secondary-button" disabled={isAnalyzing} onClick={onLoadSample}>
          Sample plan
        </button>
        <label className="secondary-button" style={{ cursor: "pointer" }}>
          Import JSON
          <input
            type="file"
            accept=".json"
            style={{ display: "none" }}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onImportProject(file);
              event.target.value = "";
            }}
          />
        </label>
        <button type="button" className="secondary-button" onClick={onExportProject}>
          Export JSON
        </button>
      </div>
    </div>
  );
}
