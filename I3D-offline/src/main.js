import { createApi } from './local-api.js';
import * as report from './report-data.js';
import * as exporter from './exporter.js';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

const { api, version } = createApi();
window.I3D = { api, version, report, exporter, native: Capacitor.isNativePlatform() };
window.dispatchEvent(new Event('i3d-ready'));

if (Capacitor.isNativePlatform()) {
  // زر الرجوع: أغلق النافذة/الصفحة أولاً، ثم اخرج من التطبيق
  App.addListener('backButton', () => {
    const handled = typeof window.I3D_onBack === 'function' ? window.I3D_onBack() : false;
    if (!handled) App.exitApp();
  });
}
