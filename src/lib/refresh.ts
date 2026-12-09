/** Browser-only refresh bus — pages reload data when shell Refresh is clicked. */

export const BACKOFFICE_REFRESH_EVENT = "backoffice:refresh";

export function emitBackofficeRefresh() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(BACKOFFICE_REFRESH_EVENT));
}

export function onBackofficeRefresh(handler: () => void) {
  if (typeof window === "undefined") {
    return () => undefined;
  }
  window.addEventListener(BACKOFFICE_REFRESH_EVENT, handler);
  return () => window.removeEventListener(BACKOFFICE_REFRESH_EVENT, handler);
}
