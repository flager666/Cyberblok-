import { useEffect, useState } from 'react';

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export function getFullscreenElement(doc: Document = document): Element | null {
  const fsDoc = doc as FullscreenDocument;
  return fsDoc.fullscreenElement ?? fsDoc.webkitFullscreenElement ?? null;
}

export function isDocumentFullscreen(doc: Document = document): boolean {
  return getFullscreenElement(doc) !== null;
}

export function isFullscreenSupported(doc: Document = document): boolean {
  if (typeof doc === 'undefined') return false;
  const fsDoc = doc as FullscreenDocument;
  const rootEl = doc.documentElement as FullscreenElement | null;
  const hasApi = Boolean(rootEl?.requestFullscreen || rootEl?.webkitRequestFullscreen);
  if (!hasApi) return false;
  if (typeof fsDoc.fullscreenEnabled === 'boolean') {
    return fsDoc.fullscreenEnabled;
  }
  if (typeof fsDoc.webkitFullscreenEnabled === 'boolean') {
    return fsDoc.webkitFullscreenEnabled;
  }
  return true;
}

export async function toggleDocumentFullscreen(
  target?: HTMLElement | null
): Promise<{ active: boolean; error?: string }> {
  if (typeof document === 'undefined') {
    return { active: false, error: 'Tryb pełnoekranowy jest niedostępny w tym środowisku.' };
  }

  const fsDoc = document as FullscreenDocument;
  const el = (target ?? document.documentElement) as FullscreenElement | null;

  try {
    if (isDocumentFullscreen(document)) {
      if (fsDoc.exitFullscreen) {
        await fsDoc.exitFullscreen();
      } else if (fsDoc.webkitExitFullscreen) {
        await fsDoc.webkitExitFullscreen();
      }
      return { active: false };
    }

    if (!el || (!el.requestFullscreen && !el.webkitRequestFullscreen)) {
      return {
        active: false,
        error: 'Ta przeglądarka nie obsługuje trybu pełnoekranowego.',
      };
    }

    if (fsDoc.fullscreenEnabled === false || fsDoc.webkitFullscreenEnabled === false) {
      return {
        active: false,
        error: 'Podgląd lub ramka zablokowały pełny ekran — otwórz grę w nowej karcie.',
      };
    }

    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
    } else if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
    }
    return { active: true };
  } catch {
    return {
      active: isDocumentFullscreen(document),
      error: 'Nie udało się włączyć pełnego ekranu (otwórz grę w osobnej karcie, jeśli podgląd to blokuje).',
    };
  }
}

export function useFullscreenState(): {
  isFullscreen: boolean;
  supported: boolean;
} {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? isDocumentFullscreen(document) : false
  );
  const [supported] = useState<boolean>(() =>
    typeof document !== 'undefined' ? isFullscreenSupported(document) : false
  );

  useEffect(() => {
    const sync = () => {
      setIsFullscreen(isDocumentFullscreen(document));
    };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  return { isFullscreen, supported };
}
