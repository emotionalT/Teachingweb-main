"use client";

/**
 * submissions.ts
 * - 负责：本地提交状态（draft/submitted）、草稿文本、提交版本历史
 * - 文件存储：IndexedDB（避免 localStorage 容量爆炸）
 */

export type LocalStatus = "none" | "draft" | "submitted";

const statusKey = (taskId: string) => `student_submission_status_${taskId}`;
const draftTextKey = (taskId: string) => `student_submission_draft_${taskId}`;
const versionsKey = (taskId: string) => `student_submission_versions_${taskId}`;

/** ============= status ============= */
export function getLocalStatus(taskId: string): LocalStatus {
  if (typeof window === "undefined") return "none";
  const v = window.localStorage.getItem(statusKey(taskId));
  if (v === "draft" || v === "submitted") return v;
  return "none";
}

export function setLocalStatus(taskId: string, status: LocalStatus) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(statusKey(taskId), status);
}

export function clearLocalStatus(taskId: string) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(statusKey(taskId));
}

/** ============= draft text ============= */
export function getSubmissionTextLocal(taskId: string): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(draftTextKey(taskId)) ?? "";
}

export function setSubmissionTextLocal(taskId: string, text: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(draftTextKey(taskId), text);
}

export function clearSubmissionTextLocal(taskId: string) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(draftTextKey(taskId));
}

/** ============= versions & files ============= */
export type SubmissionFileMeta = {
  fileId: string; // IndexedDB key
  name: string;
  type: string;
  size: number;
};

export type SubmissionVersion = {
  versionId: string;
  createdAt: number;
  kind: "draft" | "submitted";
  text: string;
  files: SubmissionFileMeta[];
};

export function listSubmissionVersions(taskId: string): SubmissionVersion[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(versionsKey(taskId));
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .map((v: any) => ({
        versionId: typeof v?.versionId === "string" ? v.versionId : crypto.randomUUID(),
        createdAt: typeof v?.createdAt === "number" ? v.createdAt : Date.now(),
        kind: (v?.kind === "submitted" ? "submitted" : "draft") as "draft" | "submitted",
        text: typeof v?.text === "string" ? v.text : "",
        files: Array.isArray(v?.files)
          ? v.files.map((f: any) => ({
              fileId: typeof f?.fileId === "string" ? f.fileId : crypto.randomUUID(),
              name: typeof f?.name === "string" ? f.name : "file",
              type: typeof f?.type === "string" ? f.type : "",
              size: typeof f?.size === "number" ? f.size : 0,
            }))
          : [],
      }))
      .slice(-50);
  } catch {
    return [];
  }
}

export function addSubmissionVersion(taskId: string, version: SubmissionVersion) {
  if (typeof window === "undefined") return;
  const cur = listSubmissionVersions(taskId);
  const next = [...cur, version].slice(-50);
  window.localStorage.setItem(versionsKey(taskId), JSON.stringify(next));
}

export function clearSubmissionVersions(taskId: string) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(versionsKey(taskId));
}

/** -------- IndexedDB file store -------- */
const DB_NAME = "student_submissions_db";
const STORE = "files";
const DB_VERSION = 1;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveFileBlob(fileId: string, blob: Blob) {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, fileId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadFileBlob(fileId: string): Promise<Blob | null> {
  const db = await openDB();
  const blob = await new Promise<Blob | null>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(fileId);
    req.onsuccess = () => resolve((req.result as Blob) ?? null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return blob;
}

export async function deleteFileBlob(fileId: string) {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(fileId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
