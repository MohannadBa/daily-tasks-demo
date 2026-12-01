import type { AttachmentDto } from '@/types';
import { api } from './api';
import { storeUploadedBlob } from './mock/api';

// Mirrors packages/config (kept local so the browser bundle stays free of zod/server code).
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

/**
 * Image types shown as in-app thumbnails (server issues inline URLs only for these + PDF; HEIC is
 * not renderable in most browsers, so it stays a download).
 */
export const IMAGE_PREVIEW_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  pdf: 'application/pdf',
  txt: 'text/plain',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
export const ALLOWED_EXTENSIONS = Object.keys(MIME_BY_EXT);

export function mimeFor(fileName: string): string | null {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  return MIME_BY_EXT[ext] ?? null;
}

export function validateFile(f: { name: string; size: number }): string | null {
  if (!mimeFor(f.name)) return `"${f.name}" is not an allowed file type`;
  if (f.size > MAX_FILE_BYTES) return `"${f.name}" is larger than 25 MB`;
  if (f.size === 0) return `"${f.name}" is empty`;
  return null;
}

/** Per-file upload progress (0..1) keyed by file index. */
export type UploadProgress = (fileIndex: number, fraction: number) => void;

/** Demo: the "upload" stays in this browser (simulated progress, file kept in memory only). */
function putWithProgress(url: string, _headers: Record<string, string>, body: Blob, onProgress: (f: number) => void): Promise<void> {
  const id = url.replace('demo-upload:', '');
  return new Promise((resolve) => {
    let p = 0;
    const timer = setInterval(() => {
      p = Math.min(1, p + 0.25);
      onProgress(p);
      if (p >= 1) {
        clearInterval(timer);
        storeUploadedBlob(id, body);
        resolve();
      }
    }, 120);
  });
}

/**
 * Uploads files for a task: request a pre-signed URL (type + size are signed), PUT straight to
 * private S3 with progress, then confirm (the API verifies the object). Returns confirmed attachments.
 */
export async function uploadFiles(taskId: string, files: File[], onProgress?: UploadProgress): Promise<AttachmentDto[]> {
  const out: AttachmentDto[] = [];
  for (const [i, f] of files.entries()) {
    // Normalise content type from the extension (browsers sometimes send "" or vendor types).
    const type = mimeFor(f.name)!;
    const { attachmentId, uploadUrl, headers } = await api.tasks.requestUpload(taskId, { fileName: f.name, contentType: type, sizeBytes: f.size });
    await putWithProgress(uploadUrl, headers, f, (p) => onProgress?.(i, p));
    onProgress?.(i, 1);
    out.push(await api.attachments.confirm(attachmentId));
  }
  return out;
}

/** Manual Documents Center upload: pre-signed PUT, then HeadObject-verified confirm. */
export async function uploadDocument(
  projectId: string,
  f: File,
  meta: { title: string; description?: string | null; categoryId: string; visibility: 'PROJECT_MEMBERS' | 'MANAGERS_ONLY' },
  onProgress?: (fraction: number) => void,
) {
  const type = mimeFor(f.name);
  if (!type) throw new Error('File type is not allowed');
  const { documentId, uploadUrl, headers } = await api.documents.requestUpload(projectId, { ...meta, fileName: f.name, contentType: type, sizeBytes: f.size });
  await putWithProgress(uploadUrl, headers, f, (p) => onProgress?.(p));
  return api.documents.confirm(documentId);
}

/** Opens a short-lived pre-signed URL (issued only after the server's visibility check). */
export async function openDocument(id: string) {
  const { url } = await api.documents.downloadUrl(id);
  window.open(url, '_blank');
}

export async function openReport(id: string) {
  const { url } = await api.reports.downloadUrl(id);
  window.open(url, '_blank');
}

export async function openAttachment(id: string) {
  const { url } = await api.attachments.downloadUrl(id);
  window.open(url, '_blank');
}
