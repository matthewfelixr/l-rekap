import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

import { registerSW } from 'virtual:pwa-register'
import { APP_RELEASE } from './utils/ocrVersion.js'

console.info('[L-Rekap] Release '+APP_RELEASE)
// Wait for explicit user approval before reloading an in-progress form.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  let banner;
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      if (banner) return;
      banner = document.createElement('aside');
      banner.setAttribute('role', 'status');
      banner.style.cssText = 'position:fixed;bottom:12px;left:12px;right:12px;max-width:440px;margin:auto;z-index:99999;background:#003d79;color:white;padding:12px;border-radius:10px;box-shadow:0 3px 14px #0003;font:14px system-ui';
      const message = document.createElement('p');
      message.textContent = "Update L'Rekap tersedia. Simpan data dan tutup tab L'Rekap lain sebelum memperbarui.";
      const refresh = document.createElement('button');
      refresh.type = 'button';
      refresh.textContent = 'Perbarui aplikasi';
      refresh.style.cssText = 'background:white;color:#003d79;padding:8px 12px;border-radius:6px;margin-top:8px;font-weight:600';
      refresh.onclick = async () => {
        if (!window.confirm("Sudah menyimpan data dan menutup tab L'Rekap lain? Halaman akan dimuat ulang.")) return;
        refresh.disabled = true;
        try { await updateSW(true); }
        catch { refresh.disabled = false; message.textContent = 'Update gagal. Coba lagi saat koneksi tersedia.'; }
      };
      const later = document.createElement('button');
      later.type = 'button';
      later.textContent = 'Nanti';
      later.style.cssText = 'padding:8px 12px;margin-top:8px;margin-left:8px';
      // Keep an update action available after postponing, rather than hiding it permanently.
      later.onclick = () => {
        const collapsed = message.hidden;
        message.hidden = !collapsed;
        refresh.hidden = !collapsed;
        later.textContent = collapsed ? 'Nanti' : 'Update tersedia';
        banner.style.left = collapsed ? '12px' : 'auto';
        banner.style.maxWidth = collapsed ? '440px' : '180px';
      };
      banner.append(message, refresh, later);
      document.body.appendChild(banner);
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const check = () => { if (navigator.onLine) registration.update().catch(() => {}); };
      window.addEventListener('online', check);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      window.setInterval(check, 60 * 60 * 1000);
      check();
    },
    onRegisterError() { console.warn('[L-Rekap] Service worker registration failed'); }
  });
}


ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
