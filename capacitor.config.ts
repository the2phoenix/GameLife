import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'dev.arnesh.gamelife',
  appName: 'Vyuha',
  webDir: 'apps/web/dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#05070D',
      overlaysWebView: false,
    },
  },
};

export default config;
