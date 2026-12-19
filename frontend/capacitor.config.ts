import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.krishisathi.ai',
  appName: 'KrishiSathi AI',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: '#1B4332',
      showSpinner: false,
    },
    StatusBar: {
      backgroundColor: '#1B4332',
      style: 'DARK',
      overlaysWebView: false,
    },
  },
};

export default config;
