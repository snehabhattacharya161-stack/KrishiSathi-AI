import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export async function initNativeShell(): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: '#1B4332' });
    await StatusBar.setStyle({ style: Style.Dark });
  } catch {
    // Ignore on platforms where StatusBar plugin is unavailable
  }
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore if splash screen already hidden
  }
}
