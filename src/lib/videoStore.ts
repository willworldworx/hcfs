const DB_NAME = 'hcp_training_videos_v1';
const STORE_NAME = 'videos';

export interface StoredLocalVideo {
  moduleId: string;
  blob: Blob;
  filename: string;
  mimeType: string;
  updatedAt: string;
}

function openVideoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'moduleId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveLocalTrainingVideo(
  moduleId: string,
  blob: Blob,
  filename: string
): Promise<void> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({
      moduleId,
      blob,
      filename,
      mimeType: blob.type || 'video/webm',
      updatedAt: new Date().toISOString(),
    } satisfies StoredLocalVideo);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadLocalTrainingVideo(moduleId: string): Promise<StoredLocalVideo | null> {
  try {
    const db = await openVideoDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(moduleId);
      req.onsuccess = () => resolve((req.result as StoredLocalVideo | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteLocalTrainingVideo(moduleId: string): Promise<void> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(moduleId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface ParsedVideoEmbed {
  kind: 'iframe' | 'video';
  src: string;
  providerLabel: string;
}

/**
 * Validates and converts an HTTPS video link (YouTube, Vimeo, Loom, Google Drive, or direct MP4/WebM)
 * into a safe embeddable source. Rejects non-https schemes.
 */
export function parseSafeEmbedVideoUrl(rawUrl: string): ParsedVideoEmbed | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;

  const host = parsed.hostname.toLowerCase();

  // YouTube
  if (host === 'youtu.be' || host.endsWith('.youtube.com') || host === 'youtube.com') {
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.slice(1).split('/')[0];
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else {
      videoId = parsed.searchParams.get('v') || '';
    }
    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return {
        kind: 'iframe',
        src: `https://www.youtube.com/embed/${videoId}?rel=0`,
        providerLabel: 'YouTube',
      };
    }
  }

  // Vimeo
  if (host.endsWith('vimeo.com')) {
    const match = parsed.pathname.match(/\/(\d{6,14})/);
    if (match?.[1]) {
      return {
        kind: 'iframe',
        src: `https://player.vimeo.com/video/${match[1]}`,
        providerLabel: 'Vimeo',
      };
    }
  }

  // Loom
  if (host.endsWith('loom.com')) {
    const match = parsed.pathname.match(/\/(?:share|embed)\/([a-zA-Z0-9]+)/);
    if (match?.[1]) {
      return {
        kind: 'iframe',
        src: `https://www.loom.com/embed/${match[1]}`,
        providerLabel: 'Loom',
      };
    }
  }

  // Google Drive shared video link
  if (host === 'drive.google.com') {
    const match = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match?.[1]) {
      return {
        kind: 'iframe',
        src: `https://drive.google.com/file/d/${match[1]}/preview`,
        providerLabel: 'Google Drive',
      };
    }
  }

  // Direct MP4 / WebM / MOV
  return {
    kind: 'video',
    src: parsed.toString(),
    providerLabel: 'Direct Video',
  };
}
