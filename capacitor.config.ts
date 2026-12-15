import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jellyslip.game',
  appName: 'Jelly Slip',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
