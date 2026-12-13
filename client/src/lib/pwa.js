// PWA Service Worker Registration

const SW_UPDATE_INTERVAL_MS = 30 * 60 * 1000;

/**
 * Register service worker for offline support in production builds only.
 */
export const registerServiceWorker = () => {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
    return;
  }

  window.addEventListener("load", () => {
    let lastChecked = Date.now();

    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        const handleVisibilityChange = () => {
          if (
            document.visibilityState === "visible" &&
            navigator.onLine &&
            Date.now() - lastChecked > SW_UPDATE_INTERVAL_MS
          ) {
            lastChecked = Date.now();
            registration.update().catch((err) => {
              console.debug("[PWA] Service Worker update check skipped:", err);
            });
          }
        };

        document.addEventListener("visibilitychange", handleVisibilityChange);
      })
      .catch((error) => {
        console.debug("[PWA] Service Worker registration failed:", error);
      });
  });
};

/**
 * Unregister service worker (for development)
 */
export const unregisterServiceWorker = () => {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.ready.then((registration) => {
      registration.unregister();
    });
  }
};

/**
 * Check if offline
 */
export const isOffline = () => {
  return !navigator.onLine;
};
