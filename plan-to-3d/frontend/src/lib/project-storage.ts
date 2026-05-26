import { type PlanGeometry } from "@/lib/geometry";

export type StoredProject = {
  analysisMessage: string;
  fileName: string | null;
  geometry: PlanGeometry;
  stories: number;
  roofType: "flat" | "gable" | "hip";
  showRoof: boolean;
  savedAt: string;
};

export type ProjectMetadata = {
  id: string;
  name: string;
  updatedAt: string;
};

const LIST_KEY = "plan-to-3d-project-list-v1";
const DATA_PREFIX = "plan-to-3d-project-data-v1-";

export function getProjectList(): ProjectMetadata[] {
  if (typeof window === "undefined") return [];

  try {
    const rawList = window.localStorage.getItem(LIST_KEY);
    if (!rawList) {
      const defaultList: ProjectMetadata[] = [
        {
          id: "default",
          name: "Project 1",
          updatedAt: new Date().toISOString(),
        },
      ];
      window.localStorage.setItem(LIST_KEY, JSON.stringify(defaultList));
      return defaultList;
    }
    return JSON.parse(rawList) as ProjectMetadata[];
  } catch {
    return [];
  }
}

export function saveProjectList(list: ProjectMetadata[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LIST_KEY, JSON.stringify(list));
}

export function getProjectData(id: string): StoredProject | null {
  if (typeof window === "undefined") return null;

  try {
    const rawData = window.localStorage.getItem(`${DATA_PREFIX}${id}`);
    if (!rawData) return null;
    return JSON.parse(rawData) as StoredProject;
  } catch {
    return null;
  }
}

export function saveProjectData(id: string, project: Omit<StoredProject, "savedAt">) {
  if (typeof window === "undefined") return;

  const data: StoredProject = {
    ...project,
    savedAt: new Date().toISOString(),
  };
  window.localStorage.setItem(`${DATA_PREFIX}${id}`, JSON.stringify(data));
}

export function deleteProjectData(id: string) {
  if (typeof window === "undefined") return;

  window.localStorage.removeItem(`${DATA_PREFIX}${id}`);
}
