"use client";

type PlanUploaderProps = {
  fileName: string | null;
  onFileSelect: (file: File) => void;
  onLoadSample: () => void;
};

export function PlanUploader({ fileName, onFileSelect, onLoadSample }: PlanUploaderProps) {
  return (
    <div className="upload-panel">
      <div>
        <h2>Plan source</h2>
        <p>{fileName ?? "Sample plan active"}</p>
      </div>
      <div className="upload-actions">
        <label className="primary-button">
          Upload plan
          <input
            type="file"
            accept="image/png,image/jpeg,application/pdf"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onFileSelect(file);
            }}
          />
        </label>
        <button type="button" className="secondary-button" onClick={onLoadSample}>
          Sample plan
        </button>
      </div>
    </div>
  );
}
