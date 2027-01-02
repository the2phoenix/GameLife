// No-op replacement for virtual:pwa-register/react when VITE_MOBILE=1 (Capacitor builds).
export function useRegisterSW() {
  return {
    needRefresh: [false, () => undefined] as const,
    offlineReady: [false, () => undefined] as const,
    updateServiceWorker: async () => undefined,
  };
}
