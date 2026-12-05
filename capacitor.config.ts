import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.unfomo.app',
  appName: 'UNFOMO',
  webDir: 'dist',
  server: {
    url: 'https://unfomoanderiodapp-1.onrender.com',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#FAF9F6',
  },
};

export default config;
