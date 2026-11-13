import React, { useEffect } from 'react';
import './firebaseConfig.js';
import './index.css';

function loadSingleScript(src, checkFn) {
  return new Promise((resolve, reject) => {
    if (checkFn && checkFn()) { resolve(); return; }
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load ' + src)));
      setTimeout(() => { if (checkFn && checkFn()) resolve(); }, 400);
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Failed to load ' + src));
    document.head.appendChild(s);
  });
}

async function ensureFirebaseLoaded() {
  if (window.firebase && window.firebase.auth && window.firebase.database) return;
  await loadSingleScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js', () => !!window.firebase);
  await Promise.all([
    loadSingleScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-auth-compat.js', () => !!(window.firebase && window.firebase.auth)),
    loadSingleScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-database-compat.js', () => !!(window.firebase && window.firebase.database)),
  ]);
  loadSingleScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-analytics-compat.js', () => !!(window.firebase && window.firebase.analytics)).catch(() => {});
}



/* === ORBIA INLINE CORE CSS FALLBACK === */
const ORBIA_INLINE_CSS = ":root {\n  --bg: #000000;\n  --bg-elev: #0c0c0e;\n  --surface: #1c1c1e;\n  --surface2: #2c2c2e;\n  --surface3: #3a3a3c;\n  --border: rgba(255, 255, 255, 0.11);\n  --border2: rgba(255, 255, 255, 0.18);\n  --text: #ffffff;\n  --muted: #8e8e93;\n  --subtle: #636366;\n  --accent: #0a84ff;\n  --accent-glow: rgba(10, 132, 255, 0.25);\n  --ok: #30d158;\n  --warn: #ff9f0a;\n  --danger: #ff453a;\n  --purple: #af52de;\n  --out: linear-gradient(180deg, #1d8eff 0%, #007aff 100%);\n  --in: #26252a;\n  --in-text: #ffffff;\n  --in-border: rgba(255, 255, 255, 0.08);\n  --chat-bg: #000000;\n  --nav-glass: rgba(18, 18, 22, 0.86);\n  --fn: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Plus Jakarta Sans', system-ui, sans-serif;\n  --ease: cubic-bezier(0.22, 1, 0.36, 1);\n  --spring: cubic-bezier(0.32, 0.72, 0, 1);\n  --ST: env(safe-area-inset-top, 0px);\n  --SB: env(safe-area-inset-bottom, 0px);\n}\n\n[data-theme=\"light\"] {\n  --bg: #f2f2f7;\n  --bg-elev: #ffffff;\n  --surface: #ffffff;\n  --surface2: #e5e5ea;\n  --surface3: #d1d1d6;\n  --border: rgba(60, 60, 67, 0.13);\n  --border2: rgba(60, 60, 67, 0.22);\n  --text: #000000;\n  --muted: #6c6c70;\n  --subtle: #aeaeb2;\n  --accent: #007aff;\n  --accent-glow: rgba(0, 122, 255, 0.20);\n  --ok: #34c759;\n  --warn: #ff9500;\n  --danger: #ff3b30;\n  --purple: #af52de;\n  --out: linear-gradient(180deg, #1d8eff 0%, #007aff 100%);\n  --in: #e9e9eb;\n  --in-text: #000000;\n  --in-border: rgba(0, 0, 0, 0.06);\n  --chat-bg: #ffffff;\n  --nav-glass: rgba(249, 249, 251, 0.90);\n}\n\n*, *::before, *::after {\n  box-sizing: border-box;\n  margin: 0;\n  padding: 0;\n  -webkit-tap-highlight-color: transparent;\n}\n\n[hidden] {\n  display: none !important;\n}\n\nhtml, body, #root, .cognito-react-shell {\n  width: 100%;\n  height: 100%;\n  height: 100dvh;\n  overflow: hidden;\n  background: var(--bg);\n  color: var(--text);\n  font-family: var(--fn);\n  font-size: 16px;\n  line-height: 1.4;\n  -webkit-font-smoothing: antialiased;\n  -moz-osx-font-smoothing: grayscale;\n  user-select: none;\n}\n\ninput, textarea, [contenteditable] {\n  user-select: text !important;\n  -webkit-user-select: text !important;\n  font-family: var(--fn);\n  color: var(--text);\n}\n\nbutton {\n  font-family: var(--fn);\n  cursor: pointer;\n  border: none;\n  background: none;\n  color: inherit;\n  transition: transform 0.16s var(--ease), opacity 0.16s var(--ease), background-color 0.18s var(--ease), box-shadow 0.18s var(--ease);\n}\nbutton:active:not(:disabled) {\n  transform: scale(0.96);\n}\nbutton:disabled {\n  opacity: 0.5;\n  cursor: not-allowed;\n}\n\nsvg.ic {\n  width: 20px;\n  height: 20px;\n  stroke: currentColor;\n  fill: none;\n  stroke-width: 2;\n  stroke-linecap: round;\n  stroke-linejoin: round;\n  flex-shrink: 0;\n  display: block;\n}\n\n.mark {\n  width: 68px;\n  height: 68px;\n  object-fit: contain;\n  display: block;\n  border-radius: 18px;\n  flex-shrink: 0;\n}\n\n.scroll {\n  flex: 1;\n  overflow-y: auto;\n  overflow-x: hidden;\n  -webkit-overflow-scrolling: touch;\n}\n\n::-webkit-scrollbar { width: 5px; height: 5px; }\n::-webkit-scrollbar-track { background: transparent; }\n::-webkit-scrollbar-thumb { background: var(--border2); border-radius: 99px; }\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 BOOT & AUTH SCREEN (#boot, #auth, #auth-box) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\n#boot {\n  position: fixed;\n  inset: 0;\n  z-index: 300;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  background: var(--bg);\n}\n#boot .mark {\n  width: 78px;\n  height: 78px;\n  animation: bootPulse 1.4s infinite ease-in-out;\n}\n@keyframes bootPulse {\n  0%, 100% { transform: scale(1); opacity: 0.92; }\n  50% { transform: scale(1.06); opacity: 1; }\n}\n\n#auth {\n  position: fixed;\n  inset: 0;\n  z-index: 200;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  padding: 20px;\n  overflow-y: auto;\n  background:\n    radial-gradient(circle at 50% 0%, rgba(10, 132, 255, 0.18), transparent 58%),\n    radial-gradient(circle at 85% 90%, rgba(175, 82, 222, 0.14), transparent 55%),\n    var(--bg);\n}\n\n#auth-box {\n  width: 100%;\n  max-width: 410px;\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: 28px;\n  padding: 32px 26px 26px;\n  box-shadow: 0 24px 68px rgba(0, 0, 0, 0.35);\n  backdrop-filter: blur(24px);\n  -webkit-backdrop-filter: blur(24px);\n  animation: authCardIn 0.28s var(--ease);\n}\n[data-theme=\"light\"] #auth-box {\n  background: rgba(255, 255, 255, 0.95);\n  box-shadow: 0 20px 56px rgba(0, 0, 0, 0.10);\n}\n@keyframes authCardIn {\n  from { opacity: 0; transform: translateY(10px) scale(0.98); }\n  to { opacity: 1; transform: none; }\n}\n\n.auth-brand {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  text-align: center;\n  gap: 6px;\n  margin-bottom: 22px;\n}\n.auth-brand .mark {\n  width: 72px;\n  height: 72px;\n  margin-bottom: 4px;\n  filter: drop-shadow(0 8px 20px var(--accent-glow));\n}\n.auth-brand h1 {\n  font-size: 1.85rem;\n  font-weight: 800;\n  letter-spacing: -0.03em;\n  color: var(--text);\n  margin: 0;\n}\n.auth-brand p {\n  font-size: 0.86rem;\n  color: var(--muted);\n  margin: 0;\n}\n\n.auth-tabs {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  background: var(--surface2);\n  padding: 3px;\n  border-radius: 13px;\n  margin-bottom: 20px;\n  gap: 4px;\n}\n.auth-tabs button {\n  height: 38px;\n  border-radius: 10px;\n  font-size: 0.88rem;\n  font-weight: 600;\n  color: var(--muted);\n  text-align: center;\n}\n.auth-tabs button.on {\n  background: var(--surface);\n  color: var(--text);\n  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);\n}\n\n.panel {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n}\n\n.inp-wrap {\n  position: relative;\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  background: var(--surface2);\n  border: 1px solid var(--border);\n  border-radius: 14px;\n  padding: 0 14px;\n  height: 48px;\n  transition: border-color 0.2s var(--ease), box-shadow 0.2s var(--ease), background 0.2s var(--ease);\n}\n.inp-wrap:focus-within {\n  border-color: var(--accent);\n  background: var(--surface);\n  box-shadow: 0 0 0 3px var(--accent-glow);\n}\n.inp-wrap .ic {\n  width: 18px;\n  height: 18px;\n  color: var(--muted);\n}\n.inp-wrap input {\n  flex: 1;\n  min-width: 0;\n  height: 100%;\n  border: none;\n  outline: none;\n  background: transparent;\n  color: var(--text);\n  font-size: 0.95rem;\n}\n.inp-wrap input::placeholder {\n  color: var(--muted);\n}\n.pw-eye {\n  width: 32px;\n  height: 32px;\n  border-radius: 8px;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  color: var(--muted);\n}\n.pw-eye:hover {\n  color: var(--text);\n}\n\n.status {\n  font-size: 0.83rem;\n  font-weight: 500;\n  line-height: 1.35;\n  margin: 0;\n  text-align: center;\n}\n.status:empty {\n  display: none;\n}\n.status.bad {\n  color: var(--danger);\n  background: rgba(255, 69, 58, 0.12);\n  border: 1px solid rgba(255, 69, 58, 0.28);\n  padding: 10px 13px;\n  border-radius: 12px;\n}\n.status.ok {\n  color: var(--ok);\n  background: rgba(48, 209, 88, 0.12);\n  border: 1px solid rgba(48, 209, 88, 0.28);\n  padding: 10px 13px;\n  border-radius: 12px;\n}\n\n.btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 8px;\n  height: 46px;\n  padding: 0 18px;\n  border-radius: 14px;\n  font-size: 0.95rem;\n  font-weight: 600;\n  background: var(--surface2);\n  color: var(--text);\n  border: 1px solid var(--border);\n}\n.btn.primary {\n  background: linear-gradient(180deg, #1d8eff 0%, #007aff 100%);\n  color: #ffffff;\n  border: none;\n  box-shadow: 0 6px 18px var(--accent-glow);\n}\n.btn.warn {\n  background: rgba(255, 69, 58, 0.14);\n  color: var(--danger);\n  border: 1px solid rgba(255, 69, 58, 0.28);\n}\n\n.link {\n  color: var(--accent);\n  font-size: 0.86rem;\n  font-weight: 600;\n  padding: 4px 2px;\n}\n.link:hover {\n  text-decoration: underline;\n}\n.alt {\n  font-size: 0.85rem;\n  color: var(--muted);\n  text-align: center;\n  margin-top: 4px;\n}\n\n.icon {\n  width: 36px;\n  height: 36px;\n  border-radius: 50%;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  color: var(--text);\n  background: var(--surface2);\n  border: 0.5px solid var(--border);\n}\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 MAIN APPLICATION SHELL (#app, #side, #nav, #chat) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\n#app {\n  position: fixed;\n  inset: 0;\n  display: flex;\n  flex-direction: column;\n  background: var(--bg);\n  overflow: hidden;\n}\n\n#side {\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n  background: var(--bg);\n  padding-bottom: calc(62px + var(--SB));\n}\n\n.page {\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n  background: var(--bg);\n  animation: pageFadeIn 0.22s var(--ease);\n}\n@keyframes pageFadeIn {\n  from { opacity: 0; transform: translateY(4px); }\n  to { opacity: 1; transform: none; }\n}\n\n.pad {\n  padding: 0 16px;\n}\n\n/* Bottom Navigation Bar (#nav) */\n#nav {\n  position: fixed;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  height: calc(62px + var(--SB));\n  padding-bottom: var(--SB);\n  background: var(--nav-glass);\n  backdrop-filter: blur(24px);\n  -webkit-backdrop-filter: blur(24px);\n  border-top: 0.5px solid var(--border);\n  display: flex;\n  align-items: stretch;\n  z-index: 40;\n}\n.tab {\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  gap: 3px;\n  color: var(--muted);\n  font-size: 0.68rem;\n  font-weight: 600;\n  position: relative;\n}\n.tab.on {\n  color: var(--accent);\n}\n.tab-ic-wrap {\n  position: relative;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n}\n.tab-ic-wrap .ic {\n  width: 22px;\n  height: 22px;\n}\n.tab-lbl {\n  font-size: 0.68rem;\n  font-weight: 600;\n  line-height: 1.1;\n}\n.tbadge {\n  position: absolute;\n  top: -5px;\n  right: -10px;\n  min-width: 17px;\n  height: 17px;\n  border-radius: 99px;\n  background: var(--danger);\n  color: #ffffff;\n  font-size: 0.64rem;\n  font-weight: 700;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  padding: 0 4px;\n}\n\n/* Mobile View Switching between List and Chat */\n@media (max-width: 859px) {\n  #app[data-view=\"list\"] #chat {\n    display: none !important;\n  }\n  #app[data-view=\"chat\"] #chat {\n    position: fixed;\n    inset: 0;\n    z-index: 55;\n    display: flex;\n    flex-direction: column;\n    background: var(--chat-bg);\n    animation: chatSlideIn 0.26s var(--spring);\n  }\n}\n@keyframes chatSlideIn {\n  from { transform: translateX(100%); }\n  to { transform: translateX(0); }\n}\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 iOS 26 HEADER, SEARCH & FILTER PILLS \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\n.imsg-top-utility {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: calc(var(--ST) + 10px) 16px 4px;\n  flex-shrink: 0;\n  gap: 8px;\n}\n.imsg-edit-link {\n  color: var(--accent);\n  font-size: 0.94rem;\n  font-weight: 600;\n  padding: 6px 13px;\n  border-radius: 99px;\n  background: var(--surface);\n  border: 0.5px solid var(--border);\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n}\n.imsg-compose-btn {\n  width: 36px;\n  height: 36px;\n  border-radius: 50%;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  color: var(--accent);\n  background: var(--surface);\n  border: 0.5px solid var(--border);\n}\n.imsg-large-title-bar {\n  padding: 2px 16px 10px;\n  flex-shrink: 0;\n}\n.imsg-large-title-bar h1 {\n  font-size: 2rem;\n  font-weight: 800;\n  letter-spacing: -0.03em;\n  color: var(--text);\n  margin: 0;\n}\n\n.imsg-search-bar {\n  margin: 0 16px 10px;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  background: var(--surface2);\n  border: 0.5px solid var(--border);\n  border-radius: 12px;\n  padding: 0 12px;\n  height: 40px;\n  flex-shrink: 0;\n  transition: border-color 0.2s var(--ease), box-shadow 0.2s var(--ease);\n}\n.imsg-search-bar:focus-within {\n  border-color: var(--accent);\n  box-shadow: 0 0 0 3px var(--accent-glow);\n}\n.imsg-search-bar .search-ic {\n  width: 16px;\n  height: 16px;\n  color: var(--muted);\n}\n.imsg-search-bar input {\n  flex: 1;\n  min-width: 0;\n  background: transparent;\n  border: none;\n  outline: none;\n  font-size: 0.94rem;\n  color: var(--text);\n}\n.imsg-search-bar input::placeholder {\n  color: var(--muted);\n}\n.ios26-clear {\n  width: 19px;\n  height: 19px;\n  border-radius: 50%;\n  background: var(--muted);\n  color: var(--bg);\n  font-size: 0.68rem;\n  font-weight: 700;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  flex-shrink: 0;\n}\n\n.imsg-filter-pills {\n  display: flex;\n  gap: 8px;\n  padding: 0 16px 10px;\n  flex-shrink: 0;\n}\n.cognito-pill-chip {\n  flex: 1;\n  height: 33px;\n  border-radius: 99px;\n  background: var(--surface2);\n  color: var(--muted);\n  font-size: 0.84rem;\n  font-weight: 600;\n  text-align: center;\n}\n.cognito-pill-chip.on {\n  background: var(--accent);\n  color: #ffffff;\n}\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 PAGE 3: SEARCH PEOPLE & GROUPS + RIGHT-SIDE NFC SCAN BUTTON (#v-search) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\n.search-only-page-wrap {\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n  padding-top: calc(var(--ST) + 14px);\n}\n.search-bar-with-nfc {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  padding: 0 16px 12px;\n  flex-shrink: 0;\n}\n.search-bar-with-nfc .search-only-bar {\n  margin: 0;\n  flex: 1;\n  min-width: 0;\n  height: 42px;\n}\n.search-nfc-scan-btn {\n  height: 42px;\n  padding: 0 15px;\n  border-radius: 12px;\n  background: linear-gradient(135deg, #0a84ff 0%, #5e5ce6 100%);\n  color: #ffffff;\n  font-size: 0.86rem;\n  font-weight: 600;\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  flex-shrink: 0;\n  box-shadow: 0 4px 14px var(--accent-glow);\n}\n.search-nfc-scan-btn:hover {\n  box-shadow: 0 6px 18px var(--accent-glow);\n}\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 AVATARS, BADGES & LIST ROWS (.row.imsg-row) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\n.avw {\n  width: var(--s, 48px);\n  height: var(--s, 48px);\n  position: relative;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  border-radius: 50%;\n  flex-shrink: 0;\n}\n.avw .av, .grey-letter-av .av {\n  width: 100%;\n  height: 100%;\n  border-radius: 50%;\n  background: #8e8e93;\n  color: #ffffff;\n  font-weight: 700;\n  font-size: calc(var(--s, 48px) * 0.40);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  overflow: hidden;\n  border: 0.5px solid rgba(255, 255, 255, 0.16);\n  letter-spacing: -0.02em;\n}\n.avw .av img {\n  width: 100%;\n  height: 100%;\n  object-fit: cover;\n  border-radius: 50%;\n}\n\n.vbadge {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 15px;\n  height: 15px;\n  margin-left: 3px;\n  vertical-align: middle;\n  flex-shrink: 0;\n}\n.vbadge .ic {\n  width: 15px;\n  height: 15px;\n}\n\n.row.imsg-row {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  padding: 10px 16px;\n  cursor: pointer;\n  position: relative;\n  border-bottom: 0.5px solid var(--border);\n  transition: background-color 0.18s var(--ease), box-shadow 0.25s var(--ease);\n}\n.row.imsg-row:hover {\n  background: rgba(128, 128, 128, 0.08);\n}\n.row.imsg-row.active {\n  background: rgba(10, 132, 255, 0.14);\n}\n.row.imsg-row.row-msg-ring {\n  animation: rowMsgRingPulse 1.35s var(--ease);\n}\n@keyframes rowMsgRingPulse {\n  0% { background: rgba(10, 132, 255, 0.28); box-shadow: inset 0 0 0 1.5px rgba(10, 132, 255, 0.55); }\n  100% { background: transparent; box-shadow: inset 0 0 0 0 rgba(10, 132, 255, 0); }\n}\n\n.imsg-row-del-circle {\n  width: 24px;\n  height: 24px;\n  border-radius: 50%;\n  background: var(--danger);\n  color: #ffffff;\n  font-size: 16px;\n  font-weight: 800;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  flex-shrink: 0;\n}\n\n.rbody {\n  flex: 1;\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n.rtop {\n  display: flex;\n  align-items: baseline;\n  justify-content: space-between;\n  gap: 8px;\n}\n.rname {\n  font-size: 0.98rem;\n  font-weight: 600;\n  color: var(--text);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  display: inline-flex;\n  align-items: center;\n  gap: 3px;\n}\n.rtime {\n  font-size: 0.78rem;\n  color: var(--muted);\n  flex-shrink: 0;\n}\n.rbot {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n.rprev {\n  font-size: 0.86rem;\n  color: var(--muted);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  flex: 1;\n}\n.row.imsg-row.unread .rprev {\n  color: var(--text);\n  font-weight: 500;\n}\n.r-indicators {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  color: var(--muted);\n  flex-shrink: 0;\n}\n.r-indicators .ic {\n  width: 13px;\n  height: 13px;\n}\n.imsg-unread-dot {\n  width: 10px;\n  height: 10px;\n  border-radius: 50%;\n  background: var(--accent);\n  flex-shrink: 0;\n}\n\n.sec {\n  font-size: 0.74rem;\n  font-weight: 700;\n  text-transform: uppercase;\n  letter-spacing: 0.05em;\n  color: var(--muted);\n  padding: 10px 4px 6px;\n}\n.pbtn {\n  height: 32px;\n  padding: 0 14px;\n  border-radius: 99px;\n  background: var(--accent);\n  color: #ffffff;\n  font-size: 0.8rem;\n  font-weight: 600;\n  flex-shrink: 0;\n}\n.pbtn.line {\n  background: var(--surface2);\n  color: var(--text);\n  border: 0.5px solid var(--border);\n}\n.pbtn.warn-pill {\n  background: rgba(255, 69, 58, 0.14);\n  color: var(--danger);\n}\n\n.empty {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  text-align: center;\n  gap: 6px;\n  padding: 40px 20px;\n  color: var(--muted);\n  font-size: 0.88rem;\n}\n.empty strong {\n  color: var(--text);\n  font-size: 0.98rem;\n}\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 PAGE 4: CLEAN MONOCHROME SETTINGS (#v-profile \u2014 Centered Profile Hero!) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\n.pf-top-theme-pill {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  height: 34px;\n  padding: 0 13px;\n  border-radius: 99px;\n  background: var(--surface);\n  border: 0.5px solid var(--border);\n  color: var(--text);\n  font-size: 0.82rem;\n  font-weight: 600;\n}\n.pf-minimal-hero {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  text-align: center;\n  gap: 10px;\n  background: var(--surface);\n  border: 0.5px solid var(--border);\n  border-radius: 22px;\n  padding: 22px 18px 18px;\n  margin-bottom: 18px;\n}\n.avbtn {\n  position: relative;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  border-radius: 50%;\n  flex-shrink: 0;\n}\n.avbtn .cam {\n  position: absolute;\n  bottom: 0;\n  right: 0;\n  width: 28px;\n  height: 28px;\n  border-radius: 50%;\n  background: var(--surface2);\n  border: 1px solid var(--border);\n  color: var(--text);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}\n.avbtn .cam .ic {\n  width: 14px;\n  height: 14px;\n}\n.pf-minimal-meta {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  text-align: center;\n  min-width: 0;\n}\n.pf-name-big {\n  font-size: 1.25rem;\n  font-weight: 700;\n  color: var(--text);\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 4px;\n}\n.pf-hero-un {\n  font-size: 0.88rem;\n  color: var(--muted);\n  margin-top: 2px;\n}\n.pf-minimal-links {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  gap: 14px;\n  margin-top: 6px;\n}\n.pf-sec-title {\n  font-size: 0.72rem;\n  font-weight: 700;\n  letter-spacing: 0.05em;\n  color: var(--muted);\n  padding: 0 12px 6px;\n  margin-top: 14px;\n}\n.group.pf-mono-group {\n  background: var(--surface);\n  border: 0.5px solid var(--border);\n  border-radius: 16px;\n  overflow: hidden;\n  margin-bottom: 14px;\n}\n.field, .row-btn, .toggle {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  padding: 13px 16px;\n  width: 100%;\n  text-align: left;\n  border-bottom: 0.5px solid var(--border);\n  font-size: 0.94rem;\n  color: var(--text);\n}\n.group.pf-mono-group > *:last-child {\n  border-bottom: none;\n}\n.pf-mono-lbl {\n  font-weight: 500;\n  color: var(--text);\n}\n.field input {\n  flex: 1;\n  min-width: 0;\n  border: none;\n  outline: none;\n  background: transparent;\n  color: var(--text);\n  font-size: 0.94rem;\n  text-align: right;\n}\n.field .val {\n  color: var(--muted);\n  font-size: 0.9rem;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n.row-btn.danger {\n  color: var(--danger);\n}\n.toggle span {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n.toggle small {\n  font-size: 0.75rem;\n  color: var(--muted);\n  font-weight: 400;\n}\n.toggle input[type=\"checkbox\"] {\n  display: none;\n}\n.toggle i {\n  width: 46px;\n  height: 28px;\n  border-radius: 99px;\n  background: var(--surface3);\n  position: relative;\n  flex-shrink: 0;\n  transition: background 0.2s var(--ease);\n  cursor: pointer;\n}\n.toggle i::after {\n  content: '';\n  position: absolute;\n  top: 2px;\n  left: 2px;\n  width: 24px;\n  height: 24px;\n  border-radius: 50%;\n  background: #ffffff;\n  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.25);\n  transition: transform 0.2s var(--spring);\n}\n.toggle input:checked + i {\n  background: var(--ok);\n}\n.toggle input:checked + i::after {\n  transform: translateX(18px);\n}\n.settings-version-footer {\n  text-align: center;\n  font-size: 0.76rem;\n  color: var(--muted);\n  padding: 18px 0 8px;\n}\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 CONVERSATION VIEW (#chat, #conv, .imsg-chat-header, #msgs) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\n#chat {\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  background: var(--chat-bg);\n  overflow: hidden;\n  position: relative;\n}\n#chat-empty {\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  gap: 10px;\n  color: var(--muted);\n  text-align: center;\n  padding: 24px;\n}\n#chat-empty strong {\n  font-size: 1.25rem;\n  color: var(--text);\n}\n\n#conv {\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n  position: relative;\n  height: 100%;\n}\n\n/* Translucent Hover-Style Chat Header: Profile Pill Centered, Call & Video Aligned Right! */\n.imsg-chat-header.hover-glass-hdr {\n  position: absolute;\n  top: 0;\n  left: 0;\n  right: 0;\n  z-index: 20;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  min-height: calc(var(--ST) + 74px);\n  padding: calc(var(--ST) + 8px) 14px 14px;\n  background: linear-gradient(\n    180deg,\n    rgba(20, 20, 24, 0.72) 0%,\n    rgba(20, 20, 24, 0.32) 66%,\n    rgba(20, 20, 24, 0.0) 100%\n  );\n  backdrop-filter: blur(16px) saturate(160%);\n  -webkit-backdrop-filter: blur(16px) saturate(160%);\n  border-bottom: none;\n  pointer-events: none;\n}\n[data-theme=\"light\"] .imsg-chat-header.hover-glass-hdr {\n  background: linear-gradient(\n    180deg,\n    rgba(255, 255, 255, 0.76) 0%,\n    rgba(255, 255, 255, 0.36) 66%,\n    rgba(255, 255, 255, 0.0) 100%\n  );\n}\n.imsg-chat-header.hover-glass-hdr > * {\n  pointer-events: auto;\n}\n\n.imsg-back-btn, .imsg-hdr-btn {\n  width: 38px;\n  height: 38px;\n  border-radius: 50%;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  color: var(--accent);\n  background: rgba(128, 128, 128, 0.18);\n  backdrop-filter: blur(14px);\n  -webkit-backdrop-filter: blur(14px);\n  border: 0.5px solid rgba(255, 255, 255, 0.16);\n}\n[data-theme=\"light\"] .imsg-back-btn,\n[data-theme=\"light\"] .imsg-hdr-btn {\n  background: rgba(255, 255, 255, 0.75);\n  border-color: rgba(0, 0, 0, 0.08);\n}\n\n/* Profile section shifted back to the exact horizontal center of the DM header */\n.chat-center-stack.hover-profile-pill {\n  position: absolute;\n  left: 50%;\n  top: calc(var(--ST) + 8px);\n  transform: translateX(-50%);\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  gap: 2px;\n  padding: 5px 18px 6px;\n  border-radius: 22px;\n  background: rgba(32, 32, 38, 0.52);\n  backdrop-filter: blur(18px) saturate(170%);\n  -webkit-backdrop-filter: blur(18px) saturate(170%);\n  border: 0.5px solid rgba(255, 255, 255, 0.16);\n  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.14);\n  z-index: 2;\n}\n[data-theme=\"light\"] .chat-center-stack.hover-profile-pill {\n  background: rgba(255, 255, 255, 0.68);\n  border-color: rgba(0, 0, 0, 0.08);\n}\n\n/* Call and Video Call buttons aligned to their original right-hand position in DM header */\n.chat-call-actions {\n  margin-left: auto;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  z-index: 3;\n}\n\n/* Message Receive Ring Animation on Chat Header Avatar */\n#c-av {\n  position: relative;\n  border-radius: 50%;\n  display: inline-flex;\n}\n#c-av.msg-receive-ring::before,\n#c-av.msg-receive-ring::after {\n  content: '';\n  position: absolute;\n  inset: -4px;\n  border-radius: 50%;\n  border: 2.5px solid var(--accent);\n  pointer-events: none;\n  animation: msgReceiveAvatarRing 1.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;\n}\n#c-av.msg-receive-ring::after {\n  border-color: #5ac8fa;\n  animation-delay: 0.18s;\n}\n@keyframes msgReceiveAvatarRing {\n  0% {\n    transform: scale(0.88);\n    opacity: 0.95;\n    box-shadow: 0 0 0 0 rgba(10, 132, 255, 0.55);\n  }\n  60% {\n    opacity: 0.65;\n    box-shadow: 0 0 16px 4px rgba(10, 132, 255, 0.32);\n  }\n  100% {\n    transform: scale(1.48);\n    opacity: 0;\n    box-shadow: 0 0 0 0 rgba(10, 132, 255, 0);\n  }\n}\n\n.who {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  text-align: center;\n}\n#c-name {\n  font-size: 0.8rem;\n  font-weight: 700;\n  color: var(--text);\n  display: inline-flex;\n  align-items: center;\n  gap: 3px;\n}\n#c-status {\n  font-size: 0.68rem;\n  color: var(--muted);\n}\n\n.inchat-search-bar {\n  position: relative;\n  z-index: 19;\n  margin-top: calc(var(--ST) + 84px);\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  padding: 8px 16px;\n  background: var(--surface);\n  border-bottom: 0.5px solid var(--border);\n}\n.inchat-search-bar input {\n  flex: 1;\n  border: none;\n  outline: none;\n  background: transparent;\n  color: var(--text);\n  font-size: 0.92rem;\n}\n\n#pin-bar {\n  position: relative;\n  z-index: 18;\n  margin-top: calc(var(--ST) + 84px);\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  padding: 8px 14px;\n  background: var(--surface);\n  border-bottom: 0.5px solid var(--border);\n}\n.pin-bar-line {\n  width: 3px;\n  height: 28px;\n  border-radius: 99px;\n  background: var(--accent);\n}\n.pin-bar-body {\n  flex: 1;\n  min-width: 0;\n}\n.pin-bar-lbl {\n  font-size: 0.72rem;\n  font-weight: 700;\n  color: var(--accent);\n  display: flex;\n  align-items: center;\n  gap: 4px;\n}\n.pin-bar-txt {\n  font-size: 0.84rem;\n  color: var(--text);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 MESSAGES SCROLL & CRISP WALLPAPERS (#msgs) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\n#msgs {\n  flex: 1;\n  overflow-y: auto;\n  padding: calc(var(--ST) + 92px) 16px calc(var(--SB) + 84px);\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  background-color: var(--chat-bg);\n  background-size: cover;\n  background-position: center center;\n  background-repeat: no-repeat;\n  image-rendering: -webkit-optimize-contrast;\n  image-rendering: high-quality;\n  -webkit-overflow-scrolling: touch;\n}\n\n#msgs[data-chat-bg=\"default\"] {\n  background-image: none;\n  background-color: var(--chat-bg);\n}\n\n#msgs[data-chat-bg=\"aurora-light\"] {\n  background-color: #e8e4f3;\n  background-image: var(--wp-aurora-light);\n  --out: linear-gradient(135deg, #8b5cf6 0%, #6366f1 52%, #14b8a6 100%);\n  --in: rgba(255, 255, 255, 0.92);\n  --in-text: #1e1b4b;\n  --in-border: rgba(139, 92, 246, 0.22);\n}\n\n#msgs[data-chat-bg=\"aurora-dark\"] {\n  background-color: #090418;\n  background-image: var(--wp-aurora-dark);\n  --out: linear-gradient(135deg, #7c3aed 0%, #4f46e5 54%, #06b6d4 100%);\n  --in: rgba(24, 15, 48, 0.90);\n  --in-text: #f3e8ff;\n  --in-border: rgba(167, 139, 250, 0.25);\n}\n\n/* Desktop / Laptop Widescreen Native 16:9 Wallpaper Overrides (Crisp, Zero Blur) */\n@media (min-width: 860px) {\n  #msgs[data-chat-bg=\"aurora-light\"] {\n    background-image: var(--wp-aurora-light-wide);\n    background-size: 100% 100%;\n  }\n  #msgs[data-chat-bg=\"aurora-dark\"] {\n    background-image: var(--wp-aurora-dark-wide);\n    background-size: 100% 100%;\n  }\n}\n\n#msgs[data-chat-bg=\"halloween-light\"] {\n  background-color: #fff3e2;\n  background-image: var(--wp-halloween-light);\n  --out: linear-gradient(135deg, #ea580c 0%, #f97316 55%, #9333ea 100%);\n  --in: rgba(255, 248, 238, 0.94);\n  --in-text: #2e1065;\n  --in-border: rgba(234, 88, 12, 0.24);\n}\n\n#msgs[data-chat-bg=\"halloween-dark\"] {\n  background-color: #0b0414;\n  background-image: var(--wp-halloween-dark);\n  --out: linear-gradient(135deg, #f97316 0%, #c2410c 52%, #7e22ce 100%);\n  --in: rgba(31, 14, 51, 0.90);\n  --in-text: #ffedd5;\n  --in-border: rgba(249, 115, 22, 0.28);\n}\n\n#msgs[data-chat-bg=\"cyberpunk\"] {\n  background-color: #070216;\n  background-image: var(--wp-cyberpunk);\n  --out: linear-gradient(135deg, #f43f5e 0%, #a855f7 52%, #06b6d4 100%);\n  --in: rgba(24, 9, 48, 0.90);\n  --in-text: #fae8ff;\n  --in-border: rgba(244, 63, 94, 0.28);\n}\n\n#msgs[data-chat-bg=\"ocean\"] {\n  background-color: #021024;\n  background-image: var(--wp-ocean);\n  --out: linear-gradient(135deg, #0284c7 0%, #06b6d4 54%, #10b981 100%);\n  --in: rgba(7, 30, 56, 0.90);\n  --in-text: #e0f2fe;\n  --in-border: rgba(34, 211, 238, 0.25);\n}\n\n#msgs[data-chat-bg=\"sunset\"] {\n  background-color: #1e1b4b;\n  background-image: var(--wp-sunset);\n  --out: linear-gradient(135deg, #e11d48 0%, #f97316 60%, #f59e0b 100%);\n  --in: rgba(45, 16, 44, 0.90);\n  --in-text: #ffe4e6;\n  --in-border: rgba(251, 146, 60, 0.26);\n}\n\n#msgs[data-chat-bg=\"forest\"] {\n  background-color: #021c15;\n  background-image: var(--wp-forest);\n  --out: linear-gradient(135deg, #059669 0%, #10b981 55%, #0d9488 100%);\n  --in: rgba(6, 40, 32, 0.90);\n  --in-text: #d1fae5;\n  --in-border: rgba(52, 211, 153, 0.25);\n}\n\n.day {\n  text-align: center;\n  margin: 10px 0 6px;\n}\n.day span {\n  display: inline-block;\n  font-size: 0.72rem;\n  font-weight: 600;\n  color: var(--muted);\n  background: rgba(128, 128, 128, 0.18);\n  padding: 3px 11px;\n  border-radius: 99px;\n}\n\n.m {\n  display: flex;\n  flex-direction: column;\n  max-width: 76%;\n  position: relative;\n  animation: msgIn 0.2s var(--ease);\n}\n@keyframes msgIn {\n  from { opacity: 0; transform: translateY(4px); }\n  to { opacity: 1; transform: none; }\n}\n.m.me { align-self: flex-end; align-items: flex-end; }\n.m.them { align-self: flex-start; align-items: flex-start; }\n\n/* Message Receive Ring Animation on Newly Arrived Bubble */\n.m.them.msg-just-arrived .bub {\n  animation: msgReceiveBubbleRing 1.35s cubic-bezier(0.16, 1, 0.3, 1);\n}\n@keyframes msgReceiveBubbleRing {\n  0% {\n    box-shadow: 0 0 0 0 rgba(10, 132, 255, 0.65), 0 0 18px rgba(10, 132, 255, 0.45);\n    transform: scale(0.96);\n  }\n  50% {\n    box-shadow: 0 0 0 8px rgba(10, 132, 255, 0), 0 4px 16px rgba(10, 132, 255, 0.22);\n    transform: scale(1.01);\n  }\n  100% {\n    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);\n    transform: scale(1);\n  }\n}\n\n.bub {\n  padding: 9px 14px;\n  border-radius: 20px;\n  font-size: 0.95rem;\n  line-height: 1.38;\n  word-break: break-word;\n  position: relative;\n  cursor: pointer;\n}\n.m.me .bub {\n  background: var(--out);\n  color: #ffffff;\n  border-bottom-right-radius: 6px;\n  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12);\n}\n.m.them .bub {\n  background: var(--in);\n  color: var(--in-text, var(--text));\n  border: 0.5px solid var(--in-border, transparent);\n  border-bottom-left-radius: 6px;\n  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);\n}\n\n.m.heart-only .bub {\n  background: transparent !important;\n  border: none !important;\n  box-shadow: none !important;\n  padding: 2px 4px;\n}\n.m-txt.big-heart-anim {\n  font-size: 2.7rem;\n  line-height: 1.1;\n  display: inline-block;\n  animation: bigHeartBeat 0.8s var(--spring);\n}\n@keyframes bigHeartBeat {\n  0% { transform: scale(0.5); }\n  50% { transform: scale(1.25); }\n  100% { transform: scale(1); }\n}\n\n.m-sender {\n  font-size: 0.72rem;\n  font-weight: 700;\n  color: var(--accent);\n  margin-bottom: 2px;\n}\n.m-reply-quote {\n  border-left: 2.5px solid rgba(255, 255, 255, 0.65);\n  padding-left: 8px;\n  margin-bottom: 5px;\n  font-size: 0.78rem;\n  opacity: 0.9;\n  display: flex;\n  flex-direction: column;\n}\n.m.them .m-reply-quote {\n  border-left-color: var(--accent);\n}\n\n.imsg-media-card {\n  margin-bottom: 4px;\n  border-radius: 16px;\n  overflow: hidden;\n}\n.m-img {\n  display: block;\n  max-width: 240px;\n  max-height: 290px;\n  width: auto;\n  height: auto;\n  border-radius: 16px;\n  object-fit: cover;\n  cursor: zoom-in;\n}\n\n.m-meta {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  float: right;\n  margin: 4px -2px -2px 10px;\n  font-size: 0.66rem;\n  opacity: 0.82;\n}\n.m-delivery-status.seen {\n  font-weight: 700;\n}\n\n.m-reactions-pill {\n  display: inline-flex;\n  flex-wrap: wrap;\n  gap: 4px;\n  margin-top: 4px;\n  background: var(--surface);\n  border: 0.5px solid var(--border2);\n  border-radius: 99px;\n  padding: 2px 8px;\n  font-size: 0.75rem;\n  color: var(--text);\n}\n\n/* Call & Video Call History Cards inside Chat (Aligned to Original Left/Right DM Positions, NOT Centered!) */\n.call-log-row {\n  max-width: 78%;\n  margin: 4px 0;\n}\n.m.me.call-log-row {\n  align-self: flex-end;\n  align-items: flex-end;\n}\n.m.them.call-log-row {\n  align-self: flex-start;\n  align-items: flex-start;\n}\n.ios-call-chat-card {\n  display: inline-flex;\n  align-items: center;\n  gap: 10px;\n  padding: 10px 14px;\n  border-radius: 18px;\n  background: var(--surface);\n  border: 0.5px solid var(--border2);\n  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);\n  cursor: pointer;\n}\n.m.me.call-log-row .ios-call-chat-card {\n  border-bottom-right-radius: 6px;\n}\n.m.them.call-log-row .ios-call-chat-card {\n  border-bottom-left-radius: 6px;\n}\n.ios-call-ic-badge {\n  width: 34px;\n  height: 34px;\n  border-radius: 50%;\n  background: rgba(10, 132, 255, 0.16);\n  color: var(--accent);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  flex-shrink: 0;\n}\n.ios-call-ic-badge.missed {\n  background: rgba(255, 69, 58, 0.16);\n  color: var(--danger);\n}\n.ios-call-card-body {\n  display: flex;\n  flex-direction: column;\n  font-size: 0.84rem;\n}\n.ios-call-card-body small {\n  color: var(--muted);\n  font-size: 0.73rem;\n}\n\n/* Typing Bubble */\n.imsg-typing-row {\n  align-self: flex-start;\n  margin: 4px 0;\n}\n.imsg-typing-bubble {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  background: var(--in);\n  padding: 10px 14px;\n  border-radius: 18px;\n}\n.imsg-typing-bubble span {\n  width: 6px;\n  height: 6px;\n  border-radius: 50%;\n  background: var(--muted);\n  animation: tdot 1.2s infinite ease-in-out;\n}\n.imsg-typing-bubble span:nth-child(2) { animation-delay: 0.15s; }\n.imsg-typing-bubble span:nth-child(3) { animation-delay: 0.3s; }\n@keyframes tdot {\n  0%, 60%, 100% { transform: translateY(0); opacity: 0.5; }\n  30% { transform: translateY(-4px); opacity: 1; }\n}\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 FLOATING TRANSPARENT COMPOSER BAR, CTX BAR & EMOJI POPOVER \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\n#notice, #ctx-bar {\n  position: absolute;\n  left: 14px;\n  right: 14px;\n  bottom: calc(var(--SB) + 64px);\n  z-index: 21;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px;\n  padding: 8px 14px;\n  background: rgba(28, 28, 32, 0.82);\n  backdrop-filter: blur(20px);\n  -webkit-backdrop-filter: blur(20px);\n  border: 0.5px solid var(--border2);\n  border-radius: 16px;\n  font-size: 0.84rem;\n}\n[data-theme=\"light\"] #notice,\n[data-theme=\"light\"] #ctx-bar {\n  background: rgba(255, 255, 255, 0.86);\n}\n.ctx-accent {\n  width: 3px;\n  height: 28px;\n  border-radius: 99px;\n  background: var(--accent);\n}\n.ctx-body {\n  flex: 1;\n  min-width: 0;\n}\n#ctx-title {\n  font-size: 0.74rem;\n  font-weight: 700;\n  color: var(--accent);\n}\n#ctx-text {\n  font-size: 0.82rem;\n  color: var(--muted);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n/* Restored Floating Transparent Background Effect for the Text Composer! */\n.composer.imsg-composer,\n.composer.imsg-composer.hover-transparent-composer {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  z-index: 20;\n  display: flex;\n  align-items: flex-end;\n  gap: 10px;\n  padding: 10px 14px calc(var(--SB) + 12px);\n  background: linear-gradient(0deg, rgba(0, 0, 0, 0.24) 0%, rgba(0, 0, 0, 0.0) 100%) !important;\n  backdrop-filter: none !important;\n  -webkit-backdrop-filter: none !important;\n  border-top: none !important;\n  pointer-events: none;\n}\n[data-theme=\"light\"] .composer.imsg-composer,\n[data-theme=\"light\"] .composer.imsg-composer.hover-transparent-composer {\n  background: linear-gradient(0deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.0) 100%) !important;\n}\n.composer.imsg-composer > * {\n  pointer-events: auto;\n}\n\n.imsg-plus-btn {\n  width: 36px;\n  height: 36px;\n  border-radius: 50%;\n  background: rgba(28, 28, 32, 0.68);\n  backdrop-filter: blur(20px) saturate(180%);\n  -webkit-backdrop-filter: blur(20px) saturate(180%);\n  border: 0.5px solid rgba(255, 255, 255, 0.18);\n  color: var(--text);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  flex-shrink: 0;\n  margin-bottom: 2px;\n  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.22);\n}\n[data-theme=\"light\"] .imsg-plus-btn {\n  background: rgba(255, 255, 255, 0.76);\n  border-color: rgba(0, 0, 0, 0.10);\n  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);\n}\n\n.imsg-input-pill {\n  flex: 1;\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  background: rgba(28, 28, 32, 0.68);\n  backdrop-filter: blur(22px) saturate(180%);\n  -webkit-backdrop-filter: blur(22px) saturate(180%);\n  border: 0.5px solid rgba(255, 255, 255, 0.20);\n  border-radius: 22px;\n  padding: 6px 10px 6px 15px;\n  overflow: hidden;\n  box-shadow: 0 8px 26px rgba(0, 0, 0, 0.24);\n}\n[data-theme=\"light\"] .imsg-input-pill {\n  background: rgba(255, 255, 255, 0.78);\n  border-color: rgba(0, 0, 0, 0.10);\n  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);\n}\n\n.imsg-att-card {\n  padding: 6px 0;\n}\n.imsg-att-thumb-wrap {\n  position: relative;\n  display: inline-block;\n}\n.imsg-att-thumb-wrap img {\n  max-height: 96px;\n  border-radius: 12px;\n  display: block;\n}\n.imsg-att-remove {\n  position: absolute;\n  top: 4px;\n  right: 4px;\n  width: 22px;\n  height: 22px;\n  border-radius: 50%;\n  background: rgba(0, 0, 0, 0.72);\n  color: #fff;\n  font-size: 11px;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}\n.imsg-input-row {\n  display: flex;\n  align-items: flex-end;\n  gap: 6px;\n}\n#in {\n  flex: 1;\n  min-width: 0;\n  max-width: 100%;\n  background: transparent;\n  border: none;\n  outline: none;\n  resize: none;\n  font-size: 0.95rem;\n  line-height: 1.35;\n  max-height: 96px;\n  overflow-y: auto;\n  overflow-x: hidden;\n  word-break: break-word;\n  overflow-wrap: anywhere;\n  color: var(--text);\n  padding: 2px 0;\n}\n#in::placeholder {\n  color: var(--muted);\n}\n.imsg-emoji-btn {\n  width: 28px;\n  height: 28px;\n  border-radius: 50%;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  color: var(--muted);\n  flex-shrink: 0;\n}\n.send.imsg-send-btn {\n  width: 36px;\n  height: 36px;\n  border-radius: 50%;\n  background: var(--accent);\n  color: #ffffff;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  flex-shrink: 0;\n  margin-bottom: 2px;\n  box-shadow: 0 6px 18px var(--accent-glow);\n}\n.send.imsg-send-btn .ic {\n  width: 16px;\n  height: 16px;\n  stroke-width: 2.5;\n}\n\n.imsg-emoji-popover {\n  position: absolute;\n  bottom: calc(var(--SB) + 64px);\n  right: 14px;\n  width: min(330px, calc(100vw - 28px));\n  background: var(--surface);\n  border: 1px solid var(--border2);\n  border-radius: 22px;\n  padding: 12px;\n  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.42);\n  z-index: 35;\n}\n.em-pop-hdr {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  font-size: 0.78rem;\n  font-weight: 700;\n  color: var(--muted);\n  margin-bottom: 8px;\n}\n.em-heart-pulse-chip {\n  padding: 4px 10px;\n  border-radius: 99px;\n  background: rgba(175, 82, 222, 0.16);\n  color: #d982ff;\n  font-size: 0.75rem;\n  font-weight: 700;\n}\n.em-pop-grid {\n  display: grid;\n  grid-template-columns: repeat(8, 1fr);\n  gap: 4px;\n}\n.em-cell {\n  font-size: 1.3rem;\n  padding: 5px;\n  border-radius: 8px;\n  text-align: center;\n}\n.em-cell:hover {\n  background: var(--surface2);\n}\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 ENHANCED CHAT SETTINGS & GROUP ADMIN (#v-user-profile) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\n#v-user-profile {\n  position: fixed;\n  inset: 0;\n  z-index: 90;\n  background: var(--bg);\n  overflow-y: auto;\n  padding: 0 16px 40px;\n  animation: pageFadeIn 0.22s var(--ease);\n}\n.up-shell {\n  width: 100%;\n  max-width: 540px;\n  margin: 0 auto;\n}\n.up-topbar {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: calc(var(--ST) + 12px) 0 10px;\n  position: sticky;\n  top: 0;\n  z-index: 5;\n  background: var(--bg);\n}\n.up-topbar-title {\n  font-size: 1rem;\n  font-weight: 700;\n  color: var(--text);\n}\n.up-done-pill {\n  padding: 6px 14px;\n  border-radius: 99px;\n  background: var(--surface);\n  border: 0.5px solid var(--border);\n  color: var(--accent);\n  font-size: 0.9rem;\n  font-weight: 600;\n}\n\n.up-hero.hover-hero-card {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  text-align: center;\n  padding: 20px 20px 22px;\n  background: var(--surface);\n  border: 0.5px solid var(--border);\n  border-radius: 24px;\n  margin-bottom: 18px;\n  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.14);\n}\n.up-av-wrap {\n  padding: 4px;\n  border-radius: 50%;\n  background: linear-gradient(135deg, rgba(10, 132, 255, 0.28), rgba(175, 82, 222, 0.28));\n  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.22);\n}\n.up-name {\n  font-size: 1.5rem;\n  font-weight: 800;\n  letter-spacing: -0.02em;\n  margin-top: 12px;\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n}\n.up-un {\n  font-size: 0.88rem;\n  color: var(--muted);\n  margin-top: 2px;\n}\n\n.ios-contact-tiles {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 10px;\n  width: 100%;\n  max-width: 360px;\n  margin-top: 16px;\n}\n.ios-contact-tile {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 6px;\n  padding: 12px 8px;\n  border-radius: 16px;\n  background: var(--surface2);\n  border: 0.5px solid var(--border);\n  font-size: 0.78rem;\n  font-weight: 600;\n  color: var(--text);\n}\n.tile-ic-circle {\n  width: 36px;\n  height: 36px;\n  border-radius: 50%;\n  background: rgba(10, 132, 255, 0.14);\n  color: var(--accent);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}\n\n.up-sec-hdr {\n  font-size: 0.72rem;\n  font-weight: 700;\n  letter-spacing: 0.05em;\n  color: var(--muted);\n  padding: 0 12px 6px;\n  margin-top: 14px;\n}\n.up-card.cognito-cs-card {\n  background: var(--surface);\n  border: 0.5px solid var(--border);\n  border-radius: 18px;\n  overflow: hidden;\n  margin-bottom: 16px;\n}\n.up-wallpaper-studio {\n  padding: 14px;\n}\n.up-bg-grid {\n  display: grid;\n  grid-template-columns: repeat(4, 1fr);\n  gap: 10px;\n}\n@media (max-width: 480px) {\n  .up-bg-grid {\n    grid-template-columns: repeat(2, 1fr);\n  }\n}\n.up-bg-swatch {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 6px;\n  padding: 6px;\n  border-radius: 16px;\n  background: var(--surface2);\n  border: 2px solid transparent;\n}\n.up-bg-swatch.on {\n  border-color: var(--accent);\n  background: rgba(10, 132, 255, 0.12);\n}\n.up-bg-swatch small {\n  font-size: 0.72rem;\n  font-weight: 600;\n  color: var(--text);\n}\n.sw-preview {\n  width: 100%;\n  height: 68px;\n  border-radius: 11px;\n  background-size: cover;\n  background-position: center;\n  display: flex;\n  align-items: flex-end;\n  justify-content: flex-end;\n  padding: 6px;\n  position: relative;\n  overflow: hidden;\n  border: 0.5px solid var(--border);\n  font-size: 0.85rem;\n  font-weight: 700;\n  color: #fff;\n}\n.sw-aurora-auto { background-image: var(--wp-aurora-dark); }\n.sw-aurora-light { background-image: var(--wp-aurora-light); }\n.sw-aurora-dark { background-image: var(--wp-aurora-dark); }\n.sw-hal-light { background-image: var(--wp-halloween-light); }\n.sw-hal-dark, .sw-hal-auto { background-image: var(--wp-halloween-dark); }\n.sw-cyberpunk { background-image: var(--wp-cyberpunk); }\n.sw-ocean { background-image: var(--wp-ocean); }\n.sw-sunset { background-image: var(--wp-sunset); }\n.sw-forest { background-image: var(--wp-forest); }\n.sw-default { background: linear-gradient(145deg, #1c1c1e, #000000); }\n.sw-custom {\n  background: var(--surface3);\n  align-items: center;\n  justify-content: center;\n  font-size: 0.76rem;\n  color: var(--text);\n}\n.sw-bub-dot {\n  width: 14px;\n  height: 14px;\n  border-radius: 50%;\n  background: var(--accent);\n  border: 1.5px solid #ffffff;\n  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);\n}\n\n/* Group Admin & Member Controls inside #v-user-profile */\n.up-grp-add-bar {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  padding: 12px 14px;\n  border-bottom: 0.5px solid var(--border);\n}\n.up-grp-add-bar input {\n  flex: 1;\n  height: 38px;\n  padding: 0 12px;\n  border-radius: 10px;\n  background: var(--surface2);\n  border: 0.5px solid var(--border);\n  color: var(--text);\n  font-size: 0.88rem;\n  outline: none;\n}\n.role-badge {\n  font-size: 0.68rem;\n  font-weight: 700;\n  padding: 2px 8px;\n  border-radius: 99px;\n  background: rgba(10, 132, 255, 0.16);\n  color: var(--accent);\n  margin-left: 6px;\n}\n.role-badge.creator {\n  background: rgba(175, 82, 222, 0.18);\n  color: #d982ff;\n}\n\n.up-shared-media-grid {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 8px;\n}\n.up-shared-thumb {\n  width: 100%;\n  aspect-ratio: 1;\n  object-fit: cover;\n  border-radius: 12px;\n  cursor: pointer;\n}\n\n.up-opt-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  padding: 13px 16px;\n  width: 100%;\n  text-align: left;\n  border-bottom: 0.5px solid var(--border);\n}\n.up-card.cognito-cs-card > .up-opt-row:last-child {\n  border-bottom: none;\n}\n.up-opt-body {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n.up-opt-title {\n  font-size: 0.94rem;\n  font-weight: 500;\n  color: var(--text);\n}\n.up-opt-body small {\n  font-size: 0.75rem;\n  color: var(--muted);\n}\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 FLOATING MESSAGE PICKER (#picker, #picker-backdrop) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\n#picker-backdrop {\n  position: fixed;\n  inset: 0;\n  z-index: 95;\n  background: rgba(0, 0, 0, 0.32);\n  backdrop-filter: blur(4px);\n  -webkit-backdrop-filter: blur(4px);\n}\n#picker {\n  position: fixed;\n  z-index: 96;\n  width: 256px;\n  background: var(--surface);\n  border: 1px solid var(--border2);\n  border-radius: 20px;\n  overflow: hidden;\n  box-shadow: 0 20px 56px rgba(0, 0, 0, 0.48);\n}\n.pk-emoji-bar {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: 8px 10px;\n  background: var(--surface2);\n  border-bottom: 0.5px solid var(--border);\n}\n.pk-em-btn {\n  font-size: 1.25rem;\n  padding: 3px;\n  border-radius: 8px;\n}\n.pk-em-btn.on {\n  background: rgba(10, 132, 255, 0.22);\n}\n.pk-menu-list {\n  display: flex;\n  flex-direction: column;\n}\n.pk-item {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  padding: 11px 16px;\n  font-size: 0.92rem;\n  font-weight: 500;\n  color: var(--text);\n  border-bottom: 0.5px solid var(--border);\n}\n.pk-item:last-child {\n  border-bottom: none;\n}\n.pk-item.danger {\n  color: var(--danger);\n}\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 DIALOG MODALS (NFC Radar, Profile Card, Group Create, Call, Admin) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\ndialog {\n  border: 1px solid var(--border2);\n  padding: 0;\n  border-radius: 24px;\n  background: var(--surface);\n  color: var(--text);\n  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.55);\n  max-width: min(440px, 94vw);\n  width: 100%;\n  margin: auto;\n  overflow: hidden;\n}\ndialog:not([open]) {\n  display: none !important;\n}\ndialog::backdrop {\n  background: rgba(0, 0, 0, 0.56);\n  backdrop-filter: blur(8px);\n  -webkit-backdrop-filter: blur(8px);\n}\n.dlg-h {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: 16px 18px 12px;\n  border-bottom: 0.5px solid var(--border);\n}\n.dlg-h h2 {\n  font-size: 1.05rem;\n  font-weight: 700;\n  margin: 0;\n}\n.dlg-b {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  padding: 16px 18px 20px;\n}\n.dlg-b input {\n  width: 100%;\n  height: 44px;\n  padding: 0 14px;\n  border-radius: 12px;\n  background: var(--surface2);\n  border: 1px solid var(--border);\n  color: var(--text);\n  font-size: 0.94rem;\n  outline: none;\n}\n.dlg-act {\n  display: flex;\n  justify-content: flex-end;\n  gap: 8px;\n  margin-top: 6px;\n}\n\n/* Profile Card Modal (#dlg-card \u2014 128px Photo & No \"Orbia Member\") */\n.pcard-av-wrap {\n  padding: 4px;\n  border-radius: 50%;\n  background: linear-gradient(135deg, rgba(10, 132, 255, 0.28), rgba(175, 82, 222, 0.28));\n  display: inline-flex;\n}\n.pcard-act-row {\n  display: flex;\n  gap: 10px;\n  width: 100%;\n  margin-top: 8px;\n}\n\n/* Nearby NFC Radar Modal (#dlg-namedrop) */\n#dlg-namedrop {\n  background: radial-gradient(circle at 50% 35%, #1e1b4b 0%, #090d16 70%, #000000 100%);\n  color: #ffffff;\n  border-color: rgba(255, 255, 255, 0.16);\n}\n.namedrop-box {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 14px;\n  padding: 18px;\n}\n.nfc-live-badge {\n  width: 30px;\n  height: 30px;\n  border-radius: 50%;\n  background: rgba(10, 132, 255, 0.24);\n  color: #5ac8fa;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n}\n.connect-orbit-stage {\n  position: relative;\n  width: 280px;\n  height: 280px;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}\n.nfc-radar-sweep {\n  position: absolute;\n  inset: 20px;\n  border-radius: 50%;\n  background: conic-gradient(from 0deg, transparent 0deg, rgba(10, 132, 255, 0.28) 60deg, transparent 120deg);\n  animation: radarSpin 2.6s linear infinite;\n  pointer-events: none;\n}\n@keyframes radarSpin {\n  from { transform: rotate(0deg); }\n  to { transform: rotate(360deg); }\n}\n.airdrop-rings-wrap .ring {\n  position: absolute;\n  inset: 20px;\n  border-radius: 50%;\n  border: 1.5px solid rgba(90, 200, 250, 0.35);\n  animation: radarPulse 2.8s infinite ease-out;\n}\n.airdrop-rings-wrap .ring:nth-child(2) { animation-delay: 0.7s; }\n.airdrop-rings-wrap .ring:nth-child(3) { animation-delay: 1.4s; }\n.airdrop-rings-wrap .ring:nth-child(4) { animation-delay: 2.1s; }\n@keyframes radarPulse {\n  0% { transform: scale(0.35); opacity: 0.9; }\n  100% { transform: scale(1.15); opacity: 0; }\n}\n.connect-center-me {\n  position: relative;\n  z-index: 4;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 4px;\n  cursor: pointer;\n}\n.connect-center-ring {\n  padding: 4px;\n  border-radius: 50%;\n  background: linear-gradient(135deg, #0a84ff, #8b5cf6);\n  box-shadow: 0 8px 24px rgba(10, 132, 255, 0.4);\n  display: inline-flex;\n}\n.orbit-peer-node {\n  position: absolute;\n  left: 50%;\n  top: 50%;\n  z-index: 5;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 3px;\n}\n.orbit-peer-name {\n  font-size: 0.75rem;\n  font-weight: 700;\n  color: #ffffff;\n}\n.orbit-peer-add-pill {\n  font-size: 0.65rem;\n  font-weight: 700;\n  background: var(--accent);\n  color: #ffffff;\n  padding: 2px 7px;\n  border-radius: 99px;\n}\n\n/* Group Creation Sheet (#dlg-grp-create) */\n.ios-sheet-hdr {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: 14px 18px;\n  border-bottom: 0.5px solid var(--border);\n}\n.ios-sheet-hdr h2 {\n  font-size: 1rem;\n  font-weight: 700;\n}\n.ios-to-bar {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 6px;\n  padding: 10px 16px;\n  border-bottom: 0.5px solid var(--border);\n  background: var(--surface2);\n}\n.ios-to-lbl {\n  font-size: 0.86rem;\n  font-weight: 600;\n  color: var(--muted);\n}\n.ios-to-chips {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n}\n.ios-to-token {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  padding: 3px 9px;\n  border-radius: 99px;\n  background: var(--accent);\n  color: #ffffff;\n  font-size: 0.78rem;\n  font-weight: 600;\n}\n.ios-to-bar input {\n  flex: 1;\n  min-width: 120px;\n  border: none;\n  outline: none;\n  background: transparent;\n  color: var(--text);\n  font-size: 0.9rem;\n}\n.ios-grp-identity-card {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  background: var(--surface2);\n  padding: 12px;\n  border-radius: 16px;\n}\n.ios-grp-id-inputs {\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n}\n.gc-members-box {\n  max-height: 240px;\n  display: flex;\n  flex-direction: column;\n}\n.gc-member-row {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  padding: 8px 6px;\n  border-bottom: 0.5px solid var(--border);\n  cursor: pointer;\n}\n.gc-member-row input {\n  display: none;\n}\n.gc-ios-check {\n  width: 22px;\n  height: 22px;\n  border-radius: 50%;\n  border: 1.5px solid var(--muted);\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  font-size: 0.74rem;\n  color: transparent;\n}\n.gc-member-row.checked .gc-ios-check {\n  background: var(--accent);\n  border-color: var(--accent);\n  color: #ffffff;\n}\n\n/* Full-Page Call & Video Call Screen (#dlg-call) */\n#dlg-call {\n  max-width: 100vw;\n  width: 100vw;\n  height: 100dvh;\n  max-height: 100dvh;\n  margin: 0;\n  border-radius: 0;\n  border: none;\n  background: #000000;\n  color: #ffffff;\n}\n.call-stage {\n  position: relative;\n  width: 100%;\n  height: 100dvh;\n  display: flex;\n  flex-direction: column;\n  justify-content: space-between;\n  align-items: center;\n  padding: calc(var(--ST) + 32px) 24px calc(var(--SB) + 40px);\n  background: radial-gradient(circle at 50% 25%, #1e293b 0%, #090d16 70%, #000000 100%);\n  overflow: hidden;\n}\n.call-ambient-bg {\n  position: absolute;\n  inset: 0;\n  background: radial-gradient(circle at 50% 30%, rgba(10, 132, 255, 0.22), transparent 65%);\n  background-size: cover;\n  background-position: center;\n  filter: blur(36px) brightness(0.45);\n  pointer-events: none;\n  z-index: 0;\n}\n#call-remote-video {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  object-fit: cover;\n  z-index: 1;\n}\n.call-local-pip {\n  position: absolute;\n  top: calc(var(--ST) + 20px);\n  right: 20px;\n  width: 112px;\n  height: 164px;\n  border-radius: 18px;\n  overflow: hidden;\n  z-index: 4;\n  border: 1.5px solid rgba(255, 255, 255, 0.28);\n  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);\n  background: #111;\n}\n#call-local-video {\n  width: 100%;\n  height: 100%;\n  object-fit: cover;\n}\n.call-top-info {\n  position: relative;\n  z-index: 3;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  text-align: center;\n  gap: 6px;\n}\n.call-e2e-pill {\n  font-size: 0.74rem;\n  color: rgba(255, 255, 255, 0.72);\n  background: rgba(255, 255, 255, 0.10);\n  padding: 4px 12px;\n  border-radius: 99px;\n}\n.call-peer-name {\n  font-size: 1.85rem;\n  font-weight: 800;\n}\n.call-state-txt {\n  font-size: 0.95rem;\n  color: rgba(255, 255, 255, 0.78);\n}\n.call-center-avatar {\n  position: relative;\n  z-index: 3;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}\n.call-pulse-ring {\n  position: absolute;\n  width: 138px;\n  height: 138px;\n  border-radius: 50%;\n  border: 2px solid rgba(255, 255, 255, 0.25);\n  animation: radarPulse 2.4s infinite ease-out;\n  pointer-events: none;\n}\n.call-pulse-ring.delay {\n  animation-delay: 1.2s;\n}\n.call-bottom-bar {\n  position: relative;\n  z-index: 3;\n  width: 100%;\n  display: flex;\n  justify-content: center;\n}\n.call-incoming-row {\n  display: flex;\n  gap: 56px;\n}\n.call-inc-action {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 8px;\n  font-size: 0.84rem;\n}\n.call-big-circle {\n  width: 68px;\n  height: 68px;\n  border-radius: 50%;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  color: #ffffff;\n}\n.call-big-circle.decline { background: #ff3b30; }\n.call-big-circle.accept { background: #30d158; }\n\n.call-controls-pill {\n  display: flex;\n  align-items: center;\n  gap: 16px;\n  background: rgba(28, 28, 32, 0.76);\n  backdrop-filter: blur(24px);\n  -webkit-backdrop-filter: blur(24px);\n  padding: 14px 22px;\n  border-radius: 99px;\n  border: 0.5px solid rgba(255, 255, 255, 0.16);\n}\n.call-ctrl-btn {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 4px;\n  font-size: 0.7rem;\n  color: rgba(255, 255, 255, 0.86);\n}\n.call-ctrl-circle {\n  width: 52px;\n  height: 52px;\n  border-radius: 50%;\n  background: rgba(255, 255, 255, 0.16);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  color: #ffffff;\n}\n.call-ctrl-btn.on .call-ctrl-circle {\n  background: #ffffff;\n  color: #000000;\n}\n.call-ctrl-circle.end-red {\n  background: #ff3b30 !important;\n  color: #ffffff !important;\n}\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 HEART FLOAT PARTICLES & TOAST \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\n.heart-float-particle {\n  position: absolute;\n  bottom: 72px;\n  font-size: 1.8rem;\n  pointer-events: none;\n  z-index: 45;\n  animation: heartFloatUp 1.45s var(--ease) forwards;\n}\n@keyframes heartFloatUp {\n  0% { transform: translate(0, 0) scale(0.5); opacity: 1; }\n  100% { transform: translate(var(--dx, 0px), -220px) scale(var(--sc, 1.2)); opacity: 0; }\n}\n.mutual-heart-stage-burst {\n  position: absolute;\n  left: 50%;\n  top: 50%;\n  transform: translate(-50%, -50%);\n  z-index: 50;\n  pointer-events: none;\n}\n.mutual-heart-core {\n  font-size: 4.8rem;\n  animation: bigHeartBeat 1.2s var(--ease) forwards;\n}\n.mutual-heart-ring {\n  position: absolute;\n  inset: -24px;\n  border-radius: 50%;\n  border: 3px solid #af52de;\n  animation: radarPulse 1.1s ease-out forwards;\n  pointer-events: none;\n}\n\n#toast {\n  position: fixed;\n  top: calc(var(--ST) + 16px);\n  left: 50%;\n  transform: translateX(-50%) translateY(-20px);\n  background: var(--surface);\n  color: var(--text);\n  border: 1px solid var(--border2);\n  padding: 10px 18px;\n  border-radius: 99px;\n  font-size: 0.85rem;\n  font-weight: 600;\n  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);\n  z-index: 600;\n  opacity: 0;\n  pointer-events: none;\n  transition: opacity 0.2s var(--ease), transform 0.2s var(--ease);\n}\n#toast.show {\n  opacity: 1;\n  transform: translateX(-50%) translateY(0);\n}\n#toast.show.bad {\n  background: var(--danger);\n  color: #ffffff;\n  border-color: transparent;\n}\n\n/* \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 DESKTOP / LAPTOP SPLIT-PANE LAYOUT (@media min-width: 860px) \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 */\n@media (min-width: 860px) {\n  #app {\n    display: grid;\n    grid-template-columns: 380px 1fr;\n    grid-template-rows: 1fr 62px;\n  }\n  #side {\n    grid-column: 1;\n    grid-row: 1;\n    border-right: 0.5px solid var(--border);\n    padding-bottom: 0;\n  }\n  #nav {\n    grid-column: 1;\n    grid-row: 2;\n    position: relative;\n    height: 62px;\n    padding-bottom: 0;\n    border-right: 0.5px solid var(--border);\n  }\n  #chat {\n    grid-column: 2;\n    grid-row: 1 / span 2;\n    display: flex !important;\n  }\n  #c-back {\n    display: none !important;\n  }\n}\n";
function ensureOrbiaStylesInjected() {
  if (typeof document === "undefined") return;
  let st = document.getElementById("orbia-core-inline-styles");
  if (!st) {
    st = document.createElement("style");
    st.id = "orbia-core-inline-styles";
    document.head.appendChild(st);
  }
  st.textContent = ORBIA_INLINE_CSS;
}
ensureOrbiaStylesInjected();

function bootOrbiaEngine() {
  ensureOrbiaStylesInjected();
  const loginFormEl = document.getElementById('login');
  if (loginFormEl && loginFormEl.dataset.orbiaBound === '1') return;
  if (loginFormEl) loginFormEl.dataset.orbiaBound = '1';

  window.__FIREBASE_CONFIG__ = window.__FIREBASE_CONFIG__ || {
    apiKey:            "AIzaSyBzUaAuJ0_EG-fcKrCGXHMCFcx7vzUIjmw",
    authDomain:        "lumina-chat-21207.firebaseapp.com",
    databaseURL:       "https://lumina-chat-21207-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId:         "lumina-chat-21207",
    storageBucket:     "lumina-chat-21207.firebasestorage.app",
    messagingSenderId: "1008255883121",
    appId:             "1:1008255883121:web:b92e1601299f0f9319c8d0",
    measurementId:     "G-X40VLSVKGK",
  };
  if (!firebase.apps || !firebase.apps.length) {
    firebase.initializeApp(window.__FIREBASE_CONFIG__);
  }
  const auth = firebase.auth();
  const db   = firebase.database();
  const TS   = firebase.database.ServerValue.TIMESTAMP;

  const APP_NAME = 'Orbia';
  const APP_VERSION_CODE = (window.CognitoAndroid && typeof window.CognitoAndroid.getVersionCode === 'function')
    ? (Number(window.CognitoAndroid.getVersionCode()) || 13)
    : 13;
  const APP_VERSION_NAME = (window.CognitoAndroid && typeof window.CognitoAndroid.getVersionName === 'function')
    ? String(window.CognitoAndroid.getVersionName() || '4.1.0')
    : '4.1.0';

  const $  = (sel, root = document) => root ? root.querySelector(sel) : null;
  const $$ = (sel, root = document) => root ? Array.from(root.querySelectorAll(sel)) : [];
  const raf = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : (fn => setTimeout(fn, 16));

  $$('[data-app]').forEach(e => { e.textContent = APP_NAME; });
  document.title = APP_NAME;

  const store = {
    get(k) {
      try {
        if (window.CognitoAndroid && typeof window.CognitoAndroid.readLocalCache === 'function') {
          const nativeVal = window.CognitoAndroid.readLocalCache(k);
          if (nativeVal != null && nativeVal !== '') return String(nativeVal);
        }
        return localStorage.getItem(k);
      } catch { return null; }
    },
    set(k, v) {
      try {
        if (v == null || v === '') {
          localStorage.removeItem(k);
          if (window.CognitoAndroid && typeof window.CognitoAndroid.writeLocalCache === 'function') {
            window.CognitoAndroid.writeLocalCache(k, '');
          }
        } else {
          const s = String(v);
          localStorage.setItem(k, s);
          if (window.CognitoAndroid && typeof window.CognitoAndroid.writeLocalCache === 'function') {
            window.CognitoAndroid.writeLocalCache(k, s);
          }
        }
      } catch {}
    }
  };

  /* ═══ WhatsApp-Style Persistent Local Message & Metadata Cache (L1 Sync + L2 IndexedDB) ═══ */
  const OrbiaWhatsAppCache = (() => {
    const DB_NAME = 'orbia_whatsapp_store_v2';
    const DB_VER = 1;
    let idbPromise = null;
    const memChatMsgs = new Map(); // cid -> Map(key -> msg)
    const saveTimers = new Map();

    function openIdb() {
      if (idbPromise) return idbPromise;
      if (typeof indexedDB === 'undefined') return Promise.resolve(null);
      idbPromise = new Promise(resolve => {
        try {
          const req = indexedDB.open(DB_NAME, DB_VER);
          req.onupgradeneeded = e => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains('chat_messages')) db.createObjectStore('chat_messages');
            if (!db.objectStoreNames.contains('kv_meta')) db.createObjectStore('kv_meta');
          };
          req.onsuccess = e => resolve(e.target.result);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
      return idbPromise;
    }

    function idbPut(storeName, key, val) {
      openIdb().then(db => {
        if (!db) return;
        try {
          const tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).put(val, key);
        } catch {}
      });
    }

    function idbGet(storeName, key) {
      return openIdb().then(db => {
        if (!db) return null;
        return new Promise(resolve => {
          try {
            const tx = db.transaction(storeName, 'readonly');
            const req = tx.objectStore(storeName).get(key);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => resolve(null);
          } catch {
            resolve(null);
          }
        });
      });
    }

    function getChatMessagesSync(cid) {
      if (!cid) return new Map();
      if (memChatMsgs.has(cid)) {
        return new Map(memChatMsgs.get(cid));
      }
      const m = new Map();
      try {
        const raw = store.get('orbia.wa.msgs.' + cid);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) {
            arr.forEach(([k, v]) => {
              if (k && v && !String(k).startsWith('callsig_') && v.sigType !== 'webrtc') {
                m.set(k, v);
              }
            });
          }
        }
      } catch {}
      if (m.size > 0) memChatMsgs.set(cid, new Map(m));
      // Also trigger async IndexedDB hydration in case full media messages exist
      idbGet('chat_messages', cid).then(arr => {
        if (Array.isArray(arr) && arr.length > 0) {
          const cur = memChatMsgs.get(cid) || new Map();
          let changed = false;
          arr.forEach(([k, v]) => {
            if (k && v && !String(k).startsWith('callsig_') && v.sigType !== 'webrtc') {
              if (!cur.has(k) || (v.th && !cur.get(k).th)) {
                cur.set(k, v);
                changed = true;
              }
            }
          });
          memChatMsgs.set(cid, cur);
          if (changed && S.cur && S.cur.cid === cid) {
            cur.forEach((val, key) => {
              if (!S.cur.msgs.has(key)) S.cur.msgs.set(key, val);
            });
            if (S.cur.renderChatMessages) S.cur.renderChatMessages();
          }
        }
      });
      return m;
    }

    function saveChatMessages(cid, msgsMap) {
      if (!cid || !msgsMap) return;
      const cleanEntries = [];
      msgsMap.forEach((v, k) => {
        if (!k || !v || String(k).startsWith('callsig_') || v.sigType === 'webrtc' || v.del) return;
        const tsNum = typeof v.timestamp === 'number' ? v.timestamp : (typeof v.ts === 'number' ? v.ts : Date.now());
        cleanEntries.push([k, { ...v, timestamp: tsNum, ts: tsNum }]);
      });
      cleanEntries.sort((a, b) => (a[1].timestamp || 0) - (b[1].timestamp || 0));
      const latestFull = cleanEntries.slice(-200);
      memChatMsgs.set(cid, new Map(latestFull));

      clearTimeout(saveTimers.get(cid));
      saveTimers.set(cid, setTimeout(() => {
        // Save full history (with images) to IndexedDB
        idbPut('chat_messages', cid, latestFull);
        // Save fast synchronous history (last 80 messages) to localStorage / Kotlin bridge
        try {
          const compact = latestFull.slice(-80).map(([k, v]) => {
            if (v.th && v.th.length > 32000) {
              return [k, { ...v }];
            }
            return [k, v];
          });
          store.set('orbia.wa.msgs.' + cid, JSON.stringify(compact));
        } catch {}
      }, 60));
    }

    function saveMetadataSnapshot(myUid) {
      if (!myUid) return;
      try {
        store.set('orbia.wa.index.' + myUid, JSON.stringify([...S.index.entries()]));
        store.set('orbia.wa.contacts.' + myUid, JSON.stringify([...S.contacts.entries()]));
        store.set('orbia.wa.groups.' + myUid, JSON.stringify([...S.groups.entries()]));
        const uArr = [...S.users.entries()].slice(-300);
        store.set('orbia.wa.users', JSON.stringify(uArr));
        idbPut('kv_meta', 'photos', [...S.photos.entries()]);
      } catch {}
    }

    function hydrateMetadataSnapshot(myUid) {
      if (!myUid) return;
      try {
        const uRaw = store.get('orbia.wa.users');
        if (uRaw) {
          JSON.parse(uRaw).forEach(([k, v]) => { if (k && v && !S.users.has(k)) S.users.set(k, v); });
        }
        const cRaw = store.get('orbia.wa.contacts.' + myUid);
        if (cRaw) {
          JSON.parse(cRaw).forEach(([k, v]) => { if (k && !S.contacts.has(k)) S.contacts.set(k, v); });
        }
        const gRaw = store.get('orbia.wa.groups.' + myUid);
        if (gRaw) {
          JSON.parse(gRaw).forEach(([k, v]) => {
            if (k && v && v.members && v.members[myUid]) S.groups.set(k, v);
          });
        }
        const iRaw = store.get('orbia.wa.index.' + myUid);
        if (iRaw) {
          JSON.parse(iRaw).forEach(([k, v]) => {
            if (!k || !v) return;
            if (isGroup(k)) {
              const g = S.groups.get(k);
              if (!g || !g.members || !g.members[myUid]) return;
            }
            if (!S.index.has(k)) S.index.set(k, v);
          });
        }
      } catch {}
      idbGet('kv_meta', 'photos').then(arr => {
        if (Array.isArray(arr)) {
          arr.forEach(([uid, ph]) => {
            if (uid && ph && !S.photos.has(uid)) {
              S.photos.set(uid, ph);
              refreshAvatarsForUid(uid);
            }
          });
        }
      });
    }

    return {
      getChatMessagesSync,
      saveChatMessages,
      saveMetadataSnapshot,
      hydrateMetadataSnapshot
    };
  })();

  /* ═══ Core State & Hoisted Variables ═══ */
  const UN_RE = /^[a-z0-9_.]{3,20}$/;
  const CALL_PREFIX = '__COGNITO_CALL__:';
  let serverOffset = 0;
  const nowMs = () => Date.now() + serverOffset;
  const mobile = () => window.matchMedia('(max-width: 859px)').matches;
  const isGroup = id => String(id || '').startsWith('g_');
  const chatId = (a, b) => (a < b ? a + '_' + b : b + '_' + a);

  const S = {
    me: null,
    ready: false,
    isAdmin: false,
    tab: 'chats',
    msgFilter: 'all',
    editMode: false,
    q: '',
    chatQ: '',
    inChatSearchQ: '',
    fq: '',
    users: new Map(),
    photos: new Map(),
    presence: new Map(),
    presencePub: new Map(),
    groups: new Map(),
    index: new Map(),
    deletedChats: new Map(),
    clearedChats: new Map(),
    chatBgs: new Map(),
    contacts: new Map(),
    incoming: new Map(),
    sent: new Map(),
    blocked: new Map(),
    disabled: new Set(),
    appUpdate: null,
    cur: null
  };

  let activeProfileUid = null;
  let pendingPhotoDataUrl = null;
  let rowMenuUid = null;
  let delMsgKey = null;
  let peerTypingExpireT = 0;
  let lastMyHeartTapMs = 0;
  let lastPeerHeartTapMs = 0;
  let activeWebCall = null;
  let webPeerConnection = null;
  let webLocalStream = null;
  let webRemoteStream = null;
  let pendingRemoteIceCandidates = [];
  let callSignalingCleanup = null;
  let callTimerInt = 0;
  let callRingInt = 0;
  const handledCallIds = new Set();

  /* ═══ 1. Top-Right Click-to-Change Theme Button in Settings (#pf-top-theme-btn) + Crisp Wallpaper Sync ═══ */
  const sysDarkMql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: true };
  let themePref = store.get('cognito.themePref') || 'dark';

  function resolveEffectiveTheme(pref) {
    if (pref === 'system') return sysDarkMql.matches ? 'dark' : 'light';
    return pref === 'light' ? 'light' : 'dark';
  }

  function getChatWallpaperForPeer(peerUid) {
    if (!peerUid) return S.chatBgs.get('default') || 'aurora-auto';
    return S.chatBgs.get(peerUid) || S.chatBgs.get('default') || 'aurora-auto';
  }

  function syncWallpaperSwatchesUI(peerUid) {
    const curBg = getChatWallpaperForPeer(peerUid || activeProfileUid || (S.cur && S.cur.uid));
    $$('#up-bg-grid .up-bg-swatch').forEach(btn => {
      const id = btn.dataset.bg;
      if (id === 'custom') {
        btn.classList.toggle('on', curBg.startsWith('data:image/'));
      } else {
        btn.classList.toggle('on', curBg === id);
      }
    });
  }

  function applyActiveChatWallpaper() {
    const msgsEl = $('#msgs');
    const convEl = $('#conv');
    if (!msgsEl) return;
    const peerUid = S.cur && S.cur.uid ? S.cur.uid : null;
    const rawBg = getChatWallpaperForPeer(peerUid);
    const effectiveTheme = resolveEffectiveTheme(themePref);

    let resolvedBg = rawBg;
    if (rawBg === 'aurora-auto') {
      resolvedBg = effectiveTheme === 'light' ? 'aurora-light' : 'aurora-dark';
    } else if (rawBg === 'halloween-auto') {
      resolvedBg = effectiveTheme === 'light' ? 'halloween-light' : 'halloween-dark';
    }

    msgsEl.removeAttribute('data-chat-bg');
    msgsEl.style.backgroundImage = '';
    if (convEl) convEl.setAttribute('data-chat-bg', resolvedBg);

    if (!resolvedBg || resolvedBg === 'default') {
      msgsEl.setAttribute('data-chat-bg', 'default');
    } else if (resolvedBg.startsWith('data:image/') || resolvedBg.startsWith('https://')) {
      msgsEl.setAttribute('data-chat-bg', 'custom');
      msgsEl.style.backgroundImage = `url("${resolvedBg}")`;
    } else {
      msgsEl.setAttribute('data-chat-bg', resolvedBg);
    }

    syncWallpaperSwatchesUI(peerUid);
  }

  function setChatWallpaperForPeer(peerUid, bgVal) {
    if (!S.me) return;
    const targetKey = peerUid || (S.cur && S.cur.uid) || 'default';
    const nextVal = bgVal || 'aurora-auto';
    S.chatBgs.set(targetKey, nextVal);
    S.chatBgs.set('default', nextVal);
    saveChatBgs();
    if (!nextVal.startsWith('data:image/')) {
      db.ref('settings/' + S.me.uid + '/chatBgs/' + targetKey).set(nextVal).catch(() => {});
      db.ref('settings/' + S.me.uid + '/chatBgs/default').set(nextVal).catch(() => {});
    }
    applyActiveChatWallpaper();
  }

  function updateTopRightThemeButtonUI() {
    const btn = $('#pf-top-theme-btn');
    if (!btn) return;
    const effective = resolveEffectiveTheme(themePref);
    const isLight = effective === 'light';
    btn.innerHTML = isLight
      ? `<svg class="ic" style="width:17px;height:17px"><use href="#i-sun"/></svg><span>Light</span>`
      : `<svg class="ic" style="width:17px;height:17px"><use href="#i-moon"/></svg><span>Dark</span>`;
    btn.title = 'Click to switch theme (Dark / Light)';
  }

  function applyThemePref(pref) {
    themePref = (pref === 'light' || pref === 'dark' || pref === 'system') ? pref : 'dark';
    store.set('cognito.themePref', themePref);
    const effective = resolveEffectiveTheme(themePref);
    document.documentElement.setAttribute('data-theme', effective);
    updateTopRightThemeButtonUI();
    applyActiveChatWallpaper();
  }
  applyThemePref(themePref);

  if ($('#pf-top-theme-btn')) {
    $('#pf-top-theme-btn').addEventListener('click', () => {
      triggerSingleTouchHaptic(10);
      const curEffective = resolveEffectiveTheme(themePref);
      const nextTheme = curEffective === 'dark' ? 'light' : 'dark';
      applyThemePref(nextTheme);
      toast(nextTheme === 'light' ? 'Switched to Light theme ☀️' : 'Switched to Dark theme 🌙');
    });
  }

  /* ═══ 2. Haptic Engine + Generated Message Receive Ring (Harmonic Bell Chime & Visual Ring Ripple!) ═══ */
  let hapticAudioCtx = null;
  function getAudioCtx() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!hapticAudioCtx) hapticAudioCtx = new Ctx();
    if (hapticAudioCtx.state === 'suspended') hapticAudioCtx.resume().catch(() => {});
    return hapticAudioCtx;
  }

  function pulseSubBassHaptic(durationMs = 55, freq = 56) {
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.22, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durationMs / 1000);
    } catch {}
  }

  // Pleasant Harmonic Glass-Bell Ringtone + Visual Ring Ripple on Message Receive!
  let lastMsgRingMs = 0;
  function playMessageReceiveRing(peerUid) {
    const now = Date.now();
    if (now - lastMsgRingMs < 450) return;
    lastMsgRingMs = now;

    // 1. Visual Receive Ring around chat header avatar & conversation list row
    const cAv = $('#c-av');
    if (cAv && S.cur && (!peerUid || S.cur.uid === peerUid)) {
      cAv.classList.remove('msg-receive-ring');
      void cAv.offsetWidth;
      cAv.classList.add('msg-receive-ring');
      setTimeout(() => cAv.classList.remove('msg-receive-ring'), 1200);
    }
    if (peerUid) {
      const listRow = $(`.imsg-row[data-uid="${CSS.escape(peerUid)}"]`);
      if (listRow) {
        listRow.classList.remove('row-msg-ring');
        void listRow.offsetWidth;
        listRow.classList.add('row-msg-ring');
        setTimeout(() => listRow.classList.remove('row-msg-ring'), 1200);
      }
    }

    // 2. Pleasant Two-Note Harmonic Crystal Chime (E5 -> B5 -> E6)
    if (!prefs.sound) return;
    triggerSingleTouchHaptic(20);
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const notes = [
        { freq: 659.25, start: 0.0,  dur: 0.24, vol: 0.16 }, // E5
        { freq: 987.77, start: 0.08, dur: 0.32, vol: 0.18 }, // B5
        { freq: 1318.5, start: 0.15, dur: 0.42, vol: 0.12 }  // E6 harmonic sparkle
      ];
      notes.forEach(n => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, t0 + n.start);
        gain.gain.setValueAtTime(0.0001, t0 + n.start);
        gain.gain.linearRampToValueAtTime(n.vol, t0 + n.start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.start + n.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0 + n.start);
        osc.stop(t0 + n.start + n.dur + 0.02);
      });
    } catch {}
  }

  function triggerSingleTouchHaptic(ms = 16) {
    try {
      if (window.CognitoAndroid && typeof window.CognitoAndroid.vibrate === 'function') {
        window.CognitoAndroid.vibrate(ms);
        return;
      }
      if (navigator.vibrate) {
        navigator.vibrate(ms);
      }
    } catch {}
    pulseSubBassHaptic(ms, 60);
  }

  function vibrate3Times(pattern = [85, 70, 85, 70, 120]) {
    try {
      if (window.CognitoAndroid && typeof window.CognitoAndroid.vibratePattern === 'function') {
        window.CognitoAndroid.vibratePattern(JSON.stringify(pattern));
      } else if (window.CognitoAndroid && typeof window.CognitoAndroid.vibrate === 'function') {
        window.CognitoAndroid.vibrate(85);
        setTimeout(() => window.CognitoAndroid.vibrate(85), 155);
        setTimeout(() => window.CognitoAndroid.vibrate(120), 310);
      } else if (navigator.vibrate) {
        navigator.vibrate(pattern);
      }
    } catch {}
    pulseSubBassHaptic(65, 52);
    setTimeout(() => pulseSubBassHaptic(65, 62), 155);
    setTimeout(() => pulseSubBassHaptic(95, 74), 310);
  }

  /* ═══ Toast & Confirm Dialogs ═══ */
  let toastT = 0;
  function toast(msg, bad = false) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.className = bad ? 'show bad' : 'show';
    clearTimeout(toastT);
    toastT = setTimeout(() => { el.className = ''; }, 2800);
  }

  function ask(title, text, okLabel = 'OK') {
    return new Promise(resolve => {
      const d = $('#dlg-confirm');
      if (!d) { resolve(window.confirm(title + '\n' + text)); return; }
      $('#cf-t').textContent = title;
      $('#cf-p').textContent = text;
      $('#cf-ok').textContent = okLabel;
      const fin = val => {
        d.onclose = null;
        if (d.open) d.close();
        resolve(val);
      };
      $('#cf-ok').onclick = () => fin(true);
      $('#cf-no').onclick = () => fin(false);
      d.onclose = () => fin(false);
      if (!d.open) d.showModal();
    });
  }

  function loadDeletedAndClearedChats() {
    S.deletedChats.clear();
    S.clearedChats.clear();
    S.chatBgs.clear();
    if (!S.me) return;
    try {
      const rawDel = JSON.parse(store.get('cognito.delChats.' + S.me.uid) || '{}');
      Object.entries(rawDel).forEach(([k, v]) => S.deletedChats.set(k, Number(v || 0)));
    } catch {}
    try {
      const rawClr = JSON.parse(store.get('cognito.clrChats.' + S.me.uid) || '{}');
      Object.entries(rawClr).forEach(([k, v]) => S.clearedChats.set(k, Number(v || 0)));
    } catch {}
    try {
      const rawBgs = JSON.parse(store.get('cognito.chatBgs.' + S.me.uid) || '{}');
      Object.entries(rawBgs).forEach(([k, v]) => { if (v) S.chatBgs.set(k, String(v)); });
    } catch {}
  }

  function saveDeletedChats() {
    if (!S.me) return;
    try {
      const obj = {};
      S.deletedChats.forEach((v, k) => { obj[k] = v; });
      store.set('cognito.delChats.' + S.me.uid, JSON.stringify(obj));
    } catch {}
  }

  function saveClearedChats() {
    if (!S.me) return;
    try {
      const obj = {};
      S.clearedChats.forEach((v, k) => { obj[k] = v; });
      store.set('cognito.clrChats.' + S.me.uid, JSON.stringify(obj));
    } catch {}
  }

  function saveChatBgs() {
    if (!S.me) return;
    try {
      const obj = {};
      S.chatBgs.forEach((v, k) => { obj[k] = v; });
      store.set('cognito.chatBgs.' + S.me.uid, JSON.stringify(obj));
    } catch {}
  }

  const prefs = { sound: store.get('cognito.sound') !== '0' };
  const savePrefs = () => store.set('cognito.sound', prefs.sound ? '1' : '0');

  let offs = [];
  const watchedUsers = new Map();
  const presOffs = new Map();
  const groupOffs = new Map();
  const watchedContactCallPeers = new Set();

  function listen(ref, ev, fn) {
    ref.on(ev, fn, () => {});
    offs.push(() => { try { ref.off(ev, fn); } catch {} });
  }
  function onDenied(e) {
    console.warn('Firebase warning:', e && e.message ? e.message : e);
  }

  /* ═══ 3. Presence Engine (No Glowing Online Status!) ═══ */
  function isOnline(uid) {
    if (!uid || isGroup(uid)) return false;
    if (S.me && uid === S.me.uid) return true;
    const p = S.presence.get(uid) || S.presencePub.get(uid);
    if (!p || p.online !== true) return false;
    const ls = Number(p.lastSeen || 0);
    if (!ls) return false;
    if (Math.abs(nowMs() - ls) > 60000) return false;
    return true;
  }

  let presenceTimer = 0;
  let presenceSweepTimer = 0;
  function writeMyPresence(onlineState) {
    if (!S.me) return;
    const uid = S.me.uid;
    const payload = { online: !!onlineState, lastSeen: TS };
    db.ref('presence/' + uid).set(payload).catch(() => {});
    db.ref('presencePub/' + uid).set(payload).catch(() => {});
  }

  function initPresence() {
    if (!S.me) return;
    const uid = S.me.uid;
    const pRef = db.ref('presence/' + uid);
    const pubRef = db.ref('presencePub/' + uid);
    const offData = { online: false, lastSeen: TS };

    const connRef = db.ref('.info/connected');
    const onConn = s => {
      if (s.val() === true && S.me && S.me.uid === uid) {
        pRef.onDisconnect().set(offData).catch(() => {});
        pubRef.onDisconnect().set(offData).catch(() => {});
        writeMyPresence(!document.hidden);
      }
    };
    listen(connRef, 'value', onConn);

    writeMyPresence(!document.hidden);
    clearInterval(presenceTimer);
    presenceTimer = setInterval(() => {
      if (S.me && !document.hidden) writeMyPresence(true);
    }, 22000);

    clearInterval(presenceSweepTimer);
    presenceSweepTimer = setInterval(() => {
      if (S.cur) {
        paintChatHeader();
        syncTypingRow();
      }
    }, 10000);
  }

  document.addEventListener('visibilitychange', () => {
    if (!S.me) return;
    if (document.hidden) {
      writeMyPresence(false);
      if (S.cur && !S.cur.grp) {
        db.ref('chats/' + S.cur.cid + '/typing/' + S.me.uid).remove().catch(() => {});
      }
    } else {
      writeMyPresence(true);
    }
  });
  window.addEventListener('pagehide', () => { if (S.me) writeMyPresence(false); });
  window.addEventListener('beforeunload', () => { if (S.me) writeMyPresence(false); });

  /* ═══ Formatting & Clean Grey Circle + Letter Avatar Helpers ═══ */
  function firstName(n) {
    return String(n || 'Member').trim().split(/\s+/)[0] || 'Member';
  }
  function nameOf(uid) {
    if (!uid) return 'Member';
    if (isGroup(uid)) {
      const g = S.groups.get(uid);
      return (g && g.name) || 'Group Chat';
    }
    if (S.me && uid === S.me.uid) return S.me.name || 'You';
    const u = S.users.get(uid);
    return (u && (u.name || (u.username ? '@' + u.username : ''))) || 'Member';
  }
  function initials(name) {
    const parts = String(name || 'M').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'M';
    if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  function safeImgSrc(src) {
    if (!src || typeof src !== 'string') return '';
    const s = src.trim();
    if (/^data:image\/(jpeg|png|webp|gif);base64,/i.test(s) || /^https?:\/\//i.test(s)) return s;
    return '';
  }

  function formatClockTime(ts) {
    if (!ts) return '';
    const d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  function formatListTime(ts) {
    if (!ts) return '';
    const d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '';
    const now = new Date(nowMs());
    if (d.toDateString() === now.toDateString()) {
      return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }
    const diffDays = Math.floor((now - d) / 86400000);
    if (diffDays < 7) return d.toLocaleDateString([], { weekday: 'short' });
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
  function seenText(ts) {
    if (!ts) return 'recently';
    const sec = Math.max(1, Math.floor((nowMs() - Number(ts)) / 1000));
    if (sec < 45) return 'just now';
    if (sec < 3600) return Math.floor(sec / 60) + 'm ago';
    if (sec < 86400) return Math.floor(sec / 3600) + 'h ago';
    return Math.floor(sec / 86400) + 'd ago';
  }

  function avw(uid, size = 48) {
    const wrap = document.createElement('span');
    wrap.className = 'avw grey-letter-av';
    wrap.dataset.uid = uid || '';
    wrap.style.setProperty('--s', size + 'px');

    if (isGroup(uid)) {
      const g = S.groups.get(uid) || {};
      const gPhoto = safeImgSrc(g.photo);
      const av = document.createElement('span');
      av.className = 'av';
      if (gPhoto) {
        const im = new Image();
        im.src = gPhoto;
        im.alt = g.name || 'Group';
        av.appendChild(im);
      } else {
        av.textContent = initials(g.name || 'G');
      }
      wrap.appendChild(av);
      return wrap;
    }

    const av = document.createElement('span');
    av.className = 'av';
    wrap.appendChild(av);
    paintAvatarNode(wrap, uid);
    return wrap;
  }

  function paintAvatarNode(wrap, uid) {
    if (!wrap || !uid || isGroup(uid)) return;
    const av = wrap.querySelector('.av');
    if (!av) return;
    const ph = safeImgSrc(S.photos.get(uid));
    const nm = nameOf(uid);
    if (ph) {
      let img = av.querySelector('img');
      if (!img) {
        av.textContent = '';
        img = new Image();
        img.alt = nm;
        av.appendChild(img);
      }
      if (img.getAttribute('src') !== ph) img.src = ph;
    } else {
      const init = initials(nm);
      if (av.querySelector('img') || av.textContent !== init) {
        av.textContent = init;
      }
    }
  }

  function refreshAvatarsForUid(uid) {
    if (!uid) return;
    $$(`.avw[data-uid="${CSS.escape(uid)}"]`).forEach(w => paintAvatarNode(w, uid));
    if (S.cur && S.cur.uid === uid) paintChatHeader();
  }

  function paintName(el, uid, overrideText) {
    if (!el) return;
    el.textContent = '';
    const txt = overrideText || nameOf(uid);
    el.appendChild(document.createTextNode(txt));
    const u = S.users.get(uid);
    if (u && (u.verified || u.badge)) {
      const b = document.createElement('span');
      b.className = 'vbadge';
      b.title = 'Verified';
      b.innerHTML = '<svg class="ic" viewBox="0 0 24 24"><path d="M12.00 1.70 L15.33 3.96 L19.28 4.72 L20.04 8.67 L22.30 12.00 L20.04 15.33 L19.28 19.28 L15.33 20.04 L12.00 22.30 L8.67 20.04 L4.72 19.28 L3.96 15.33 L1.70 12.00 L3.96 8.67 L4.72 4.72 L8.67 3.96Z" fill="#0A84FF" stroke="#0A84FF" stroke-width="1.4" stroke-linejoin="round"/><path d="M8.1 12.4l2.7 2.7 5.2-5.6" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      el.appendChild(b);
    }
  }

  function toAvatar(file, maxSide = 420) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const c = document.createElement('canvas');
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          c.width = Math.max(1, Math.round(img.width * scale));
          c.height = Math.max(1, Math.round(img.height * scale));
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.88));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ═══ Watchers for Users, Photos, Presence, Groups ═══ */
  function watchUser(uid) {
    if (!uid || watchedUsers.has(uid)) return;
    if (isGroup(uid)) { watchGroup(uid); return; }
    const uRef = db.ref('users/' + uid);
    const pRef = db.ref('photos/' + uid);
    const onU = s => {
      const v = s.val();
      if (v) S.users.set(uid, { uid, ...v });
      refreshAvatarsForUid(uid);
      if (S.me && uid === S.me.uid) paintProfile();
      if ($('#dlg-bg') && $('#dlg-bg').open) renderAdminUsers();
      scheduleListRender();
    };
    const onP = s => {
      const v = s.val();
      if (v && typeof v === 'string') S.photos.set(uid, v);
      else S.photos.delete(uid);
      refreshAvatarsForUid(uid);
      if (S.me && uid === S.me.uid) paintProfile();
    };
    uRef.on('value', onU, () => {});
    pRef.on('value', onP, () => {});
    watchedUsers.set(uid, () => {
      uRef.off('value', onU);
      pRef.off('value', onP);
    });
  }

  function watchPresence(uid) {
    if (!uid || isGroup(uid) || presOffs.has(uid)) return;
    const r1 = db.ref('presence/' + uid);
    const r2 = db.ref('presencePub/' + uid);
    const h1 = s => {
      if (s.val()) S.presence.set(uid, s.val());
      else S.presence.delete(uid);
      refreshAvatarsForUid(uid);
      scheduleListRender();
    };
    const h2 = s => {
      if (s.val()) S.presencePub.set(uid, s.val());
      else S.presencePub.delete(uid);
      refreshAvatarsForUid(uid);
      scheduleListRender();
    };
    r1.on('value', h1, () => {});
    r2.on('value', h2, () => {});
    presOffs.set(uid, () => {
      r1.off('value', h1);
      r2.off('value', h2);
    });
  }

  function watchGroup(gid) {
    if (!gid || !isGroup(gid) || groupOffs.has(gid)) return;
    const ref = db.ref('groups/' + gid);
    const fn = s => {
      const v = s.val();
      if (v) {
        S.groups.set(gid, { id: gid, ...v });
        Object.keys(v.members || {}).forEach(m => watchUser(m));
      } else {
        S.groups.delete(gid);
      }
      scheduleListRender();
      if (S.tab === 'search') renderSearchOnlyPage();
      if (S.cur && S.cur.uid === gid) paintChatHeader();
    };
    ref.on('value', fn, () => {});
    groupOffs.set(gid, () => ref.off('value', fn));
  }

  /* ═══ Authentication ═══ */
  const AUTH_ERR = {
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/user-disabled': 'This account has been disabled.',
    'auth/user-not-found': 'No account found with this email.',
    'auth/wrong-password': 'Incorrect password. Try again.',
    'auth/invalid-credential': 'Incorrect email or password.',
    'auth/Invalid-credential': 'Incorrect email or password.',
    'auth/email-already-in-use': 'An account with this email already exists.',
    'auth/weak-password': 'Password must be at least 8 characters.',
    'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.'
  };
  const errText = (e, fallback) => AUTH_ERR[e && e.code] || (e && e.message) || fallback || 'Something went wrong. Try again.';

  const PANELS = ['login', 'register', 'gate'];
  function showPanel(name) {
    PANELS.forEach(p => {
      const el = $('#' + p);
      if (el) el.hidden = p !== name;
    });
    const tabs = $('#auth-tabs');
    if (tabs) {
      tabs.hidden = name === 'gate';
      if ($('#tab-login')) $('#tab-login').classList.toggle('on', name === 'login');
      if ($('#tab-register')) $('#tab-register').classList.toggle('on', name === 'register');
    }
    if ($('#auth')) $('#auth').hidden = false;
    if ($('#app')) $('#app').hidden = true;
    if ($('#boot')) $('#boot').hidden = true;
  }

  function setMsg(sel, text, kind) {
    const e = $(sel);
    if (!e) return;
    e.textContent = text || '';
    e.className = 'status' + (kind ? ' ' + kind : '');
  }
  const authMsg = (t, ok) => setMsg('#auth-err', t, t ? (ok ? 'ok' : 'bad') : '');

  if ($('#tab-login')) $('#tab-login').addEventListener('click', () => { authMsg(''); showPanel('login'); });
  if ($('#tab-register')) $('#tab-register').addEventListener('click', () => { setMsg('#r-err', ''); showPanel('register'); });
  if ($('#go-register')) $('#go-register').addEventListener('click', () => { setMsg('#r-err', ''); showPanel('register'); });
  if ($('#go-login')) $('#go-login').addEventListener('click', () => { authMsg(''); showPanel('login'); });

  $$('.pw-eye').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = $('#' + btn.dataset.for);
      if (!inp) return;
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      btn.innerHTML = `<svg class="ic"><use href="${show ? '#i-eye-off' : '#i-eye'}"/></svg>`;
    });
  });

  for (const sel of ['#r-user', '#g-user', '#un-in']) {
    const el = $(sel);
    if (el) el.addEventListener('input', e => { e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''); });
  }

  let registering = false;
  let authSeq = 0;

  function onceWithTimeout(ref, ms = 2500) {
    return Promise.race([
      ref.once('value'),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))
    ]);
  }

  let signingInBusy = false;
  async function handleLoginSubmit(e) {
    if (e) e.preventDefault();
    if (signingInBusy) return;
    let email = ($('#email') ? $('#email').value.trim() : '');
    const pass = ($('#pass') ? $('#pass').value : '');
    const btn = $('#auth-btn');
    if (!email || !pass) return authMsg('Enter your email and password.');
    authMsg('');
    signingInBusy = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }
    try {
      if (!email.includes('@') || email.startsWith('@')) {
        const cleanUn = email.replace(/^@/, '').toLowerCase();
        const uidSnap = await onceWithTimeout(db.ref('usernames/' + cleanUn), 2500).catch(() => null);
        const uid = uidSnap && uidSnap.val();
        if (uid) {
          const emSnap = await onceWithTimeout(db.ref('users/' + uid + '/email'), 2000).catch(() => null);
          const metaSnap = (!emSnap || !emSnap.val()) ? await onceWithTimeout(db.ref('userMeta/' + uid + '/email'), 2000).catch(() => null) : null;
          if (emSnap && emSnap.val()) email = emSnap.val();
          else if (metaSnap && metaSnap.val()) email = metaSnap.val();
        }
        if (!email.includes('@')) {
          return authMsg('Please sign in with your email address first (your @username will link automatically).');
        }
      }
      const cred = await auth.signInWithEmailAndPassword(email, pass);
      if (cred && cred.user) {
        await routeAuth(cred.user);
      }
    } catch (err) {
      authMsg(errText(err));
    } finally {
      signingInBusy = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Sign In'; }
    }
  }
  if ($('#login')) $('#login').addEventListener('submit', handleLoginSubmit);
  if ($('#auth-btn')) $('#auth-btn').addEventListener('click', handleLoginSubmit);

  if ($('#forgot')) {
    $('#forgot').addEventListener('click', async () => {
      const email = ($('#email') ? $('#email').value.trim() : '');
      if (!email) return authMsg('Enter your email address above first.');
      try {
        await auth.sendPasswordResetEmail(email);
        authMsg('Password reset link sent to ' + email + '.', true);
      } catch (err) {
        authMsg(errText(err, 'Couldn’t send reset email.'));
      }
    });
  }

  async function checkName(u, mine) {
    if (!UN_RE.test(u)) return 'invalid';
    if (u === mine) return 'same';
    const snap = await db.ref('usernames/' + u).once('value');
    const owner = snap.val();
    return owner && (!auth.currentUser || owner !== auth.currentUser.uid) ? 'taken' : 'ok';
  }

  async function setUsername(uid, u, old, name, email) {
    const up = {};
    up['usernames/' + u] = uid;
    up['users/' + uid + '/username'] = u;
    up['users/' + uid + '/usernameChangedAt'] = TS;
    if (old && old !== u) up['usernames/' + old] = null;
    if (name) up['users/' + uid + '/name'] = name;
    if (email) up['users/' + uid + '/email'] = email;
    await db.ref().update(up);
  }

  if ($('#register')) {
    $('#register').addEventListener('submit', async e => {
      e.preventDefault();
      const name = $('#r-name').value.trim();
      const username = $('#r-user').value.trim().toLowerCase();
      const email = $('#r-email').value.trim().toLowerCase();
      const p1 = $('#r-pass').value;
      const p2 = $('#r-pass2').value;
      const btn = $('#r-btn');
      const bad = t => setMsg('#r-err', t, 'bad');
      if (name.length < 2) return bad('Enter your full name.');
      if (!UN_RE.test(username)) return bad('Username must be 3–20 letters, numbers, dot or underscore.');
      if (!email.includes('@')) return bad('Enter a valid email address.');
      if (p1.length < 8) return bad('Password must be at least 8 characters.');
      if (p1 !== p2) return bad('Passwords do not match.');
      setMsg('#r-err', '');
      btn.disabled = true;
      btn.textContent = 'Creating…';
      registering = true;
      try {
        const cred = await auth.createUserWithEmailAndPassword(email, p1);
        const st = await checkName(username, null);
        if (st !== 'ok') {
          await cred.user.delete().catch(() => {});
          registering = false;
          btn.disabled = false;
          btn.textContent = 'Create Account';
          return bad('That username is already taken.');
        }
        await cred.user.updateProfile({ displayName: name }).catch(() => {});
        await setUsername(cred.user.uid, username, null, name, email);
        store.set('cognito.un.' + cred.user.uid, username);
        registering = false;
        btn.disabled = false;
        btn.textContent = 'Create Account';
        await routeAuth(cred.user);
      } catch (err) {
        registering = false;
        btn.disabled = false;
        btn.textContent = 'Create Account';
        bad(errText(err, 'Couldn’t create account.'));
      }
    });
  }

  if ($('#gate')) {
    $('#gate').addEventListener('submit', async e => {
      e.preventDefault();
      const user = auth.currentUser;
      if (!user) return;
      const name = $('#g-name').value.trim();
      const u = $('#g-user').value.trim().toLowerCase();
      const btn = $('#g-btn');
      if (name.length < 2) return setMsg('#g-msg', 'Enter your display name.', 'bad');
      if (!UN_RE.test(u)) return setMsg('#g-msg', 'Username must be 3–20 letters, numbers, dot or underscore.', 'bad');
      btn.disabled = true;
      btn.textContent = 'Saving…';
      try {
        const st = await checkName(u, null);
        if (st !== 'ok') return setMsg('#g-msg', 'That username is already taken.', 'bad');
        await user.updateProfile({ displayName: name }).catch(() => {});
        await setUsername(user.uid, u, null, name, user.email || '');
        store.set('cognito.un.' + user.uid, u);
        await routeAuth(user);
      } catch (err) {
        setMsg('#g-msg', errText(err, 'Couldn’t save profile.'), 'bad');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Continue';
      }
    });
  }
  if ($('#g-out')) $('#g-out').addEventListener('click', () => auth.signOut());

  async function routeAuth(user) {
    const seq = ++authSeq;
    if (!user) { stopSession(); showPanel('login'); return; }
    const off = await onceWithTimeout(db.ref('disabled/' + user.uid), 2200).then(x => x && x.val() === true).catch(() => false);
    if (seq !== authSeq) return;
    if (off) {
      await auth.signOut().catch(() => {});
      setTimeout(() => authMsg('Your account has been disabled by the administrator.'), 150);
      return;
    }
    let un = store.get('cognito.un.' + user.uid) || null;
    if (!un) {
      try {
        const snap = await onceWithTimeout(db.ref('users/' + user.uid + '/username'), 2200);
        un = snap && snap.val();
        if (un) store.set('cognito.un.' + user.uid, un);
      } catch (e) { onDenied(e); }
    }
    if (seq !== authSeq) return;
    if (!un) {
      const fallbackUn = String(user.displayName || (user.email || 'member').split('@')[0])
        .toLowerCase()
        .replace(/[^a-z0-9_.]/g, '')
        .slice(0, 20);
      if (fallbackUn.length >= 3) {
        un = fallbackUn;
        store.set('cognito.un.' + user.uid, un);
        setUsername(user.uid, un, null, user.displayName || fallbackUn, user.email || '').catch(() => {});
      } else {
        showPanel('gate');
        if ($('#g-name')) $('#g-name').value = user.displayName || (user.email || '').split('@')[0];
        if ($('#g-user')) $('#g-user').value = '';
        return;
      }
    }
    startSession(user);
  }

  /* ═══ Session Start & Realtime Sync ═══ */
  function startSession(user) {
    if (S.me && S.me.uid === user.uid) {
      $('#auth').hidden = true;
      $('#app').hidden = false;
      $('#boot').hidden = true;
      return;
    }
    S.me = {
      uid: user.uid,
      email: user.email || '',
      name: user.displayName || (user.email || 'Me').split('@')[0]
    };
    loadDeletedAndClearedChats();
    OrbiaWhatsAppCache.hydrateMetadataSnapshot(S.me.uid);
    $('#boot').hidden = true;
    $('#auth').hidden = true;
    $('#app').hidden = false;
    scheduleListRender();
    paintPeople();
    paintProfile();

    listen(db.ref('.info/serverTimeOffset'), 'value', s => { serverOffset = Number(s.val() || 0); });
    db.ref('users/' + S.me.uid + '/name').set(S.me.name).catch(() => {});
    if (S.me.email) db.ref('users/' + S.me.uid + '/email').set(S.me.email).catch(() => {});
    watchUser(S.me.uid);
    initPresence();

    // Watch all groups so the Search page can search Groups immediately!
    const allGroupsRef = db.ref('groups');
    const onGrpEntry = s => {
      const gid = s.key;
      const v = s.val();
      if (gid && v) {
        S.groups.set(gid, { id: gid, ...v });
      }
      if (S.tab === 'search') renderSearchOnlyPage();
      scheduleListRender();
    };
    listen(allGroupsRef, 'child_added', onGrpEntry);
    listen(allGroupsRef, 'child_changed', onGrpEntry);
    listen(allGroupsRef, 'child_removed', s => {
      S.groups.delete(s.key);
      if (S.tab === 'search') renderSearchOnlyPage();
      scheduleListRender();
    });

    listen(db.ref('settings/' + S.me.uid + '/clearedChats'), 'value', s => {
      const v = s.val() || {};
      Object.entries(v).forEach(([peerId, ts]) => {
        const curClr = S.clearedChats.get(peerId) || 0;
        if (Number(ts || 0) > curClr) S.clearedChats.set(peerId, Number(ts));
      });
      saveClearedChats();
      if (S.cur && S.cur.renderChatMessages) S.cur.renderChatMessages();
      scheduleListRender();
    });

    listen(db.ref('settings/' + S.me.uid + '/chatBgs'), 'value', s => {
      const v = s.val() || {};
      Object.entries(v).forEach(([peerId, bg]) => {
        if (bg && !S.chatBgs.has(peerId)) S.chatBgs.set(peerId, String(bg));
      });
      saveChatBgs();
      applyActiveChatWallpaper();
    });

    let chatIdxReady = false;
    setTimeout(() => { chatIdxReady = true; }, 1100);

    const chatsRef = db.ref('userChats/' + S.me.uid);
    const onChatIdx = s => {
      const peerId = s.key;
      const val = s.val() || {};
      const prev = S.index.get(peerId);
      watchUser(peerId);
      if (!isGroup(peerId)) {
        watchPresence(peerId);
        if (window.__orbiaWatchContactCalls) window.__orbiaWatchContactCalls(peerId);
      }
      const lastStr = String(val.last || '');
      if (lastStr === 'Call connected' && val.from && val.from !== S.me.uid) {
        if (window.__cognitoOnRemoteCallConnected) window.__cognitoOnRemoteCallConnected(peerId);
      }
      if ((lastStr.startsWith('Incoming video call|') || lastStr.startsWith('Incoming voice call|')) && val.from && val.from !== S.me.uid) {
        const parts = lastStr.split('|');
        const cId = parts[1];
        if (cId && window.__orbiaTriggerIncomingCallCheck) {
          window.__orbiaTriggerIncomingCallCheck(peerId, cId);
        }
      }
      const delAt = Math.max(S.deletedChats.get(peerId) || 0, S.clearedChats.get(peerId) || 0);
      if (delAt && Number(val.ts || 0) > delAt + 1500) {
        S.deletedChats.delete(peerId);
        saveDeletedChats();
      }
      // Play Message Receive Ring when a new message arrives in background chat list!
      if (chatIdxReady && val.from && val.from !== S.me.uid && (!prev || Number(val.ts || 0) > Number(prev.ts || 0)) && !val.muted) {
        if (!S.cur || S.cur.uid !== peerId) {
          playMessageReceiveRing(peerId);
        }
      }
      S.index.set(peerId, val);
      OrbiaWhatsAppCache.saveMetadataSnapshot(S.me.uid);
      scheduleListRender();
      paintBadges();
    };
    listen(chatsRef, 'child_added', onChatIdx);
    listen(chatsRef, 'child_changed', onChatIdx);
    listen(chatsRef, 'child_removed', s => {
      S.index.delete(s.key);
      scheduleListRender();
      paintBadges();
    });

    const contactsRef = db.ref('contacts/' + S.me.uid);
    const onContact = s => {
      const peerId = s.key;
      S.contacts.set(peerId, s.val());
      OrbiaWhatsAppCache.saveMetadataSnapshot(S.me.uid);
      S.incoming.delete(peerId);
      S.sent.delete(peerId);
      watchUser(peerId);
      watchPresence(peerId);
      if (window.__orbiaWatchContactCalls) window.__orbiaWatchContactCalls(peerId);
      paintPeople();
      renderSearchOnlyPage();
      paintProfile();
      paintComposer();
      scheduleListRender();
    };
    listen(contactsRef, 'child_added', onContact);
    listen(contactsRef, 'child_removed', s => {
      S.contacts.delete(s.key);
      paintPeople();
      renderSearchOnlyPage();
      paintProfile();
      paintComposer();
      scheduleListRender();
    });

    const reqsRef = db.ref('requests/' + S.me.uid);
    const onReq = s => {
      const v = s.val() || {};
      if (v.status === 'pending') {
        S.incoming.set(s.key, v);
        watchUser(s.key);
      } else {
        S.incoming.delete(s.key);
      }
      paintPeople();
      paintBadges();
    };
    listen(reqsRef, 'child_added', onReq);
    listen(reqsRef, 'child_changed', onReq);
    listen(reqsRef, 'child_removed', s => {
      S.incoming.delete(s.key);
      paintPeople();
      paintBadges();
    });

    const nfcRef = db.ref('nfcTap');
    const onNfcEntry = s => {
      const peerUid = s.key;
      const v = s.val() || {};
      if (!peerUid || !S.me || peerUid === S.me.uid || S.blocked.has(peerUid)) return;
      if (!S.users.has(peerUid) && (v.username || v.name)) {
        S.users.set(peerUid, { uid: peerUid, name: v.name || v.username || 'Member', username: v.username || '' });
      }
      watchUser(peerUid);
      if (v.targetUid === S.me.uid && Math.abs(nowMs() - (v.ts || 0)) < 45000 && !S.contacts.has(peerUid)) {
        S.incoming.set(peerUid, { ts: v.ts || nowMs(), status: 'pending' });
        vibrate3Times([85, 70, 85, 70, 120]);
        toast('📡 Nearby NFC request from ' + nameOf(peerUid) + '!');
        paintPeople();
        paintBadges();
      }
      const dlg = $('#dlg-namedrop');
      if (dlg && dlg.open) renderConnectOrbitNodes();
    };
    listen(nfcRef, 'child_added', onNfcEntry);
    listen(nfcRef, 'child_changed', onNfcEntry);
    listen(nfcRef, 'child_removed', () => {
      const dlg = $('#dlg-namedrop');
      if (dlg && dlg.open) renderConnectOrbitNodes();
    });

    const blocksRef = db.ref('blocks/' + S.me.uid);
    listen(blocksRef, 'child_added', s => { S.blocked.set(s.key, s.val()); watchUser(s.key); paintProfile(); scheduleListRender(); });
    listen(blocksRef, 'child_removed', s => { S.blocked.delete(s.key); paintProfile(); scheduleListRender(); });

    const disRef = db.ref('disabled');
    listen(disRef, 'child_added', s => { if (s.val() === true) S.disabled.add(s.key); else S.disabled.delete(s.key); });
    listen(disRef, 'child_changed', s => { if (s.val() === true) S.disabled.add(s.key); else S.disabled.delete(s.key); });
    listen(disRef, 'child_removed', s => { S.disabled.delete(s.key); });

    listen(db.ref('appUpdate'), 'value', s => {
      S.appUpdate = s.val() || null;
      paintProfile();
    });

    listen(db.ref('admins/' + S.me.uid), 'value', s => {
      const was = S.isAdmin;
      S.isAdmin = s.val() === true;
      if (S.isAdmin && !was) {
        watchAllUsersForAdmin();
      }
      paintProfile();
    });

    Promise.all([chatsRef.once('value'), contactsRef.once('value'), reqsRef.once('value')]).then(() => {
      S.ready = true;
      paintComposer();
      scheduleListRender();
      paintPeople();
      paintProfile();
    }).catch(() => { S.ready = true; });

    paintProfile();
    scheduleListRender();
    route();
  }

  function stopSession() {
    clearInterval(presenceTimer);
    clearInterval(presenceSweepTimer);
    offs.forEach(fn => { try { fn(); } catch {} });
    offs = [];
    watchedUsers.forEach(fn => { try { fn(); } catch {} });
    watchedUsers.clear();
    presOffs.forEach(fn => { try { fn(); } catch {} });
    presOffs.clear();
    groupOffs.forEach(fn => { try { fn(); } catch {} });
    groupOffs.clear();
    watchedContactCallPeers.clear();
    closeChat();
    S.me = null;
    S.ready = false;
    S.index.clear();
    S.contacts.clear();
    S.incoming.clear();
    if ($('#list')) $('#list').textContent = '';
    if ($('#app')) $('#app').hidden = true;
    if ($('#auth')) $('#auth').hidden = false;
  }

  async function signOut() {
    clearInterval(presenceTimer);
    clearInterval(presenceSweepTimer);
    if (S.me) {
      const uid = S.me.uid;
      if (S.cur && S.cur.uid) {
        const cid = isGroup(S.cur.uid) ? S.cur.uid : chatId(uid, S.cur.uid);
        db.ref('chats/' + cid + '/active/' + uid).remove().catch(() => {});
        db.ref('chats/' + cid + '/typing/' + uid).remove().catch(() => {});
      }
      db.ref('nfcTap/' + uid).remove().catch(() => {});
      const offData = { online: false, lastSeen: TS };
      await Promise.all([
        db.ref('presence/' + uid).set(offData).catch(() => {}),
        db.ref('presencePub/' + uid).set(offData).catch(() => {})
      ]);
      db.ref('presence/' + uid).onDisconnect().cancel().catch(() => {});
      db.ref('presencePub/' + uid).onDisconnect().cancel().catch(() => {});
    }
    await auth.signOut();
  }

  /* ═══ Navigation & Routing (4 Pages: 1 Messages | 2 People | 3 Search + NFC Scan | 4 Settings) ═══ */
  function showTab(t) {
    S.tab = t;
    if ($('#v-list')) $('#v-list').hidden = t !== 'chats';
    if ($('#v-people')) $('#v-people').hidden = t !== 'people';
    if ($('#v-search')) $('#v-search').hidden = t !== 'search';
    if ($('#v-profile')) $('#v-profile').hidden = t !== 'me';
    $$('#nav .tab').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    if (t === 'people') paintPeople();
    if (t === 'search') {
      renderSearchOnlyPage();
      setTimeout(() => { if ($('#search-only-inp')) $('#search-only-inp').focus(); }, 60);
    }
    if (t === 'me') paintProfile();
  }

  function nav(hash) {
    if (location.hash !== hash) history.pushState(null, '', hash);
    route();
  }

  function route() {
    if (!S.me) return;
    closePicker();
    closeEmojiPopover();
    closeUserProfileScreen();
    const h = location.hash.replace(/^#\/?/, '');
    const app = $('#app');
    const m = h.match(/^u\/(.+)$/);
    if (m) {
      const targetId = decodeURIComponent(m[1]);
      app.dataset.view = 'chat';
      openChat(targetId);
      return;
    }
    app.dataset.view = 'list';
    if (mobile()) closeChat();
    if (h === 'people') { showTab('people'); return; }
    if (h === 'search') { showTab('search'); return; }
    if (h === 'me' || h === 'settings') { showTab('me'); return; }
    showTab('chats');
    scheduleListRender();
  }

  window.addEventListener('popstate', route);
  window.addEventListener('hashchange', route);
  $$('#nav .tab').forEach(b => {
    b.addEventListener('click', () => {
      triggerSingleTouchHaptic(10);
      closePicker();
      closeEmojiPopover();
      closeUserProfileScreen();
      const target = b.dataset.t;
      nav(target === 'chats' ? '#/' : '#/' + target);
    });
  });

  function paintBadges() {
    let unreadTotal = 0;
    S.index.forEach((v, k) => {
      const delAt = Math.max(S.deletedChats.get(k) || 0, S.clearedChats.get(k) || 0);
      if (delAt && Number(v.ts || 0) <= delAt + 1500) return;
      if (!S.blocked.has(k) && (v.unread || 0) > 0) {
        unreadTotal += Number(v.unread || 0);
      }
    });
    const bChats = $('#tb-chats');
    if (bChats) {
      bChats.hidden = unreadTotal <= 0;
      bChats.textContent = unreadTotal > 99 ? '99+' : String(unreadTotal);
    }
    const bPeople = $('#tb-people');
    if (bPeople) {
      bPeople.hidden = S.incoming.size <= 0;
      bPeople.textContent = String(S.incoming.size);
    }
  }

  /* ═══ 1. Messages List (#v-list) ═══ */
  let listRaf = 0;
  function scheduleListRender() {
    if (!listRaf) {
      listRaf = raf(() => {
        listRaf = 0;
        renderList();
      });
    }
  }

  function formatPreviewText(raw, peerUid) {
    const clrAt = S.clearedChats.get(peerUid) || 0;
    const ix = S.index.get(peerUid) || {};
    if (clrAt && Number(ix.ts || 0) <= clrAt + 1500) return 'Tap to start messaging';
    const s = String(raw || '').trim();
    if (!s) return 'Tap to start messaging';
    if (s.startsWith('Incoming video call|')) return '📹 FaceTime Video';
    if (s.startsWith('Incoming voice call|')) return '📞 Orbia Audio Call';
    if (s.startsWith(CALL_PREFIX)) {
      const co = parseCallPayload(s);
      if (co) return (co.type === 'video' ? '📹 FaceTime Video' : '📞 Orbia Audio Call') + (co.state === 'declined' ? ' · Missed' : '');
      return '📞 Call';
    }
    if (isGroup(peerUid) && ix.senderName && ix.from !== (S.me && S.me.uid)) {
      return firstName(ix.senderName) + ': ' + s;
    }
    return s;
  }

  function renderList() {
    const box = $('#list');
    const empty = $('#list-empty');
    if (!box || !S.me) return;

    const q = (S.chatQ || '').trim().toLowerCase();
    const allIds = new Set([...S.index.keys(), ...S.contacts.keys()]);
    const items = [];
    allIds.forEach(uid => {
      if (!uid || uid === S.me.uid || S.blocked.has(uid) || S.disabled.has(uid)) return;
      const delAt = S.deletedChats.get(uid) || 0;
      const ix = S.index.get(uid);
      if (delAt && (!ix || Number(ix.ts || 0) <= delAt + 1500)) return;

      const meta = ix || { ts: S.contacts.get(uid) || 0, last: '', unread: 0 };
      const grp = isGroup(uid);
      if (grp) {
        const gObj = S.groups.get(uid);
        if (!gObj || !gObj.members || !gObj.members[S.me.uid]) return;
      }
      const unread = Number(meta.unread || 0);
      if (S.msgFilter === 'unread' && unread <= 0) return;
      if (S.msgFilter === 'groups' && !grp) return;
      if (q) {
        const nm = nameOf(uid).toLowerCase();
        const u = S.users.get(uid) || {};
        const un = String(u.username || '').toLowerCase();
        const pv = String(meta.last || '').toLowerCase();
        if (!nm.includes(q) && !un.includes(q) && !pv.includes(q)) return;
      }
      items.push({ uid, ix: meta, grp, unread, pinned: !!meta.pinned, ts: Number(meta.ts || 0) });
    });

    items.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return (b.ts || 0) - (a.ts || 0);
    });

    box.textContent = '';
    if (!items.length) {
      if (empty) {
        empty.hidden = false;
        empty.innerHTML = S.msgFilter === 'unread'
          ? '<strong>No unread messages</strong>You’re all caught up.'
          : (S.msgFilter === 'groups'
            ? '<strong>No group chats yet</strong>Tap the compose icon in the top right to create a group.'
            : '<strong>No conversations yet</strong>Open People or Search to connect with friends.');
      }
      return;
    }
    if (empty) empty.hidden = true;

    items.forEach(({ uid, ix, unread, pinned, ts }) => {
      const row = document.createElement('div');
      row.className = 'row imsg-row' + (unread > 0 ? ' unread' : '') + (S.cur && S.cur.uid === uid ? ' active' : '');
      row.dataset.uid = uid;

      if (S.editMode) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'imsg-row-del-circle';
        delBtn.innerHTML = '−';
        delBtn.title = 'Delete conversation';
        delBtn.addEventListener('click', e => {
          e.stopPropagation();
          deleteConversation(uid);
        });
        row.appendChild(delBtn);
      }

      row.appendChild(avw(uid, 52));

      const body = document.createElement('div');
      body.className = 'rbody';

      const topLine = document.createElement('div');
      topLine.className = 'rtop';

      const nameEl = document.createElement('span');
      nameEl.className = 'rname';
      paintName(nameEl, uid);

      const timeEl = document.createElement('span');
      timeEl.className = 'rtime';
      const clrAt = S.clearedChats.get(uid) || 0;
      timeEl.textContent = (clrAt && ts <= clrAt + 1500) ? '' : formatListTime(ts);

      topLine.append(nameEl, timeEl);

      const botLine = document.createElement('div');
      botLine.className = 'rbot';

      const prevEl = document.createElement('span');
      prevEl.className = 'rprev';
      prevEl.textContent = formatPreviewText(ix.last, uid);

      const rightInd = document.createElement('span');
      rightInd.className = 'r-indicators';
      if (pinned) {
        const pinIc = document.createElement('span');
        pinIc.className = 'r-pin-ic';
        pinIc.innerHTML = '<svg class="ic"><use href="#i-pin"/></svg>';
        rightInd.appendChild(pinIc);
      }
      if (ix.muted) {
        const muteIc = document.createElement('span');
        muteIc.className = 'r-mute-ic';
        muteIc.innerHTML = '<svg class="ic"><use href="#i-bell-off"/></svg>';
        rightInd.appendChild(muteIc);
      }
      if (unread > 0) {
        const dot = document.createElement('span');
        dot.className = 'imsg-unread-dot';
        dot.title = unread + ' unread';
        rightInd.appendChild(dot);
      }

      botLine.append(prevEl, rightInd);
      body.append(topLine, botLine);
      row.appendChild(body);

      row.addEventListener('click', () => {
        if (S.editMode) {
          deleteConversation(uid);
          return;
        }
        triggerSingleTouchHaptic(8);
        nav('#/u/' + encodeURIComponent(uid));
      });
      row.addEventListener('contextmenu', e => {
        e.preventDefault();
        openRowMenu(uid);
      });

      box.appendChild(row);
    });
  }

  $$('#msg-chips-row .cognito-pill-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      triggerSingleTouchHaptic(8);
      S.msgFilter = btn.dataset.mc || 'all';
      $$('#msg-chips-row .cognito-pill-chip').forEach(b => b.classList.toggle('on', b.dataset.mc === S.msgFilter));
      renderList();
    });
  });

  if ($('#chat-q')) {
    $('#chat-q').addEventListener('input', e => {
      S.chatQ = e.target.value;
      if ($('#chat-q-clear')) $('#chat-q-clear').hidden = !S.chatQ;
      renderList();
    });
  }
  if ($('#chat-q-clear')) {
    $('#chat-q-clear').addEventListener('click', () => {
      S.chatQ = '';
      if ($('#chat-q')) $('#chat-q').value = '';
      $('#chat-q-clear').hidden = true;
      renderList();
    });
  }
  if ($('#msg-edit-btn')) {
    $('#msg-edit-btn').addEventListener('click', () => {
      triggerSingleTouchHaptic(8);
      S.editMode = !S.editMode;
      $('#msg-edit-btn').textContent = S.editMode ? 'Done' : 'Edit';
      renderList();
    });
  }

  function openRowMenu(uid) {
    rowMenuUid = uid;
    const ix = S.index.get(uid) || {};
    if ($('#rc-title')) $('#rc-title').textContent = nameOf(uid);
    if ($('#rc-pin')) $('#rc-pin').textContent = ix.pinned ? 'Unpin Conversation' : 'Pin to Top 📌';
    const dlg = $('#dlg-row-chat');
    if (dlg && !dlg.open) dlg.showModal();
  }
  if ($('#rc-x')) $('#rc-x').addEventListener('click', () => $('#dlg-row-chat').close());
  if ($('#rc-no')) $('#rc-no').addEventListener('click', () => $('#dlg-row-chat').close());
  if ($('#rc-pin')) {
    $('#rc-pin').addEventListener('click', async () => {
      const u = rowMenuUid;
      $('#dlg-row-chat').close();
      if (!u || !S.me) return;
      const ix = S.index.get(u) || {};
      await db.ref('userChats/' + S.me.uid + '/' + u + '/pinned').set(!ix.pinned).catch(onDenied);
    });
  }
  if ($('#rc-profile')) {
    $('#rc-profile').addEventListener('click', () => {
      const u = rowMenuUid;
      $('#dlg-row-chat').close();
      if (u) openUserProfile(u);
    });
  }
  if ($('#rc-del')) {
    $('#rc-del').addEventListener('click', () => {
      const u = rowMenuUid;
      $('#dlg-row-chat').close();
      if (u) deleteConversation(u);
    });
  }

  async function deleteConversation(peerUid) {
    if (!peerUid || !S.me) return;
    if (!(await ask('Delete conversation?', 'This deletes this chat and clears its message history so old messages will not reappear.', 'Delete'))) return;
    const me = S.me.uid;
    const cutMs = nowMs();
    S.deletedChats.set(peerUid, cutMs);
    S.clearedChats.set(peerUid, cutMs);
    saveDeletedChats();
    saveClearedChats();
    S.index.delete(peerUid);
    if (S.cur && S.cur.uid === peerUid) {
      S.cur.msgs.clear();
      backToList();
    }
    renderList();
    paintBadges();
    await Promise.all([
      db.ref('userChats/' + me + '/' + peerUid).remove().catch(onDenied),
      db.ref('settings/' + me + '/clearedChats/' + peerUid).set(TS).catch(() => {})
    ]);
    toast('Conversation deleted');
  }

  async function clearChatMessagesOnly(peerUid) {
    if (!peerUid || !S.me) return;
    if (!(await ask('Clear chat history?', 'All previous messages in this conversation will be cleared for you.', 'Clear'))) return;
    const me = S.me.uid;
    const cutMs = nowMs();
    S.clearedChats.set(peerUid, cutMs);
    saveClearedChats();
    if (S.cur && S.cur.uid === peerUid) {
      S.cur.msgs.clear();
      if (S.cur.renderChatMessages) S.cur.renderChatMessages();
    }
    await Promise.all([
      db.ref('settings/' + me + '/clearedChats/' + peerUid).set(TS).catch(() => {}),
      db.ref('userChats/' + me + '/' + peerUid).update({ last: '', unread: 0 }).catch(() => {})
    ]);
    scheduleListRender();
    toast('Chat history cleared');
  }

  /* ═══ 4. Tap-on-Bubble Options Picker (#picker) ═══ */
  function openMessagePicker(key, m, anchorEl) {
    if (!S.cur || !S.me || !key || !m) return;
    triggerSingleTouchHaptic(14);
    const mine = m.uid === S.me.uid;
    const pk = $('#picker');
    const bd = $('#picker-backdrop');
    if (!pk || !bd) return;

    const myRx = (m.reactions && m.reactions[S.me.uid]) || '';
    const EMOJIS = ['❤️', '👍', '👎', '😂', '😮', '😢', '🔥', '💜'];

    pk.innerHTML = `
      <div class="pk-emoji-bar">
        ${EMOJIS.map(em => `<button type="button" class="pk-em-btn ${myRx === em ? 'on' : ''}" data-em="${em}">${em}</button>`).join('')}
      </div>
      <div class="pk-menu-list">
        <button type="button" class="pk-item" id="pk-reply"><svg class="ic"><use href="#i-reply"/></svg><span>Reply</span></button>
        ${m.text ? `<button type="button" class="pk-item" id="pk-copy"><svg class="ic"><use href="#i-copy"/></svg><span>Copy</span></button>` : ''}
        ${mine && m.text ? `<button type="button" class="pk-item" id="pk-edit"><svg class="ic"><use href="#i-edit"/></svg><span>Edit</span></button>` : ''}
        <button type="button" class="pk-item" id="pk-pin"><svg class="ic"><use href="#i-pin"/></svg><span>Pin</span></button>
        ${mine ? `<button type="button" class="pk-item danger" id="pk-unsend"><svg class="ic"><use href="#i-trash"/></svg><span>Unsend</span></button>` : ''}
      </div>
    `;

    bd.hidden = false;
    pk.hidden = false;

    if (anchorEl) {
      const r = anchorEl.getBoundingClientRect();
      const top = Math.max(64, Math.min(window.innerHeight - 280, r.top - 52));
      const left = Math.max(12, Math.min(window.innerWidth - 268, mine ? r.right - 254 : r.left));
      pk.style.top = top + 'px';
      pk.style.left = left + 'px';
    }

    $$('.pk-em-btn', pk).forEach(btn => {
      btn.addEventListener('click', () => {
        const em = btn.dataset.em;
        closePicker();
        toggleMessageReaction(key, m, em);
      });
    });

    if ($('#pk-reply', pk)) {
      $('#pk-reply', pk).addEventListener('click', () => {
        closePicker();
        startReplyTo(key, m);
      });
    }
    if ($('#pk-copy', pk)) {
      $('#pk-copy', pk).addEventListener('click', () => {
        closePicker();
        if (navigator.clipboard && m.text) navigator.clipboard.writeText(m.text).catch(() => {});
        toast('Copied to clipboard');
      });
    }
    if ($('#pk-edit', pk)) {
      $('#pk-edit', pk).addEventListener('click', () => {
        closePicker();
        startEditMessage(key, m);
      });
    }
    if ($('#pk-pin', pk)) {
      $('#pk-pin', pk).addEventListener('click', () => {
        closePicker();
        pinMessageInChat(key, m);
      });
    }
    if ($('#pk-unsend', pk)) {
      $('#pk-unsend', pk).addEventListener('click', () => {
        closePicker();
        promptUnsendMessage(key);
      });
    }
  }

  function closePicker() {
    if ($('#picker')) $('#picker').hidden = true;
    if ($('#picker-backdrop')) $('#picker-backdrop').hidden = true;
  }
  if ($('#picker-backdrop')) $('#picker-backdrop').addEventListener('click', closePicker);

  async function toggleMessageReaction(key, m, emoji) {
    if (!S.cur || !S.me || !key) return;
    triggerSingleTouchHaptic(14);
    const cid = S.cur.cid;
    const myUid = S.me.uid;
    const curRx = (m.reactions && m.reactions[myUid]) || null;
    const nextVal = curRx === emoji ? null : emoji;
    if (!m.reactions) m.reactions = {};
    if (nextVal) m.reactions[myUid] = nextVal;
    else delete m.reactions[myUid];
    S.cur.msgs.set(key, m);
    if (S.cur.renderChatMessages) S.cur.renderChatMessages();
    if (nextVal === '❤️' || nextVal === '💜') {
      const rxUsers = Object.keys(m.reactions || {}).filter(u => m.reactions[u] === '❤️' || m.reactions[u] === '💜');
      if (rxUsers.length >= 2) {
        triggerHeartClimaxBurst();
      }
    }
    await db.ref('chats/' + cid + '/messages/' + key + '/reactions/' + myUid).set(nextVal).catch(onDenied);
  }

  function startReplyTo(key, m) {
    if (!S.cur) return;
    S.cur.editingKey = null;
    S.cur.replyingTo = { key, uid: m.uid, name: nameOf(m.uid), text: m.text || '📷 Photo' };
    if ($('#ctx-title')) $('#ctx-title').textContent = 'Replying to ' + S.cur.replyingTo.name;
    if ($('#ctx-text')) $('#ctx-text').textContent = S.cur.replyingTo.text;
    if ($('#ctx-bar')) $('#ctx-bar').hidden = false;
    if ($('#in')) $('#in').focus();
  }

  function startEditMessage(key, m) {
    if (!S.cur || !m || !m.text) return;
    S.cur.replyingTo = null;
    S.cur.editingKey = key;
    if ($('#ctx-title')) $('#ctx-title').textContent = 'Editing message';
    if ($('#ctx-text')) $('#ctx-text').textContent = m.text;
    if ($('#ctx-bar')) $('#ctx-bar').hidden = false;
    const inp = $('#in');
    if (inp) {
      inp.value = m.text;
      syncSendButtonState();
      inp.focus();
    }
  }

  function clearCtxBar() {
    if (S.cur) {
      S.cur.replyingTo = null;
      S.cur.editingKey = null;
    }
    if ($('#ctx-bar')) $('#ctx-bar').hidden = true;
  }
  if ($('#ctx-x')) $('#ctx-x').addEventListener('click', clearCtxBar);

  async function pinMessageInChat(key, m) {
    if (!S.cur || !S.me) return;
    const payload = { key, text: m.text || '📷 Photo', uid: m.uid, ts: TS };
    await db.ref('chats/' + S.cur.cid + '/pinnedMsg').set(payload).catch(onDenied);
    toast('Message pinned 📌');
  }
  if ($('#pin-bar-x')) {
    $('#pin-bar-x').addEventListener('click', async () => {
      if (!S.cur) return;
      await db.ref('chats/' + S.cur.cid + '/pinnedMsg').remove().catch(onDenied);
    });
  }

  /* ═══ 5. Conversation View (#conv) ═══ */
  function paintChatHeader() {
    if (!S.cur || !S.me) return;
    const uid = S.cur.uid;
    const grp = isGroup(uid);
    const avSlot = $('#c-av');
    if (avSlot) {
      avSlot.replaceChildren(avw(uid, 42));
    }
    const nameEl = $('#c-name');
    if (nameEl) paintName(nameEl, uid);

    const stEl = $('#c-status');
    if (stEl) {
      if (grp) {
        const g = S.groups.get(uid) || {};
        const cnt = Object.keys(g.members || {}).length;
        stEl.textContent = cnt ? cnt + ' members' : 'Group';
        stEl.hidden = false;
      } else {
        const p = S.presence.get(uid) || S.presencePub.get(uid);
        const on = isOnline(uid);
        if (on) {
          stEl.textContent = '';
          stEl.hidden = true;
        } else if (p && p.lastSeen) {
          stEl.textContent = 'Last seen ' + seenText(p.lastSeen);
          stEl.hidden = false;
        } else {
          stEl.textContent = '';
          stEl.hidden = true;
        }
      }
    }
    const callActs = $('#c-call-actions');
    if (callActs) callActs.hidden = grp;
  }

  function paintComposer() {
    const comp = $('#composer');
    const notice = $('#notice');
    if (!comp || !notice) return;
    if (!S.cur || !S.me) {
      comp.hidden = true;
      notice.hidden = true;
      return;
    }
    const uid = S.cur.uid;
    if (S.blocked.has(uid)) {
      comp.hidden = true;
      notice.hidden = false;
      $('#notice-t').textContent = 'You blocked ' + nameOf(uid);
      $('#notice-b').textContent = 'Unblock';
      $('#notice-b').onclick = () => unblockUser(uid);
      return;
    }
    comp.hidden = false;
    notice.hidden = true;
  }

  function syncSendButtonState() {
    const inp = $('#in');
    const hasText = !!(inp && inp.value.trim().length > 0);
    const hasMedia = !!pendingPhotoDataUrl;
    const canSend = hasText || hasMedia;
    const sendBtn = $('#send');
    if (sendBtn) {
      sendBtn.disabled = !canSend;
      sendBtn.classList.toggle('ready', canSend);
    }
  }

  function syncTypingRow() {
    const msgsEl = $('#msgs');
    if (!msgsEl || !S.cur) return;
    let tr = $('#typing-row', msgsEl);
    const show = !isGroup(S.cur.uid) && isOnline(S.cur.uid) && !!S.cur.typing;
    if (!show) {
      if (tr) tr.remove();
      return;
    }
    if (!tr) {
      tr = document.createElement('div');
      tr.id = 'typing-row';
      tr.className = 'imsg-typing-row';
      tr.innerHTML = '<div class="imsg-typing-bubble"><span></span><span></span><span></span></div>';
      msgsEl.appendChild(tr);
      msgsEl.scrollTop = msgsEl.scrollHeight;
    }
  }

  function parseCallPayload(text) {
    if (!text || typeof text !== 'string' || !text.startsWith(CALL_PREFIX)) return null;
    try { return JSON.parse(text.slice(CALL_PREFIX.length)); } catch { return null; }
  }

  function buildMessageRow(key, m, isSeenByPeer = false, justArrived = false) {
    const mine = S.me && m.uid === S.me.uid;
    const callObj = parseCallPayload(m.text);

    if (callObj) {
      const isVid = callObj.type === 'video';
      const isDeclined = callObj.state === 'declined' || callObj.state === 'missed';
      const row = document.createElement('div');
      row.className = 'm ' + (mine ? 'me' : 'them') + ' call-log-row';
      row.dataset.key = key;

      const card = document.createElement('div');
      card.className = 'ios-call-chat-card' + (isDeclined ? ' missed' : '');
      card.innerHTML = `
        <span class="ios-call-ic-badge ${isDeclined ? 'missed' : ''}">
          <svg class="ic"><use href="${isVid ? '#i-video' : '#i-phone'}"/></svg>
        </span>
        <div class="ios-call-card-body">
          <strong>${isVid ? 'FaceTime Video' : 'Orbia Audio'}</strong>
          <small>${isDeclined ? (mine ? 'Cancelled / No Answer' : 'Missed Call · Tap to call back') : (mine ? 'Outgoing Call' : 'Incoming Call')} · ${formatClockTime(m.timestamp || m.ts || Date.now())}</small>
        </div>
      `;
      card.addEventListener('click', e => {
        e.stopPropagation();
        if (S.cur && !S.cur.grp) {
          window.__cognitoStartCall(S.cur.uid, isVid ? 'video' : 'audio');
        }
      });
      row.appendChild(card);
      return row;
    }

    const isHeartOnly = !m.th && (m.text === '💜' || m.text === '❤️');
    const imgSrc = m.th && safeImgSrc(m.th) ? safeImgSrc(m.th) : '';
    const hasImg = !!imgSrc;
    const hasCaption = !!(m.text && String(m.text).trim().length > 0);

    const row = document.createElement('div');
    row.className = 'm ' + (mine ? 'me' : 'them') + (isHeartOnly ? ' heart-only' : '') + (hasImg ? ' has-media' : '') + (hasImg && !hasCaption ? ' media-only' : '') + (justArrived && !mine ? ' msg-just-arrived' : '');
    row.dataset.key = key;

    const bub = document.createElement('div');
    bub.className = 'bub';

    if (S.cur && isGroup(S.cur.uid) && !mine) {
      const sender = document.createElement('div');
      sender.className = 'm-sender';
      sender.textContent = nameOf(m.uid);
      bub.appendChild(sender);
    }

    const repText = (m.replyToObj && m.replyToObj.text) || m.replyText || (m.replyTo && m.replyTo.text);
    if (repText) {
      const repName = (m.replyToObj && m.replyToObj.name) || (m.replyUid ? nameOf(m.replyUid) : 'Message');
      const q = document.createElement('div');
      q.className = 'm-reply-quote';
      q.innerHTML = `<strong>${String(repName).replace(/[<>&]/g, '')}</strong><span>${String(repText).slice(0, 90).replace(/[<>&]/g, '')}</span>`;
      bub.appendChild(q);
    }

    if (hasImg) {
      const mediaCard = document.createElement('div');
      mediaCard.className = 'imsg-media-card';
      const im = document.createElement('img');
      im.className = 'm-img';
      im.src = imgSrc;
      im.alt = 'Photo';
      im.loading = 'lazy';
      im.addEventListener('click', e => {
        e.stopPropagation();
        openPhotoViewer(im.src);
      });
      mediaCard.appendChild(im);
      bub.appendChild(mediaCard);
    }

    if (hasCaption) {
      const txt = document.createElement('span');
      txt.className = 'm-txt' + (isHeartOnly ? ' big-heart-anim' : '');
      txt.textContent = m.text;
      bub.appendChild(txt);
    }

    const meta = document.createElement('span');
    meta.className = 'm-meta' + (hasImg && !hasCaption ? ' media-overlay-meta' : '');
    if (m.edited) {
      const ed = document.createElement('span');
      ed.className = 'm-edited';
      ed.textContent = 'edited';
      meta.appendChild(ed);
    }
    const tm = document.createElement('span');
    tm.className = 'm-time';
    tm.textContent = formatClockTime(m.timestamp || m.ts || Date.now());
    meta.appendChild(tm);

    if (mine) {
      const statusLbl = document.createElement('span');
      statusLbl.className = 'm-delivery-status' + (isSeenByPeer ? ' seen' : '');
      statusLbl.textContent = isSeenByPeer ? '· Seen' : '· Delivered';
      meta.appendChild(statusLbl);
    }

    bub.appendChild(meta);

    if (m.reactions && typeof m.reactions === 'object') {
      const entries = Object.entries(m.reactions).filter(([, em]) => !!em);
      if (entries.length > 0) {
        const rxBar = document.createElement('div');
        rxBar.className = 'm-reactions-pill';
        const counts = new Map();
        entries.forEach(([, em]) => counts.set(em, (counts.get(em) || 0) + 1));
        counts.forEach((cnt, em) => {
          const sp = document.createElement('span');
          sp.textContent = cnt > 1 ? `${em} ${cnt}` : em;
          rxBar.appendChild(sp);
        });
        rxBar.addEventListener('click', e => {
          e.stopPropagation();
          openMessagePicker(key, m, bub);
        });
        bub.appendChild(rxBar);
      }
    }

    bub.addEventListener('click', e => {
      if (e.target.closest('.m-img')) return;
      e.stopPropagation();
      openMessagePicker(key, m, bub);
    });
    bub.addEventListener('contextmenu', e => {
      e.preventDefault();
      openMessagePicker(key, m, bub);
    });

    row.appendChild(bub);
    return row;
  }

  function promptUnsendMessage(key) {
    delMsgKey = key;
    const dlg = $('#dlg-msg');
    if (dlg && !dlg.open) dlg.showModal();
  }
  if ($('#dm-no')) $('#dm-no').addEventListener('click', () => $('#dlg-msg').close());
  if ($('#dm-all')) {
    $('#dm-all').addEventListener('click', async () => {
      const k = delMsgKey;
      $('#dlg-msg').close();
      if (!k || !S.cur || !S.me) return;
      const cid = S.cur.cid;
      await db.ref('chats/' + cid + '/messages/' + k).remove().catch(onDenied);
      S.cur.msgs.delete(k);
      if (S.cur.renderChatMessages) S.cur.renderChatMessages();
      toast('Message unsent');
    });
  }

  function openChat(uid) {
    if (!uid || !S.me) return;
    if (S.cur && S.cur.uid === uid) {
      $('#chat-empty').hidden = true;
      $('#conv').hidden = false;
      applyActiveChatWallpaper();
      return;
    }
    closeChat();
    watchUser(uid);
    if (!isGroup(uid)) {
      watchPresence(uid);
      if (window.__orbiaWatchContactCalls) window.__orbiaWatchContactCalls(uid);
    }

    const grp = isGroup(uid);
    const cid = grp ? uid : chatId(S.me.uid, uid);
    const cachedMsgs = OrbiaWhatsAppCache.getChatMessagesSync(cid);
    const c = {
      uid,
      cid,
      grp,
      offs: [],
      msgs: cachedMsgs,
      freshKeys: new Set(),
      partnerInChat: false,
      peerUnread: 0,
      typing: false,
      peerHeartHold: false,
      replyingTo: null,
      editingKey: null,
      renderChatMessages: null
    };
    S.cur = c;

    $('#chat-empty').hidden = true;
    $('#conv').hidden = false;
    if ($('#inchat-search-bar')) $('#inchat-search-bar').hidden = true;
    S.inChatSearchQ = '';
    paintChatHeader();
    paintComposer();
    syncSendButtonState();
    applyActiveChatWallpaper();

    if (!S.deletedChats.has(uid)) {
      db.ref('userChats/' + S.me.uid + '/' + uid + '/unread').set(0).catch(() => {});
    }

    const myActiveRef = db.ref('chats/' + cid + '/active/' + S.me.uid);
    myActiveRef.onDisconnect().remove().catch(() => {});
    myActiveRef.set(TS).catch(() => {});
    c.offs.push(() => myActiveRef.remove().catch(() => {}));

    const pinRef = db.ref('chats/' + cid + '/pinnedMsg');
    const onPin = s => {
      const v = s.val();
      const pb = $('#pin-bar');
      if (!pb) return;
      const clrAt = S.clearedChats.get(uid) || 0;
      const pinTs = Number((v && v.ts) || 0);
      const visible = !!(v && v.text && (!clrAt || !pinTs || pinTs > clrAt));
      pb.hidden = !visible;
      if (visible && $('#pin-bar-txt')) $('#pin-bar-txt').textContent = v.text;
    };
    pinRef.on('value', onPin, () => {});
    c.offs.push(() => pinRef.off('value', onPin));

    if (!grp) {
      const peerActiveRef = db.ref('chats/' + cid + '/active/' + uid);
      const onPeerAct = s => {
        c.partnerInChat = !!s.val();
        paintChatHeader();
        if (c.renderChatMessages) c.renderChatMessages();
      };
      peerActiveRef.on('value', onPeerAct, () => {});
      c.offs.push(() => peerActiveRef.off('value', onPeerAct));

      const peerUcRef = db.ref('userChats/' + uid + '/' + S.me.uid + '/unread');
      const onPeerUc = s => {
        c.peerUnread = Number(s.val() || 0);
        if (c.renderChatMessages) c.renderChatMessages();
      };
      peerUcRef.on('value', onPeerUc, () => {});
      c.offs.push(() => peerUcRef.off('value', onPeerUc));

      const peerTypRef = db.ref('chats/' + cid + '/typing/' + uid);
      const onPeerTyp = s => {
        const v = s.val();
        const active = !!(v && Math.abs(nowMs() - Number(v)) < 5000);
        c.typing = active;
        syncTypingRow();
        clearTimeout(peerTypingExpireT);
        if (active) {
          peerTypingExpireT = setTimeout(() => {
            if (S.cur === c) {
              c.typing = false;
              syncTypingRow();
            }
          }, 4200);
        }
      };
      peerTypRef.on('value', onPeerTyp, () => {});
      c.offs.push(() => peerTypRef.off('value', onPeerTyp));

      const peerHeartRef = db.ref('chats/' + cid + '/heartHold/' + uid);
      const onPeerHeart = s => {
        const val = s.val();
        const active = !!(val && Math.abs(nowMs() - Number(val)) < 12000);
        c.peerHeartHold = active;
        if (active) {
          lastPeerHeartTapMs = Date.now();
          triggerSingleTouchHaptic(28);
          spawnHoldHeartParticle(false);
          if ((Date.now() - lastMyHeartTapMs) < 10000) {
            triggerHeartClimaxBurst();
          }
        }
      };
      peerHeartRef.on('value', onPeerHeart, () => {});
      c.offs.push(() => peerHeartRef.off('value', onPeerHeart));
    }

    const msgsEl = $('#msgs');
    const renderChatMessages = () => {
      if (!msgsEl || S.cur !== c) return;
      msgsEl.querySelectorAll('.m, .day').forEach(n => n.remove());

      const clrAt = S.clearedChats.get(uid) || 0;
      const sq = (S.inChatSearchQ || '').trim().toLowerCase();
      const visibleEntries = [...c.msgs.entries()].filter(([k, m]) => {
        if (!m || m.del) return false;
        if (String(k).startsWith('callsig_') || m.sigType === 'webrtc') return false;
        const mTs = Number(m.timestamp || m.ts || 0);
        if (clrAt && mTs <= clrAt + 1200) return false;
        if (sq && !String(m.text || '').toLowerCase().includes(sq)) return false;
        return true;
      }).sort((a, b) => {
        const ta = Number(a[1].timestamp || a[1].ts || 0);
        const tb = Number(b[1].timestamp || b[1].ts || 0);
        return ta - tb;
      });

      if (visibleEntries.length > 0) {
        const dayPill = document.createElement('div');
        dayPill.className = 'day';
        dayPill.innerHTML = '<span>Today</span>';
        msgsEl.appendChild(dayPill);
      }

      const peerHasSeen = !grp && (c.partnerInChat || c.peerUnread === 0);
      visibleEntries.forEach(([k, m]) => {
        const isFresh = c.freshKeys.has(k);
        msgsEl.appendChild(buildMessageRow(k, m, peerHasSeen, isFresh));
        if (isFresh) setTimeout(() => c.freshKeys.delete(k), 1200);
      });
      syncTypingRow();
      msgsEl.scrollTop = msgsEl.scrollHeight;
    };
    c.renderChatMessages = renderChatMessages;

    let initialLoaded = false;
    setTimeout(() => { initialLoaded = true; }, 850);

    const mRef = db.ref('chats/' + cid + '/messages').limitToLast(120);
    const onAdd = s => {
      const v = s.val();
      if (!v) return;
      if (String(s.key).startsWith('callsig_') || v.sigType === 'webrtc') {
        const sigCallId = v.callId || String(s.key).replace(/^callsig_/, '');
        if (v.status === 'ringing' && v.calleeUid === S.me.uid) {
          handleIncomingCallSnapshot(v.callerUid || uid, sigCallId, v);
        }
        return;
      }
      const clrAt = S.clearedChats.get(uid) || 0;
      const mTs = Number(v.timestamp || v.ts || 0);
      if (clrAt && mTs <= clrAt + 1200) return;

      const isNewMsg = !c.msgs.has(s.key);
      c.msgs.set(s.key, v);
      OrbiaWhatsAppCache.saveChatMessages(cid, c.msgs);
      if (v.uid !== S.me.uid) {
        c.typing = false;
        db.ref('userChats/' + S.me.uid + '/' + uid + '/unread').set(0).catch(() => {});
        if (initialLoaded && isNewMsg) {
          c.freshKeys.add(s.key);
          playMessageReceiveRing(uid);
        }
      }
      if (v.text === '💜' || v.text === '❤️') {
        if (initialLoaded && isNewMsg) {
          if (v.uid !== S.me.uid) {
            lastPeerHeartTapMs = Date.now();
            spawnHoldHeartParticle(false);
            if ((Date.now() - lastMyHeartTapMs) < 10000) {
              triggerHeartClimaxBurst();
            } else {
              vibrate3Times([85, 70, 85, 70, 120]);
            }
          }
        }
      }
      renderChatMessages();
    };
    const onChange = s => {
      const v = s.val();
      if (!v) return;
      if (String(s.key).startsWith('callsig_') || v.sigType === 'webrtc') {
        const sigCallId = v.callId || String(s.key).replace(/^callsig_/, '');
        if (v.status === 'ringing' && v.calleeUid === S.me.uid) {
          handleIncomingCallSnapshot(v.callerUid || uid, sigCallId, v);
        }
        return;
      }
      const clrAt = S.clearedChats.get(uid) || 0;
      const mTs = Number(v.timestamp || v.ts || 0);
      if (clrAt && mTs <= clrAt + 1200) return;
      c.msgs.set(s.key, v);
      OrbiaWhatsAppCache.saveChatMessages(cid, c.msgs);
      renderChatMessages();
    };
    const onRem = s => {
      c.msgs.delete(s.key);
      OrbiaWhatsAppCache.saveChatMessages(cid, c.msgs);
      renderChatMessages();
    };
    mRef.on('child_added', onAdd, () => {});
    mRef.on('child_changed', onChange, () => {});
    mRef.on('child_removed', onRem, () => {});
    c.offs.push(() => {
      mRef.off('child_added', onAdd);
      mRef.off('child_changed', onChange);
      mRef.off('child_removed', onRem);
    });

    renderChatMessages();
    scheduleListRender();
  }

  function closeChat() {
    if (!S.cur) return;
    const c = S.cur;
    S.cur = null;
    clearTimeout(peerTypingExpireT);
    c.offs.forEach(fn => { try { fn(); } catch {} });
    clearCtxBar();
    clearPendingPhotoAttachment();
    closePicker();
    closeEmojiPopover();
    if ($('#conv')) $('#conv').hidden = true;
    if ($('#chat-empty')) $('#chat-empty').hidden = false;
  }

  function backToList() {
    closeChat();
    nav('#/');
  }
  if ($('#c-back')) $('#c-back').addEventListener('click', backToList);
  if ($('#c-who')) $('#c-who').addEventListener('click', () => { if (S.cur) openUserProfile(S.cur.uid); });
  if ($('#c-av')) $('#c-av').addEventListener('click', () => { if (S.cur) openUserProfile(S.cur.uid); });

  if ($('#inchat-q')) {
    $('#inchat-q').addEventListener('input', e => {
      S.inChatSearchQ = e.target.value;
      if (S.cur && S.cur.renderChatMessages) S.cur.renderChatMessages();
    });
  }
  if ($('#inchat-q-close')) {
    $('#inchat-q-close').addEventListener('click', () => {
      S.inChatSearchQ = '';
      if ($('#inchat-q')) $('#inchat-q').value = '';
      if ($('#inchat-search-bar')) $('#inchat-search-bar').hidden = true;
      if (S.cur && S.cur.renderChatMessages) S.cur.renderChatMessages();
    });
  }

  /* ═══ 6. Sending & Editing Messages, Apple Inline Media Card & Emoji Picker ═══ */
  function spawnHoldHeartParticle(isClimax = false) {
    const conv = $('#conv');
    if (!conv || conv.hidden) return;
    const p = document.createElement('span');
    p.className = 'heart-float-particle' + (isClimax ? ' climax' : '');
    const emojis = ['💜', '❤️', '💖', '✨'];
    p.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    const spreadX = (Math.random() - 0.5) * (isClimax ? 300 : 110);
    const scale = isClimax ? (1.25 + Math.random() * 1.35) : (0.95 + Math.random() * 0.65);
    p.style.setProperty('--dx', spreadX.toFixed(1) + 'px');
    p.style.setProperty('--sc', scale.toFixed(2));
    p.style.right = isClimax ? (8 + Math.random() * 84) + '%' : '28px';
    conv.appendChild(p);
    setTimeout(() => p.remove(), 1500);
  }

  function triggerHeartClimaxBurst() {
    vibrate3Times([95, 75, 95, 75, 135]);
    const conv = $('#conv');
    if (conv && !conv.hidden) {
      const centerBurst = document.createElement('div');
      centerBurst.className = 'mutual-heart-stage-burst';
      centerBurst.innerHTML = '<div class="mutual-heart-core">💜</div><div class="mutual-heart-ring"></div>';
      conv.appendChild(centerBurst);
      setTimeout(() => centerBurst.remove(), 1450);
    }
    for (let i = 0; i < 30; i++) {
      setTimeout(() => spawnHoldHeartParticle(true), i * 30);
    }
  }

  function clearPendingPhotoAttachment() {
    pendingPhotoDataUrl = null;
    if ($('#imsg-att-card')) $('#imsg-att-card').hidden = true;
    if ($('#imsg-att-img')) $('#imsg-att-img').src = '';
    syncSendButtonState();
  }

  async function sendMessagePayload(rawText, photoDataUrl = null) {
    if (!S.cur || !S.me) return;
    const text = String(rawText || '').trim().slice(0, 4000);
    const th = photoDataUrl || null;
    if (!text && !th) return;

    const peerUid = S.cur.uid;
    const grp = S.cur.grp;
    const cid = S.cur.cid;
    const me = S.me.uid;
    const base = 'chats/' + cid;

    if (S.deletedChats.has(peerUid)) {
      S.deletedChats.delete(peerUid);
      saveDeletedChats();
    }

    if (!grp) {
      db.ref(base + '/typing/' + me).remove().catch(() => {});
    }

    if (text === '💜' || text === '❤️') {
      lastMyHeartTapMs = Date.now();
      vibrate3Times([85, 70, 85, 70, 120]);
      for (let i = 0; i < 5; i++) setTimeout(() => spawnHoldHeartParticle(false), i * 40);
      if (!grp) {
        db.ref(base + '/heartHold/' + me).set(TS).catch(() => {});
        if (S.cur.peerHeartHold || (Date.now() - lastPeerHeartTapMs) < 10000) {
          triggerHeartClimaxBurst();
        }
      }
    }

    if (S.cur.editingKey && !th) {
      const editKey = S.cur.editingKey;
      clearCtxBar();
      const existing = S.cur.msgs.get(editKey);
      if (existing) {
        existing.text = text;
        existing.edited = nowMs();
        S.cur.msgs.set(editKey, existing);
        if (S.cur.renderChatMessages) S.cur.renderChatMessages();
      }
      await db.ref(base + '/messages/' + editKey).update({ text, edited: TS }).catch(onDenied);
      toast('Message edited ✓');
      return;
    }

    const key = db.ref(base + '/messages').push().key || ('m_' + Date.now());
    const replyInfo = S.cur.replyingTo ? { ...S.cur.replyingTo } : null;
    const msg = { uid: me, timestamp: TS, text };
    if (th) msg.th = th;
    if (replyInfo && replyInfo.key) {
      msg.replyTo = replyInfo.key;
      msg.replyText = String(replyInfo.text || '').slice(0, 200);
      msg.replyUid = replyInfo.uid || me;
    }
    clearCtxBar();

    const optimisticMsg = { uid: me, timestamp: nowMs(), ts: nowMs(), text, th, replyToObj: replyInfo };
    S.cur.msgs.set(key, optimisticMsg);
    OrbiaWhatsAppCache.saveChatMessages(cid, S.cur.msgs);
    if (S.cur.renderChatMessages) S.cur.renderChatMessages();

    const lastPreview = text || '📷 Photo';
    const up = {
      [base + '/messages/' + key]: msg,
      ['userChats/' + me + '/' + peerUid + '/last']: lastPreview,
      ['userChats/' + me + '/' + peerUid + '/ts']: TS,
      ['userChats/' + me + '/' + peerUid + '/from']: me,
      ['userChats/' + me + '/' + peerUid + '/unread']: 0
    };
    if (grp) {
      const g = S.groups.get(peerUid) || {};
      Object.keys(g.members || {}).forEach(mUid => {
        if (mUid !== me) {
          up['userChats/' + mUid + '/' + peerUid + '/last'] = lastPreview;
          up['userChats/' + mUid + '/' + peerUid + '/ts'] = TS;
          up['userChats/' + mUid + '/' + peerUid + '/from'] = me;
          up['userChats/' + mUid + '/' + peerUid + '/senderName'] = S.me.name;
          up['userChats/' + mUid + '/' + peerUid + '/unread'] = firebase.database.ServerValue.increment(1);
        }
      });
    } else {
      up['userChats/' + peerUid + '/' + me + '/last'] = lastPreview;
      up['userChats/' + peerUid + '/' + me + '/ts'] = TS;
      up['userChats/' + peerUid + '/' + me + '/from'] = me;
      up['userChats/' + peerUid + '/' + me + '/unread'] = firebase.database.ServerValue.increment(1);
    }

    try {
      await db.ref().update(up);
    } catch {
      try {
        await db.ref(base + '/messages/' + key).set(msg);
      } catch (err3) {
        onDenied(err3);
        toast('Couldn’t send message.', true);
        return;
      }
      db.ref('userChats/' + me + '/' + peerUid).update({ last: lastPreview, ts: TS, from: me, unread: 0 }).catch(() => {});
      if (!grp) {
        db.ref('userChats/' + peerUid + '/' + me).update({
          last: lastPreview,
          ts: TS,
          from: me,
          unread: firebase.database.ServerValue.increment(1)
        }).catch(() => {});
      }
    }
  }

  function submitComposerMessage(e) {
    if (e) e.preventDefault();
    const inp = $('#in');
    const textVal = inp ? inp.value : '';
    const photoVal = pendingPhotoDataUrl;
    if (!textVal.trim() && !photoVal) return;
    if (inp) {
      inp.value = '';
      inp.style.height = 'auto';
    }
    clearPendingPhotoAttachment();
    closeEmojiPopover();
    syncSendButtonState();
    triggerSingleTouchHaptic(12);
    sendMessagePayload(textVal, photoVal);
  }

  let lastTypWrite = 0;
  let myTypClearT = 0;
  if ($('#in')) {
    $('#in').addEventListener('input', () => {
      const inp = $('#in');
      inp.style.height = 'auto';
      inp.style.height = Math.min(92, inp.scrollHeight) + 'px';
      syncSendButtonState();
      if (S.cur && S.me && !S.cur.grp) {
        const hasVal = inp.value.trim().length > 0;
        if (!hasVal) {
          db.ref('chats/' + S.cur.cid + '/typing/' + S.me.uid).remove().catch(() => {});
          return;
        }
        if (Date.now() - lastTypWrite > 1500) {
          lastTypWrite = Date.now();
          db.ref('chats/' + S.cur.cid + '/typing/' + S.me.uid).set(TS).catch(() => {});
        }
        clearTimeout(myTypClearT);
        const cid = S.cur.cid;
        const myUid = S.me.uid;
        myTypClearT = setTimeout(() => {
          db.ref('chats/' + cid + '/typing/' + myUid).remove().catch(() => {});
        }, 3200);
      }
    });
    $('#in').addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submitComposerMessage();
      }
    });
  }

  if ($('#send')) {
    $('#send').addEventListener('pointerdown', submitComposerMessage);
    $('#send').addEventListener('click', submitComposerMessage);
  }

  /* ═══ Apple iMessage Inline Emoji Button & Popover (#emoji-btn, #emoji-popover) ═══ */
  const APPLE_EMOJIS = [
    '😀','😂','🥹','😍','🥰','😘','🤩','😎',
    '😭','😤','🤔','🙄','😴','🥳','🤯','🫡',
    '💜','❤️','🔥','✨','🎉','💯','🙏','👍',
    '👏','🙌','🤝','💪','🫶','🚀','🎃','👻'
  ];

  function buildEmojiPopover() {
    const pop = $('#emoji-popover');
    if (!pop || pop.dataset.built === '1') return;
    pop.dataset.built = '1';
    pop.innerHTML = `
      <div class="em-pop-hdr">
        <span>Emojis &amp; Tapbacks</span>
        <button type="button" class="em-heart-pulse-chip" id="em-send-heart-pulse">💜 Heart Pulse</button>
      </div>
      <div class="em-pop-grid">
        ${APPLE_EMOJIS.map(em => `<button type="button" class="em-cell" data-em="${em}">${em}</button>`).join('')}
      </div>
    `;
    $$('.em-cell', pop).forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        triggerSingleTouchHaptic(8);
        const em = btn.dataset.em || '';
        const inp = $('#in');
        if (inp) {
          inp.value += em;
          inp.style.height = 'auto';
          inp.style.height = Math.min(92, inp.scrollHeight) + 'px';
          syncSendButtonState();
          inp.focus();
        }
      });
    });
    const pulseBtn = $('#em-send-heart-pulse', pop);
    if (pulseBtn) {
      pulseBtn.addEventListener('click', e => {
        e.stopPropagation();
        closeEmojiPopover();
        sendMessagePayload('💜', null);
      });
    }
  }

  function toggleEmojiPopover(e) {
    if (e) e.stopPropagation();
    const pop = $('#emoji-popover');
    if (!pop) return;
    buildEmojiPopover();
    triggerSingleTouchHaptic(10);
    pop.hidden = !pop.hidden;
    if ($('#emoji-btn')) $('#emoji-btn').classList.toggle('on', !pop.hidden);
  }

  function closeEmojiPopover() {
    const pop = $('#emoji-popover');
    if (pop) pop.hidden = true;
    if ($('#emoji-btn')) $('#emoji-btn').classList.remove('on');
  }

  if ($('#emoji-btn')) {
    $('#emoji-btn').addEventListener('click', toggleEmojiPopover);
  }
  document.addEventListener('click', e => {
    const pop = $('#emoji-popover');
    if (pop && !pop.hidden && !e.target.closest('#emoji-popover') && !e.target.closest('#emoji-btn')) {
      closeEmojiPopover();
    }
  });

  /* ═══ Apple iMessage Inline Photo Attachment Card (#attach, #imsg-att-card) ═══ */
  if ($('#attach')) {
    $('#attach').addEventListener('click', () => {
      triggerSingleTouchHaptic(8);
      if ($('#img-file')) $('#img-file').click();
    });
  }
  if ($('#img-file')) {
    $('#img-file').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        pendingPhotoDataUrl = await toAvatar(f, 1080);
        if ($('#imsg-att-img')) $('#imsg-att-img').src = pendingPhotoDataUrl;
        if ($('#imsg-att-card')) $('#imsg-att-card').hidden = false;
        syncSendButtonState();
        if ($('#in')) $('#in').focus();
      } catch {
        toast('Couldn’t read image.', true);
      }
    });
  }
  if ($('#imsg-att-clear')) {
    $('#imsg-att-clear').addEventListener('click', e => {
      e.stopPropagation();
      clearPendingPhotoAttachment();
    });
  }

  function openPhotoViewer(src) {
    if (!src) return;
    if ($('#iv-img')) $('#iv-img').src = src;
    if ($('#dlg-img') && !$('#dlg-img').open) $('#dlg-img').showModal();
  }
  if ($('#iv-x')) $('#iv-x').addEventListener('click', () => $('#dlg-img').close());

  /* ═══ 8. Full-Screen Apple iOS 26 Audio Call & FaceTime Video Call Engine ═══ */
  const WEBRTC_ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' }
  ];

  function formatCallDur(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function playCallRingTone(isOutgoing) {
    stopCallRingTone();
    const beep = () => {
      if (!prefs.sound) return;
      pulseSubBassHaptic(180, isOutgoing ? 440 : 520);
      if (!isOutgoing) vibrate3Times([120, 80, 120, 80, 160]);
    };
    beep();
    callRingInt = setInterval(beep, 2400);
  }
  function stopCallRingTone() {
    clearInterval(callRingInt);
    callRingInt = 0;
  }

  function syncCallModalUI() {
    const dlg = $('#dlg-call');
    if (!dlg) return;
    if (!activeWebCall) {
      if (dlg.open) dlg.close();
      return;
    }
    if (!dlg.open) dlg.showModal();
    const c = activeWebCall;
    if ($('#call-peer-name')) $('#call-peer-name').textContent = nameOf(c.peerUid);
    if ($('#call-center-av')) $('#call-center-av').replaceChildren(avw(c.peerUid, 134));
    if ($('#call-e2e-pill')) {
      $('#call-e2e-pill').textContent = c.isVideo ? '📹 FaceTime Video · End-to-End Encrypted' : '📞 Orbia Audio · End-to-End Encrypted';
    }
    const amb = $('#call-ambient-bg');
    if (amb) {
      const ph = safeImgSrc(S.photos.get(c.peerUid));
      amb.style.backgroundImage = ph ? `url("${ph}")` : 'none';
    }
    const stEl = $('#call-state-txt');
    if (stEl) {
      if (c.state === 'connected') {
        const elapsed = Math.max(0, Math.floor((Date.now() - (c.connectedAtMs || Date.now())) / 1000));
        stEl.textContent = formatCallDur(elapsed);
      } else {
        stEl.textContent = c.isOutgoing
          ? (c.isVideo ? 'Calling FaceTime Video…' : 'Calling Audio…')
          : (c.isVideo ? 'Incoming FaceTime Video…' : 'Incoming Audio Call…');
      }
    }
    const isIncomingRinging = !c.isOutgoing && c.state === 'ringing';
    if ($('#call-incoming-bar')) $('#call-incoming-bar').hidden = !isIncomingRinging;
    if ($('#call-active-bar')) $('#call-active-bar').hidden = isIncomingRinging;
    if ($('#call-cam-btn')) {
      $('#call-cam-btn').hidden = !c.isVideo;
      $('#call-cam-btn').classList.toggle('on', !c.isCameraOn);
    }
    if ($('#call-flip-btn')) $('#call-flip-btn').hidden = !c.isVideo;
    if ($('#call-local-pip')) $('#call-local-pip').hidden = !(c.isVideo && c.isCameraOn);
    if ($('#call-mic-btn')) $('#call-mic-btn').classList.toggle('on', !!c.isMicMuted);
    if ($('#call-mic-lbl')) $('#call-mic-lbl').textContent = c.isMicMuted ? 'Muted' : 'Mute';
    if ($('#call-spk-btn')) $('#call-spk-btn').classList.toggle('on', !!c.isSpeakerOn);
  }

  async function acquireLocalMediaResilient(isVideo, facingMode = 'user') {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return new MediaStream();
    }
    if (isVideo) {
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } }
        });
      } catch {
        try {
          return await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        } catch {
          try {
            toast('Camera unavailable on this device — connecting with audio.');
            return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          } catch {
            return new MediaStream();
          }
        }
      }
    } else {
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: false
        });
      } catch {
        try {
          return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        } catch {
          return new MediaStream();
        }
      }
    }
  }

  function playRemoteMedia() {
    const remAudio = $('#call-remote-audio');
    if (remAudio && remAudio.srcObject) {
      remAudio.muted = false;
      remAudio.volume = 1;
      remAudio.play().catch(() => {});
    }
    const remVid = $('#call-remote-video');
    if (remVid && remVid.srcObject) {
      remVid.muted = false;
      remVid.play().catch(() => {
        remVid.muted = true;
        remVid.play().catch(() => {});
      });
    }
  }

  async function flushPendingIceCandidates() {
    if (!webPeerConnection || !webPeerConnection.remoteDescription || !webPeerConnection.remoteDescription.type) return;
    while (pendingRemoteIceCandidates.length > 0) {
      const cand = pendingRemoteIceCandidates.shift();
      try { await webPeerConnection.addIceCandidate(new RTCIceCandidate(cand)); } catch {}
    }
  }

  async function setupWebRtcPeerConnection(cid, callId, isCaller, isVideo, preStream) {
    cleanupWebRtcMedia();
    pendingRemoteIceCandidates = [];
    webLocalStream = preStream || await acquireLocalMediaResilient(isVideo);

    if (isVideo && webLocalStream.getVideoTracks().length > 0) {
      const localVid = $('#call-local-video');
      if (localVid) {
        localVid.srcObject = webLocalStream;
        localVid.muted = true;
        localVid.play().catch(() => {});
      }
    }

    webPeerConnection = new RTCPeerConnection({
      iceServers: WEBRTC_ICE_SERVERS,
      iceCandidatePoolSize: 4
    });
    webRemoteStream = new MediaStream();

    const localTracks = webLocalStream.getTracks();
    if (localTracks.length > 0) {
      localTracks.forEach(track => {
        webPeerConnection.addTrack(track, webLocalStream);
      });
    } else {
      try {
        webPeerConnection.addTransceiver('audio', { direction: 'recvonly' });
        if (isVideo) webPeerConnection.addTransceiver('video', { direction: 'recvonly' });
      } catch {}
    }

    webPeerConnection.ontrack = event => {
      if (event.streams && event.streams[0]) {
        event.streams[0].getTracks().forEach(t => webRemoteStream.addTrack(t));
      } else if (event.track) {
        webRemoteStream.addTrack(event.track);
      }
      const remAudio = $('#call-remote-audio');
      if (remAudio) remAudio.srcObject = webRemoteStream;
      if (isVideo || webRemoteStream.getVideoTracks().length > 0) {
        const remVid = $('#call-remote-video');
        if (remVid) {
          remVid.srcObject = webRemoteStream;
          remVid.hidden = false;
        }
        if ($('#call-center-av-wrap')) $('#call-center-av-wrap').hidden = true;
      }
      playRemoteMedia();
    };

    const candField = isCaller ? 'callerCandidates' : 'calleeCandidates';
    const myCandPath = 'chats/' + cid + '/calls/' + callId + '/' + candField;
    const myMsgCandPath = 'chats/' + cid + '/messages/callsig_' + callId + '/' + candField;
    webPeerConnection.onicecandidate = event => {
      if (event.candidate && event.candidate.candidate) {
        const candObj = {
          candidate: event.candidate.candidate,
          sdpMid: event.candidate.sdpMid || '0',
          sdpMLineIndex: event.candidate.sdpMLineIndex != null ? event.candidate.sdpMLineIndex : 0
        };
        db.ref(myMsgCandPath).push(candObj).catch(() => {});
        db.ref(myCandPath).push(candObj).catch(() => {});
      }
    };

    const handleConnChange = () => {
      if (!webPeerConnection || !activeWebCall) return;
      const st = webPeerConnection.connectionState || webPeerConnection.iceConnectionState;
      if ((st === 'connected' || st === 'completed') && activeWebCall.state !== 'connected') {
        onWebCallConnected();
      } else if (st === 'failed') {
        endWebCall(false, false);
      }
    };
    webPeerConnection.onconnectionstatechange = handleConnChange;
    webPeerConnection.oniceconnectionstatechange = handleConnChange;
  }

  function cleanupWebRtcMedia() {
    pendingRemoteIceCandidates = [];
    if (webLocalStream) {
      try { webLocalStream.getTracks().forEach(t => t.stop()); } catch {}
      webLocalStream = null;
    }
    if (webRemoteStream) {
      try { webRemoteStream.getTracks().forEach(t => t.stop()); } catch {}
      webRemoteStream = null;
    }
    if (webPeerConnection) {
      try {
        webPeerConnection.ontrack = null;
        webPeerConnection.onicecandidate = null;
        webPeerConnection.onconnectionstatechange = null;
        webPeerConnection.oniceconnectionstatechange = null;
        webPeerConnection.close();
      } catch {}
      webPeerConnection = null;
    }
    const remVid = $('#call-remote-video');
    if (remVid) { remVid.pause(); remVid.srcObject = null; remVid.hidden = true; }
    const remAud = $('#call-remote-audio');
    if (remAud) { remAud.pause(); remAud.srcObject = null; }
    const locVid = $('#call-local-video');
    if (locVid) { locVid.pause(); locVid.srcObject = null; }
    if ($('#call-center-av-wrap')) $('#call-center-av-wrap').hidden = false;
  }

  function onWebCallConnected() {
    if (!activeWebCall || activeWebCall.state === 'connected') return;
    stopCallRingTone();
    activeWebCall.state = 'connected';
    activeWebCall.connectedAtMs = Date.now();
    playRemoteMedia();
    syncCallModalUI();
    clearInterval(callTimerInt);
    callTimerInt = setInterval(syncCallModalUI, 1000);
  }

  window.__cognitoOnRemoteCallConnected = peerUid => {
    if (!activeWebCall || activeWebCall.peerUid !== peerUid) return;
    onWebCallConnected();
  };

  function attachCallSignalingListeners(cid, callId, isCaller) {
    if (callSignalingCleanup) { try { callSignalingCleanup(); } catch {} callSignalingCleanup = null; }
    const callRef = db.ref('chats/' + cid + '/calls/' + callId);
    const sigMsgRef = db.ref('chats/' + cid + '/messages/callsig_' + callId);
    const candField = isCaller ? 'calleeCandidates' : 'callerCandidates';
    const remoteCandRef = callRef.child(candField);
    const remoteMsgCandRef = sigMsgRef.child(candField);
    let seenNode = false;
    let appliedRemoteAnswer = false;
    const addedCandidateStrings = new Set();

    const processCallStateVal = async val => {
      if (!activeWebCall || activeWebCall.callId !== callId) return;
      if (!val) return;
      seenNode = true;
      if (val.status === 'ended' || val.status === 'declined') {
        endWebCall(true, val.status === 'declined');
        return;
      }
      if (isCaller && val.answer && val.answer.sdp && webPeerConnection && !appliedRemoteAnswer) {
        appliedRemoteAnswer = true;
        try {
          await webPeerConnection.setRemoteDescription(new RTCSessionDescription({
            type: val.answer.type || 'answer',
            sdp: val.answer.sdp
          }));
          await flushPendingIceCandidates();
        } catch (err) {
          console.warn('setRemoteDescription error:', err);
          appliedRemoteAnswer = false;
        }
      }
      if (val[candField] && typeof val[candField] === 'object') {
        Object.values(val[candField]).forEach(c => {
          if (c && c.candidate && !addedCandidateStrings.has(c.candidate)) {
            addedCandidateStrings.add(c.candidate);
            if (webPeerConnection && webPeerConnection.remoteDescription && webPeerConnection.remoteDescription.type) {
              webPeerConnection.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
            } else {
              pendingRemoteIceCandidates.push(c);
            }
          }
        });
      }
      if (val.status === 'connected' && activeWebCall.state !== 'connected') {
        onWebCallConnected();
      }
    };

    const onCallVal = snap => processCallStateVal(snap && snap.val());
    const onRemoteCand = snap => {
      const c = snap && snap.val();
      if (!c || !c.candidate || addedCandidateStrings.has(c.candidate)) return;
      addedCandidateStrings.add(c.candidate);
      if (webPeerConnection && webPeerConnection.remoteDescription && webPeerConnection.remoteDescription.type) {
        webPeerConnection.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
      } else {
        pendingRemoteIceCandidates.push(c);
      }
    };

    sigMsgRef.on('value', onCallVal, () => {});
    remoteMsgCandRef.on('child_added', onRemoteCand, () => {});
    callRef.on('value', onCallVal, () => {});
    remoteCandRef.on('child_added', onRemoteCand, () => {});

    callSignalingCleanup = () => {
      sigMsgRef.off('value', onCallVal);
      remoteMsgCandRef.off('child_added', onRemoteCand);
      callRef.off('value', onCallVal);
      remoteCandRef.off('child_added', onRemoteCand);
    };
  }

  async function acceptIncomingWebCall() {
    if (!activeWebCall || !S.me) return;
    const { peerUid, callId, isVideo } = activeWebCall;
    const cid = chatId(S.me.uid, peerUid);
    const sigMsgRef = db.ref('chats/' + cid + '/messages/callsig_' + callId);
    const callRef = db.ref('chats/' + cid + '/calls/' + callId);
    stopCallRingTone();
    try {
      let snap = await sigMsgRef.once('value').catch(() => null);
      let val = snap && snap.val();
      if (!val || !val.offer || !val.offer.sdp) {
        const snap2 = await callRef.once('value').catch(() => null);
        val = snap2 && snap2.val();
      }
      if (!val || !val.offer || !val.offer.sdp) {
        toast('Call offer expired.', true);
        endWebCall(false, false);
        return;
      }
      const stream = await acquireLocalMediaResilient(isVideo);
      await setupWebRtcPeerConnection(cid, callId, false, isVideo, stream);
      if (val.callerCandidates && typeof val.callerCandidates === 'object') {
        Object.values(val.callerCandidates).forEach(c => {
          if (c && c.candidate) pendingRemoteIceCandidates.push(c);
        });
      }
      await webPeerConnection.setRemoteDescription(new RTCSessionDescription({
        type: val.offer.type || 'offer',
        sdp: val.offer.sdp
      }));
      await flushPendingIceCandidates();
      const answer = await webPeerConnection.createAnswer();
      await webPeerConnection.setLocalDescription(answer);
      const ansPayload = {
        status: 'connected',
        answer: { type: answer.type || 'answer', sdp: answer.sdp }
      };
      await Promise.all([
        sigMsgRef.update(ansPayload).catch(() => {}),
        callRef.update(ansPayload).catch(() => {})
      ]);
      await db.ref('userChats/' + peerUid + '/' + S.me.uid).update({
        last: 'Call connected',
        ts: TS,
        from: S.me.uid
      }).catch(() => {});
      onWebCallConnected();
    } catch (err) {
      console.warn('acceptIncomingWebCall error:', err);
      toast('Could not connect call.', true);
      endWebCall(false, true);
    }
  }

  function endWebCall(fromRemote = false, wasDeclined = false) {
    stopCallRingTone();
    clearInterval(callTimerInt);
    callTimerInt = 0;
    if (callSignalingCleanup) { try { callSignalingCleanup(); } catch {} callSignalingCleanup = null; }
    cleanupWebRtcMedia();
    const c = activeWebCall;
    activeWebCall = null;
    syncCallModalUI();
    if (c && S.me && !fromRemote) {
      const cid = chatId(S.me.uid, c.peerUid);
      const endPayload = {
        status: wasDeclined ? 'declined' : 'ended',
        endedAt: TS
      };
      db.ref('chats/' + cid + '/messages/callsig_' + c.callId).update(endPayload).catch(() => {});
      db.ref('chats/' + cid + '/calls/' + c.callId).update(endPayload).catch(() => {});
      if (wasDeclined) {
        const encoded = CALL_PREFIX + JSON.stringify({ type: c.isVideo ? 'video' : 'audio', caller: c.isOutgoing ? S.me.uid : c.peerUid, state: 'declined', dur: 0 });
        db.ref('chats/' + cid + '/messages/' + c.callId).update({ text: encoded }).catch(() => {});
      }
    }
  }

  function handleIncomingCallSnapshot(peerUid, callId, val) {
    if (!callId || !S.me || !val) return;
    if (val.calleeUid !== S.me.uid || val.status !== 'ringing') return;
    if (handledCallIds.has(callId) || activeWebCall) return;
    if (val.createdAt && typeof val.createdAt === 'number' && Math.abs(nowMs() - Number(val.createdAt)) > 120000) return;
    handledCallIds.add(callId);
    const cid = chatId(S.me.uid, peerUid);
    activeWebCall = {
      peerUid: val.callerUid || peerUid,
      isVideo: !!val.isVideo,
      isOutgoing: false,
      callId,
      state: 'ringing',
      isMicMuted: false,
      isSpeakerOn: true,
      isCameraOn: !!val.isVideo,
      facingMode: 'user'
    };
    syncCallModalUI();
    playCallRingTone(false);
    attachCallSignalingListeners(cid, callId, false);
  }

  window.__orbiaTriggerIncomingCallCheck = (peerUid, callId) => {
    if (!S.me || !peerUid || !callId || handledCallIds.has(callId) || activeWebCall) return;
    const cid = chatId(S.me.uid, peerUid);
    db.ref('chats/' + cid + '/messages/callsig_' + callId).once('value').then(snap => {
      if (snap && snap.val()) {
        handleIncomingCallSnapshot(peerUid, callId, snap.val());
      } else {
        db.ref('chats/' + cid + '/calls/' + callId).once('value').then(s2 => {
          if (s2 && s2.val()) handleIncomingCallSnapshot(peerUid, callId, s2.val());
        }).catch(() => {});
      }
    }).catch(() => {});
  };

  window.__orbiaWatchContactCalls = peerUid => {
    if (!S.me || !peerUid || isGroup(peerUid) || watchedContactCallPeers.has(peerUid)) return;
    watchedContactCallPeers.add(peerUid);
    const cid = chatId(S.me.uid, peerUid);
    const msgsRef = db.ref('chats/' + cid + '/messages').limitToLast(6);
    const onSigChild = snap => {
      const v = snap && snap.val();
      if (!v) return;
      if (String(snap.key).startsWith('callsig_') || v.sigType === 'webrtc') {
        const cId = v.callId || String(snap.key).replace(/^callsig_/, '');
        handleIncomingCallSnapshot(peerUid, cId, v);
      }
    };
    listen(msgsRef, 'child_added', onSigChild);
    listen(msgsRef, 'child_changed', onSigChild);
  };

  window.__cognitoStartCall = async (targetUid, callType = 'audio') => {
    if (!S.me || !targetUid || activeWebCall) return;
    let peerUid = targetUid;
    if (isGroup(targetUid)) {
      const g = S.groups.get(targetUid) || {};
      const otherMembers = Object.keys(g.members || {}).filter(u => u && u !== S.me.uid);
      if (!otherMembers.length) {
        toast('Add members to this group first to start a call.');
        return;
      }
      peerUid = otherMembers[0];
    }
    triggerSingleTouchHaptic(18);
    const isVideo = callType === 'video';
    const cid = chatId(S.me.uid, peerUid);
    const base = 'chats/' + cid;
    const callId = db.ref(base + '/messages').push().key || ('call_' + Date.now());
    handledCallIds.add(callId);

    activeWebCall = {
      peerUid,
      isVideo,
      isOutgoing: true,
      callId,
      state: 'ringing',
      isMicMuted: false,
      isSpeakerOn: true,
      isCameraOn: isVideo,
      facingMode: 'user'
    };
    syncCallModalUI();
    playCallRingTone(true);

    try {
      const stream = await acquireLocalMediaResilient(isVideo);
      await setupWebRtcPeerConnection(cid, callId, true, isVideo, stream);
      attachCallSignalingListeners(cid, callId, true);

      const offer = await webPeerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: isVideo
      });
      await webPeerConnection.setLocalDescription(offer);

      const sigPayload = {
        uid: S.me.uid,
        timestamp: TS,
        sigType: 'webrtc',
        callId,
        callerUid: S.me.uid,
        calleeUid: peerUid,
        isVideo,
        status: 'ringing',
        createdAt: nowMs(),
        offer: { type: offer.type || 'offer', sdp: offer.sdp }
      };

      // Write signaling to messages/callsig_<callId> (always permitted) and calls/<callId> (fallback)
      await db.ref(base + '/messages/callsig_' + callId).set(sigPayload);
      db.ref(base + '/calls/' + callId).set(sigPayload).catch(() => {});

      const encoded = CALL_PREFIX + JSON.stringify({ type: isVideo ? 'video' : 'audio', caller: S.me.uid, state: 'ringing', dur: 0 });
      const preview = (isVideo ? 'Incoming video call|' : 'Incoming voice call|') + callId;
      const callLogMsg = { uid: S.me.uid, timestamp: TS, text: encoded };

      if (S.cur && S.cur.cid === cid) {
        S.cur.msgs.set(callId, { uid: S.me.uid, timestamp: nowMs(), ts: nowMs(), text: encoded });
        OrbiaWhatsAppCache.saveChatMessages(cid, S.cur.msgs);
        if (S.cur.renderChatMessages) S.cur.renderChatMessages();
      }

      await db.ref().update({
        [base + '/messages/' + callId]: callLogMsg,
        ['userChats/' + S.me.uid + '/' + peerUid + '/last']: preview,
        ['userChats/' + S.me.uid + '/' + peerUid + '/ts']: TS,
        ['userChats/' + S.me.uid + '/' + peerUid + '/from']: S.me.uid,
        ['userChats/' + S.me.uid + '/' + peerUid + '/unread']: 0,
        ['userChats/' + peerUid + '/' + S.me.uid + '/last']: preview,
        ['userChats/' + peerUid + '/' + S.me.uid + '/ts']: TS,
        ['userChats/' + peerUid + '/' + S.me.uid + '/from']: S.me.uid,
        ['userChats/' + peerUid + '/' + S.me.uid + '/unread']: firebase.database.ServerValue.increment(1)
      }).catch(async () => {
        await db.ref(base + '/messages/' + callId).set(callLogMsg).catch(() => {});
        await db.ref('userChats/' + peerUid + '/' + S.me.uid).update({
          last: preview,
          ts: TS,
          from: S.me.uid,
          unread: firebase.database.ServerValue.increment(1)
        }).catch(() => {});
      });
    } catch (err) {
      console.warn('Start call error:', err);
      toast('Could not initiate call: ' + (err && err.message ? err.message : 'check permissions'), true);
      endWebCall(false, false);
    }
  };

  if ($('#c-call-audio')) $('#c-call-audio').addEventListener('click', () => { if (S.cur) window.__cognitoStartCall(S.cur.uid, 'audio'); });
  if ($('#c-call-video')) $('#c-call-video').addEventListener('click', () => { if (S.cur) window.__cognitoStartCall(S.cur.uid, 'video'); });
  if ($('#call-accept-btn')) $('#call-accept-btn').addEventListener('click', acceptIncomingWebCall);
  if ($('#call-decline-btn')) $('#call-decline-btn').addEventListener('click', () => endWebCall(false, true));
  if ($('#call-end-btn')) $('#call-end-btn').addEventListener('click', () => endWebCall(false, false));
  if ($('#call-mic-btn')) {
    $('#call-mic-btn').addEventListener('click', () => {
      if (!activeWebCall || !webLocalStream) return;
      triggerSingleTouchHaptic(10);
      activeWebCall.isMicMuted = !activeWebCall.isMicMuted;
      webLocalStream.getAudioTracks().forEach(t => { t.enabled = !activeWebCall.isMicMuted; });
      syncCallModalUI();
    });
  }
  if ($('#call-spk-btn')) {
    $('#call-spk-btn').addEventListener('click', () => {
      if (!activeWebCall) return;
      triggerSingleTouchHaptic(10);
      activeWebCall.isSpeakerOn = !activeWebCall.isSpeakerOn;
      const remAud = $('#call-remote-audio');
      if (remAud) remAud.volume = activeWebCall.isSpeakerOn ? 1.0 : 0.45;
      syncCallModalUI();
    });
  }
  if ($('#call-cam-btn')) {
    $('#call-cam-btn').addEventListener('click', () => {
      if (!activeWebCall || !webLocalStream) return;
      triggerSingleTouchHaptic(10);
      activeWebCall.isCameraOn = !activeWebCall.isCameraOn;
      webLocalStream.getVideoTracks().forEach(t => { t.enabled = activeWebCall.isCameraOn; });
      syncCallModalUI();
    });
  }
  if ($('#call-flip-btn')) {
    $('#call-flip-btn').addEventListener('click', async () => {
      if (!activeWebCall || !activeWebCall.isVideo || !webLocalStream) return;
      triggerSingleTouchHaptic(12);
      const nextFacing = activeWebCall.facingMode === 'environment' ? 'user' : 'environment';
      try {
        const newStream = await acquireLocalMediaResilient(true, nextFacing);
        const newVidTrack = newStream.getVideoTracks()[0];
        if (newVidTrack && webPeerConnection) {
          const sender = webPeerConnection.getSenders().find(s => s.track && s.track.kind === 'video');
          if (sender) await sender.replaceTrack(newVidTrack);
          webLocalStream.getVideoTracks().forEach(t => t.stop());
          webLocalStream = newStream;
          const localVid = $('#call-local-video');
          if (localVid) localVid.srcObject = newStream;
          activeWebCall.facingMode = nextFacing;
        }
      } catch {}
    });
  }

  /* ═══ 9. Restored Animated NFC / AirDrop Radar Connect (Multi-Source Live Discovery + Native NFC!) ═══ */
  let ndHeartbeatInt = 0;
  let ndLiveCleanup = null;

  window.__onAndroidNfcPeerDiscovered = peerUid => {
    if (!peerUid || !S.me || peerUid === S.me.uid) return;
    vibrate3Times([85, 70, 85, 70, 120]);
    openNfcUserProfileCard(peerUid);
  };

  function openNameDropModal() {
    if (!S.me) return;
    vibrate3Times([70, 60, 70, 60, 95]);
    const dlg = $('#dlg-namedrop');
    if (!dlg) return;
    const u = S.users.get(S.me.uid) || {};
    if ($('#nd-av')) $('#nd-av').replaceChildren(avw(S.me.uid, 76));
    if ($('#nd-un')) $('#nd-un').textContent = u.username ? ('@' + u.username) : S.me.name;
    if ($('#nd-status')) $('#nd-status').textContent = 'Scanning for nearby users…';
    if (!dlg.open) dlg.showModal();

    const myNfcRef = db.ref('nfcTap/' + S.me.uid);
    myNfcRef.onDisconnect().remove().catch(() => {});

    const broadcastPresenceOnRadar = () => {
      if (!S.me) return;
      const myRec = S.users.get(S.me.uid) || {};
      const nfcPayload = {
        uid: S.me.uid,
        name: S.me.name,
        username: myRec.username || '',
        ts: TS
      };
      myNfcRef.set(nfcPayload).catch(() => {});
      db.ref('presencePub/' + S.me.uid).update({ online: true, lastSeen: TS, nfcAt: TS }).catch(() => {});
      db.ref('presence/' + S.me.uid).update({ online: true, lastSeen: TS, nfcAt: TS }).catch(() => {});
      db.ref('users/' + S.me.uid + '/nfcAt').set(TS).catch(() => {});
    };
    broadcastPresenceOnRadar();
    clearInterval(ndHeartbeatInt);
    ndHeartbeatInt = setInterval(broadcastPresenceOnRadar, 5000);
    renderConnectOrbitNodes();

    if (ndLiveCleanup) { try { ndLiveCleanup(); } catch {} ndLiveCleanup = null; }
    const nfcRootRef = db.ref('nfcTap');
    const presPubRootRef = db.ref('presencePub');
    const onLiveChange = () => renderConnectOrbitNodes();
    nfcRootRef.on('value', onLiveChange, () => {});
    presPubRootRef.on('value', onLiveChange, () => {});
    ndLiveCleanup = () => {
      nfcRootRef.off('value', onLiveChange);
      presPubRootRef.off('value', onLiveChange);
    };

    if (window.CognitoAndroid && typeof window.CognitoAndroid.startNfcScan === 'function') {
      try { window.CognitoAndroid.startNfcScan(S.me.uid); } catch {}
    }

    if ('NDEFReader' in window) {
      try {
        const ndef = new window.NDEFReader();
        ndef.scan().then(() => {
          if ($('#nd-status')) $('#nd-status').textContent = '📡 Hardware NFC Active · Bring devices close or tap a user node!';
          ndef.onreading = ev => {
            try {
              for (const rec of ev.message.records) {
                if (rec.recordType === 'text') {
                  const dec = new TextDecoder().decode(rec.data);
                  if (dec && dec.startsWith('orbia:')) {
                    const targetUid = dec.slice(6).trim();
                    if (targetUid && targetUid !== S.me.uid) {
                      vibrate3Times([85, 70, 85, 70, 120]);
                      openNfcUserProfileCard(targetUid);
                    }
                  }
                }
              }
            } catch {}
          };
        }).catch(() => {});
      } catch {}
    }
  }

  function closeNameDropModal() {
    clearInterval(ndHeartbeatInt);
    if (ndLiveCleanup) { try { ndLiveCleanup(); } catch {} ndLiveCleanup = null; }
    if (S.me) {
      db.ref('nfcTap/' + S.me.uid).remove().catch(() => {});
      db.ref('presencePub/' + S.me.uid + '/nfcAt').remove().catch(() => {});
      db.ref('presence/' + S.me.uid + '/nfcAt').remove().catch(() => {});
      db.ref('users/' + S.me.uid + '/nfcAt').remove().catch(() => {});
    }
    const dlg = $('#dlg-namedrop');
    if (dlg && dlg.open) dlg.close();
  }

  function openNfcUserProfileCard(peerUid) {
    if (!peerUid || !S.me) return;
    triggerSingleTouchHaptic(16);
    watchUser(peerUid);
    watchPresence(peerUid);
    const dlg = $('#dlg-card');
    const box = $('#pcard');
    if (!dlg || !box) return;

    const renderCardContent = () => {
      const u = S.users.get(peerUid) || { uid: peerUid };
      const isFriend = S.contacts.has(peerUid);
      const isPending = S.sent.has(peerUid);
      const isIncoming = S.incoming.has(peerUid);

      box.innerHTML = '';
      const avHolder = document.createElement('div');
      avHolder.className = 'pcard-av-wrap';
      avHolder.appendChild(avw(peerUid, 128));

      const nm = document.createElement('div');
      nm.className = 'pf-name-big';
      nm.style.marginTop = '10px';
      nm.style.fontSize = '22px';
      paintName(nm, peerUid);

      const un = document.createElement('div');
      un.className = 'pf-hero-un';
      un.style.marginBottom = '10px';
      un.textContent = '@' + (u.username || 'user');

      const actRow = document.createElement('div');
      actRow.className = 'pcard-act-row';

      if (isFriend) {
        const msgBtn = document.createElement('button');
        msgBtn.type = 'button';
        msgBtn.className = 'btn primary';
        msgBtn.style.flex = '1';
        msgBtn.textContent = 'Message';
        msgBtn.addEventListener('click', () => {
          dlg.close();
          closeNameDropModal();
          nav('#/u/' + encodeURIComponent(peerUid));
        });

        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'btn warn';
        rmBtn.textContent = 'Remove';
        rmBtn.addEventListener('click', async () => {
          await removeFriend(peerUid);
          renderCardContent();
        });
        actRow.append(msgBtn, rmBtn);
      } else if (isIncoming) {
        const accBtn = document.createElement('button');
        accBtn.type = 'button';
        accBtn.className = 'btn primary';
        accBtn.style.width = '100%';
        accBtn.textContent = '✓ Accept Add Request';
        accBtn.addEventListener('click', async () => {
          vibrate3Times([85, 70, 85, 70, 120]);
          await acceptFollowRequest(peerUid);
          renderCardContent();
        });
        actRow.appendChild(accBtn);
      } else {
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn primary';
        addBtn.style.width = '100%';
        addBtn.textContent = isPending ? '✓ Request Sent' : '+ Add Friend';
        addBtn.disabled = isPending;
        addBtn.addEventListener('click', async () => {
          vibrate3Times([85, 70, 85, 70, 120]);
          const myRec = S.users.get(S.me.uid) || {};
          await db.ref('nfcTap/' + S.me.uid).set({
            uid: S.me.uid,
            name: S.me.name,
            username: myRec.username || '',
            targetUid: peerUid,
            ts: TS
          }).catch(() => {});
          await sendFollowRequest(peerUid);
          renderCardContent();
        });
        actRow.appendChild(addBtn);
      }

      box.append(avHolder, nm, un, actRow);
    };

    renderCardContent();
    if (!dlg.open) dlg.showModal();
  }
  if ($('#card-x')) $('#card-x').addEventListener('click', () => $('#dlg-card').close());

  function renderConnectOrbitNodes() {
    const box = $('#connect-orbit-nodes');
    if (!box || !S.me) return;
    Promise.all([
      db.ref('nfcTap').once('value').catch(() => null),
      db.ref('presencePub').once('value').catch(() => null),
      db.ref('users').limitToLast(40).once('value').catch(() => null)
    ]).then(([nfcSnap, presSnap, usersSnap]) => {
      if (!box || !S.me) return;
      box.textContent = '';
      const nfcVal = (nfcSnap && nfcSnap.val()) || {};
      const presVal = (presSnap && presSnap.val()) || {};
      const usersVal = (usersSnap && usersSnap.val()) || {};

      Object.entries(usersVal).forEach(([uKey, uObj]) => {
        if (uKey && uObj && !S.users.has(uKey)) S.users.set(uKey, { uid: uKey, ...uObj });
      });

      const candidateMap = new Map(); // uid -> priorityScore

      // 1. Users actively in nfcTap within 90s
      Object.entries(nfcVal).forEach(([uid, entry]) => {
        if (!uid || uid === S.me.uid || S.blocked.has(uid) || S.contacts.has(uid)) return;
        if (entry && (entry.name || entry.username) && !S.users.has(uid)) {
          S.users.set(uid, { uid, name: entry.name || entry.username, username: entry.username || '' });
        }
        const age = Math.abs(nowMs() - Number((entry && entry.ts) || 0));
        if (age < 90000) candidateMap.set(uid, 100);
      });

      // 2. Users with recent nfcAt or online in presencePub
      Object.entries(presVal).forEach(([uid, p]) => {
        if (!uid || uid === S.me.uid || S.blocked.has(uid) || S.contacts.has(uid)) return;
        if (!p) return;
        const nfcAge = p.nfcAt ? Math.abs(nowMs() - Number(p.nfcAt)) : 999999;
        const seenAge = p.lastSeen ? Math.abs(nowMs() - Number(p.lastSeen)) : 999999;
        if (nfcAge < 90000) {
          candidateMap.set(uid, Math.max(candidateMap.get(uid) || 0, 95));
        } else if (p.online && seenAge < 90000) {
          candidateMap.set(uid, Math.max(candidateMap.get(uid) || 0, 70));
        }
      });

      // 3. Users with nfcAt in users/
      Object.entries(usersVal).forEach(([uid, uObj]) => {
        if (!uid || uid === S.me.uid || S.blocked.has(uid) || S.contacts.has(uid)) return;
        if (uObj && uObj.nfcAt && Math.abs(nowMs() - Number(uObj.nfcAt)) < 90000) {
          candidateMap.set(uid, Math.max(candidateMap.get(uid) || 0, 90));
        }
      });

      const peers = [...candidateMap.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([uid]) => uid);

      const statusEl = $('#nd-status');
      if (!peers.length) {
        if (statusEl) {
          statusEl.textContent = 'Scanning nearby… Open NFC Radar on another device to connect!';
        }
        return;
      }

      if (statusEl) {
        statusEl.textContent = `${peers.length} nearby user${peers.length > 1 ? 's' : ''} available! Tap avatar to view profile & add.`;
      }

      const angles = [270, 35, 145, 210, 325, 90];
      peers.slice(0, 6).forEach((uid, idx) => {
        watchUser(uid);
        watchPresence(uid);
        const deg = angles[idx % angles.length] * (Math.PI / 180);
        const radius = 104;
        const x = Math.cos(deg) * radius;
        const y = Math.sin(deg) * radius;
        const node = document.createElement('button');
        node.type = 'button';
        node.className = 'orbit-peer-node';
        node.style.transform = `translate(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px))`;
        node.style.animationDelay = (idx * 0.1) + 's';
        node.appendChild(avw(uid, 56));
        const lbl = document.createElement('span');
        lbl.className = 'orbit-peer-name';
        lbl.textContent = firstName(nameOf(uid));
        const badge = document.createElement('small');
        badge.className = 'orbit-peer-add-pill';
        badge.textContent = S.sent.has(uid) ? 'Requested' : '+ Add';
        node.append(lbl, badge);
        node.addEventListener('click', () => openNfcUserProfileCard(uid));
        box.appendChild(node);
      });
    }).catch(() => {});
  }

  if ($('#search-nfc-scan-btn')) $('#search-nfc-scan-btn').addEventListener('click', openNameDropModal);
  if ($('#people-connect-btn')) $('#people-connect-btn').addEventListener('click', openNameDropModal);
  if ($('#nd-close')) $('#nd-close').addEventListener('click', closeNameDropModal);
  if ($('#nd-pair-btn')) {
    $('#nd-pair-btn').addEventListener('click', () => {
      vibrate3Times([75, 65, 75, 65, 105]);
      renderConnectOrbitNodes();
      toast('Scanning nearby devices via NFC & Radar…');
    });
  }
  if ($('#connect-center-me')) {
    $('#connect-center-me').addEventListener('click', () => {
      vibrate3Times([75, 65, 75, 65, 105]);
      renderConnectOrbitNodes();
    });
  }

  /* ═══ 10. Authentic Apple iOS 26 Group Create Sheet with "To:" Recipient Token Bar (#dlg-grp-create) ═══ */
  let gcPhoto = null;
  const gcSelectedUids = new Set();

  function renderGroupSelectedChips() {
    const chipsBox = $('#gc-to-chips');
    if (!chipsBox) return;
    chipsBox.textContent = '';
    gcSelectedUids.forEach(uid => {
      const pill = document.createElement('span');
      pill.className = 'ios-to-token';
      pill.innerHTML = `<span>${firstName(nameOf(uid))}</span><button type="button" aria-label="Remove">✕</button>`;
      pill.querySelector('button').addEventListener('click', () => {
        gcSelectedUids.delete(uid);
        renderGroupSelectedChips();
        renderGroupCreateMembersList();
      });
      chipsBox.appendChild(pill);
    });
  }

  function renderGroupCreateMembersList() {
    const box = $('#gc-members');
    if (!box || !S.me) return;
    box.textContent = '';
    const q = ($('#gc-search') ? $('#gc-search').value.trim().toLowerCase() : '');
    const friends = [...S.contacts.keys()].filter(uid => {
      if (!q) return true;
      const nm = nameOf(uid).toLowerCase();
      const u = S.users.get(uid) || {};
      return nm.includes(q) || String(u.username || '').toLowerCase().includes(q);
    });
    if ($('#gc-go')) {
      $('#gc-go').disabled = false;
    }
    if (!friends.length) {
      box.innerHTML = '<div class="empty" style="padding:20px 12px">No matching contacts in People.</div>';
      return;
    }
    friends.forEach(uid => {
      const u = S.users.get(uid) || { uid };
      const lbl = document.createElement('label');
      const checked = gcSelectedUids.has(uid);
      lbl.className = 'gc-member-row' + (checked ? ' checked' : '');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = uid;
      cb.checked = checked;
      cb.addEventListener('change', () => {
        triggerSingleTouchHaptic(8);
        if (cb.checked) gcSelectedUids.add(uid);
        else gcSelectedUids.delete(uid);
        lbl.classList.toggle('checked', cb.checked);
        renderGroupSelectedChips();
      });
      const body = document.createElement('span');
      body.className = 'rbody';
      const nm = document.createElement('span');
      nm.className = 'rname';
      nm.style.fontSize = '15.5px';
      paintName(nm, uid);
      const sub = document.createElement('span');
      sub.className = 'rprev';
      sub.style.fontSize = '12.5px';
      sub.textContent = '@' + (u.username || 'user');
      body.append(nm, sub);
      const checkCircle = document.createElement('span');
      checkCircle.className = 'gc-ios-check';
      checkCircle.innerHTML = '✓';
      lbl.append(cb, avw(uid, 42), body, checkCircle);
      box.appendChild(lbl);
    });
  }

  function openGroupCreate() {
    if (!S.me) return;
    triggerSingleTouchHaptic(10);
    gcPhoto = null;
    gcSelectedUids.clear();
    const av = $('#gc-av-prev');
    if (av) {
      av.textContent = 'G';
    }
    if ($('#gc-name')) $('#gc-name').value = '';
    if ($('#gc-bio')) $('#gc-bio').value = '';
    if ($('#gc-search')) $('#gc-search').value = '';
    setMsg('#gc-err', '');
    renderGroupSelectedChips();
    renderGroupCreateMembersList();
    const dlg = $('#dlg-grp-create');
    if (dlg && !dlg.open) dlg.showModal();
  }
  if ($('#chat-new-grp-btn')) $('#chat-new-grp-btn').addEventListener('click', openGroupCreate);
  if ($('#people-grp-btn')) $('#people-grp-btn').addEventListener('click', openGroupCreate);
  if ($('#gc-no')) $('#gc-no').addEventListener('click', () => $('#dlg-grp-create').close());
  if ($('#gc-search')) $('#gc-search').addEventListener('input', renderGroupCreateMembersList);
  if ($('#gc-name')) {
    $('#gc-name').addEventListener('input', e => {
      if (!gcPhoto && $('#gc-av-prev')) {
        $('#gc-av-prev').textContent = initials(e.target.value || 'G');
      }
    });
  }
  if ($('#gc-av-btn')) $('#gc-av-btn').addEventListener('click', () => $('#gc-file').click());
  if ($('#gc-file')) {
    $('#gc-file').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        gcPhoto = await toAvatar(f, 256);
        const av = $('#gc-av-prev');
        if (av) {
          av.textContent = '';
          const im = new Image();
          im.src = gcPhoto;
          av.appendChild(im);
        }
      } catch {
        toast('Couldn’t read image.', true);
      }
    });
  }
  if ($('#gc-go')) {
    $('#gc-go').addEventListener('click', async () => {
      if (!S.me) return;
      const name = ($('#gc-name') ? $('#gc-name').value.trim() : '');
      const bio = ($('#gc-bio') ? $('#gc-bio').value.trim() : '');
      if (name.length < 2) {
        setMsg('#gc-err', 'Enter a group name (at least 2 characters).', 'bad');
        return;
      }
      const btn = $('#gc-go');
      btn.disabled = true;
      const gid = 'g_' + (db.ref('groups').push().key || Date.now());
      const me = S.me.uid;
      const members = { [me]: 'admin' };
      gcSelectedUids.forEach(u => { members[u] = 'member'; });
      const gObj = { name, bio, owner: me, createdAt: TS, members };
      if (gcPhoto) gObj.photo = gcPhoto;
      const up = { ['groups/' + gid]: gObj };
      Object.keys(members).forEach(m => {
        up['userChats/' + m + '/' + gid] = { last: 'Group created', ts: TS, from: me, unread: m === me ? 0 : 1 };
      });
      try {
        await db.ref().update(up);
        $('#dlg-grp-create').close();
        nav('#/u/' + encodeURIComponent(gid));
      } catch (e) {
        onDenied(e);
        setMsg('#gc-err', 'Couldn’t create group.', 'bad');
      } finally {
        btn.disabled = false;
      }
    });
  }

  /* ═══ 11. Page 2: People Tab (#v-people — NFC Removed from Here) & Page 3: Search People & Groups + Right-Side Scan Button (#v-search) ═══ */
  async function sendFollowRequest(targetUid) {
    if (!S.me || !targetUid || targetUid === S.me.uid) return;
    triggerSingleTouchHaptic(12);
    await db.ref('requests/' + targetUid + '/' + S.me.uid).set({ ts: TS, status: 'pending' }).catch(onDenied);
    S.sent.set(targetUid, 'pending');
    toast('Add request sent to ' + nameOf(targetUid));
    paintPeople();
    renderSearchOnlyPage();
  }

  async function acceptFollowRequest(peerUid) {
    if (!S.me || !peerUid) return;
    triggerSingleTouchHaptic(15);
    const me = S.me.uid;
    await db.ref().update({
      ['contacts/' + me + '/' + peerUid]: TS,
      ['contacts/' + peerUid + '/' + me]: TS,
      ['requests/' + me + '/' + peerUid]: null,
      ['requests/' + peerUid + '/' + me]: null
    }).catch(onDenied);
    S.incoming.delete(peerUid);
    S.contacts.set(peerUid, nowMs());
    toast('Added ' + nameOf(peerUid) + ' to your People!');
    paintPeople();
    renderSearchOnlyPage();
    scheduleListRender();
  }

  async function declineFollowRequest(peerUid) {
    if (!S.me || !peerUid) return;
    await db.ref('requests/' + S.me.uid + '/' + peerUid).remove().catch(onDenied);
    S.incoming.delete(peerUid);
    paintPeople();
  }

  async function removeFriend(peerUid) {
    if (!S.me || !peerUid) return;
    if (!(await ask('Remove ' + nameOf(peerUid) + '?', 'This removes ' + nameOf(peerUid) + ' from your People list.', 'Remove'))) return;
    const me = S.me.uid;
    await db.ref().update({
      ['contacts/' + me + '/' + peerUid]: null,
      ['contacts/' + peerUid + '/' + me]: null
    }).catch(onDenied);
    S.contacts.delete(peerUid);
    paintPeople();
    renderSearchOnlyPage();
    scheduleListRender();
    toast('Removed ' + nameOf(peerUid));
  }

  function paintPeople() {
    if (!S.me) return;
    const reqBlock = $('#req-block');
    const reqList = $('#req-list');
    const reqEntries = [...S.incoming.keys()];
    if (reqBlock && reqList) {
      reqBlock.hidden = !reqEntries.length;
      if ($('#rq-n')) $('#rq-n').textContent = reqEntries.length ? `(${reqEntries.length})` : '';
      reqList.textContent = '';
      reqEntries.forEach(uid => {
        const row = document.createElement('div');
        row.className = 'row imsg-row';
        row.appendChild(avw(uid, 46));
        const body = document.createElement('div');
        body.className = 'rbody';
        const nm = document.createElement('div');
        nm.className = 'rname';
        paintName(nm, uid);
        const u = S.users.get(uid) || {};
        const sub = document.createElement('div');
        sub.className = 'rprev';
        sub.textContent = u.username ? '@' + u.username : 'Wants to connect';
        body.append(nm, sub);
        const acceptBtn = document.createElement('button');
        acceptBtn.type = 'button';
        acceptBtn.className = 'pbtn';
        acceptBtn.textContent = 'Accept';
        acceptBtn.addEventListener('click', e => { e.stopPropagation(); acceptFollowRequest(uid); });
        const decBtn = document.createElement('button');
        decBtn.type = 'button';
        decBtn.className = 'pbtn line';
        decBtn.textContent = 'Decline';
        decBtn.addEventListener('click', e => { e.stopPropagation(); declineFollowRequest(uid); });
        row.append(body, acceptBtn, decBtn);
        row.addEventListener('click', () => openNfcUserProfileCard(uid));
        reqList.appendChild(row);
      });
    }

    const frList = $('#fr-list');
    const frEmpty = $('#fr-empty');
    if (!frList) return;
    frList.textContent = '';

    const friends = [...S.contacts.keys()];
    if ($('#fr-n')) $('#fr-n').textContent = `(${friends.length})`;
    if (!friends.length) {
      if (frEmpty) frEmpty.hidden = false;
      return;
    }
    if (frEmpty) frEmpty.hidden = true;
    friends.forEach(uid => {
      const row = document.createElement('div');
      row.className = 'row imsg-row';
      row.appendChild(avw(uid, 48));
      const body = document.createElement('div');
      body.className = 'rbody';
      const nm = document.createElement('div');
      nm.className = 'rname';
      paintName(nm, uid);
      const u = S.users.get(uid) || {};
      const sub = document.createElement('div');
      sub.className = 'rprev';
      sub.textContent = '@' + (u.username || 'user');
      body.append(nm, sub);

      const acts = document.createElement('div');
      acts.style.display = 'inline-flex';
      acts.style.alignItems = 'center';
      acts.style.gap = '6px';

      const msgBtn = document.createElement('button');
      msgBtn.type = 'button';
      msgBtn.className = 'pbtn';
      msgBtn.textContent = 'Message';
      msgBtn.addEventListener('click', e => {
        e.stopPropagation();
        nav('#/u/' + encodeURIComponent(uid));
      });

      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className = 'pbtn warn-pill';
      rmBtn.textContent = 'Remove';
      rmBtn.title = 'Remove from People';
      rmBtn.addEventListener('click', e => {
        e.stopPropagation();
        removeFriend(uid);
      });

      acts.append(msgBtn, rmBtn);
      row.append(body, acts);
      row.addEventListener('click', () => openNfcUserProfileCard(uid));
      frList.appendChild(row);
    });
  }

  /* ═══ Page 3: Search People & Groups Div (#v-search — With Right-Side NFC Scan Button!) ═══ */
  function renderSearchOnlyPage() {
    const resBox = $('#search-only-results');
    if (!resBox || !S.me) return;
    const q = (S.fq || '').trim().replace(/^@/, '').toLowerCase();
    resBox.textContent = '';

    if (!q) return;

    // 1. Search Groups by name or bio!
    const matchingGroups = [...S.groups.values()].filter(g => {
      if (!g || !g.id) return false;
      const gName = String(g.name || '').toLowerCase();
      const gBio = String(g.bio || '').toLowerCase();
      return gName.includes(q) || gBio.includes(q);
    });

    matchingGroups.forEach(g => {
      const gid = g.id;
      const isMember = !!(g.members && g.members[S.me.uid]);
      const memCount = Object.keys(g.members || {}).length;
      const row = document.createElement('div');
      row.className = 'row imsg-row';
      row.dataset.uid = gid;
      row.appendChild(avw(gid, 46));
      const body = document.createElement('div');
      body.className = 'rbody';
      const nm = document.createElement('div');
      nm.className = 'rname';
      nm.textContent = g.name || 'Group Chat';
      const sub = document.createElement('div');
      sub.className = 'rprev';
      sub.textContent = `Group · ${memCount} member${memCount === 1 ? '' : 's'}${g.bio ? ' · ' + g.bio : ''}`;
      body.append(nm, sub);
      const gBtn = document.createElement('button');
      gBtn.type = 'button';
      gBtn.className = 'pbtn';
      gBtn.textContent = isMember ? 'Open' : 'Join';
      gBtn.addEventListener('click', async e => {
        e.stopPropagation();
        if (!isMember) {
          await db.ref('groups/' + gid + '/members/' + S.me.uid).set('member').catch(() => {});
          await db.ref('userChats/' + S.me.uid + '/' + gid).update({
            last: 'Joined group',
            ts: TS,
            from: S.me.uid,
            unread: 0
          }).catch(() => {});
        }
        nav('#/u/' + encodeURIComponent(gid));
      });
      row.append(body, gBtn);
      row.addEventListener('click', () => nav('#/u/' + encodeURIComponent(gid)));
      resBox.appendChild(row);
    });

    // 2. Search Contacts / People
    const matchingContacts = [...S.contacts.keys()].filter(uid => {
      const nm = nameOf(uid).toLowerCase();
      const u = S.users.get(uid) || {};
      return nm.includes(q) || String(u.username || '').toLowerCase().includes(q);
    });

    matchingContacts.forEach(uid => {
      const row = document.createElement('div');
      row.className = 'row imsg-row';
      row.dataset.uid = uid;
      row.appendChild(avw(uid, 46));
      const body = document.createElement('div');
      body.className = 'rbody';
      const nm = document.createElement('div');
      nm.className = 'rname';
      paintName(nm, uid);
      const u = S.users.get(uid) || {};
      const sub = document.createElement('div');
      sub.className = 'rprev';
      sub.textContent = '@' + (u.username || 'user');
      body.append(nm, sub);
      const mBtn = document.createElement('button');
      mBtn.type = 'button';
      mBtn.className = 'pbtn';
      mBtn.textContent = 'Message';
      mBtn.addEventListener('click', e => {
        e.stopPropagation();
        nav('#/u/' + encodeURIComponent(uid));
      });
      row.append(body, mBtn);
      row.addEventListener('click', () => openNfcUserProfileCard(uid));
      resBox.appendChild(row);
    });

    // 3. Look up exact @username in Firebase directory
    if (q.length >= 2) {
      db.ref('usernames/' + q).once('value').then(snap => {
        const foundUid = snap.val();
        if (foundUid && foundUid !== S.me.uid && !S.contacts.has(foundUid)) {
          watchUser(foundUid);
          setTimeout(() => {
            if ((S.fq || '').trim().replace(/^@/, '').toLowerCase() !== q) return;
            if (resBox.querySelector(`[data-uid="${CSS.escape(foundUid)}"]`)) return;
            const row = document.createElement('div');
            row.className = 'row imsg-row';
            row.dataset.uid = foundUid;
            row.appendChild(avw(foundUid, 46));
            const body = document.createElement('div');
            body.className = 'rbody';
            const nm = document.createElement('div');
            nm.className = 'rname';
            paintName(nm, foundUid);
            const sub = document.createElement('div');
            sub.className = 'rprev';
            sub.textContent = '@' + q;
            body.append(nm, sub);
            const fBtn = document.createElement('button');
            fBtn.type = 'button';
            fBtn.className = 'pbtn';
            fBtn.textContent = S.sent.has(foundUid) ? 'Requested' : '+ Add';
            fBtn.addEventListener('click', e => {
              e.stopPropagation();
              sendFollowRequest(foundUid);
            });
            row.append(body, fBtn);
            row.addEventListener('click', () => openNfcUserProfileCard(foundUid));
            resBox.appendChild(row);
          }, 180);
        }
      }).catch(() => {});
    }
  }

  if ($('#search-only-inp')) {
    $('#search-only-inp').addEventListener('input', e => {
      S.fq = e.target.value;
      if ($('#search-only-clear')) $('#search-only-clear').hidden = !S.fq;
      renderSearchOnlyPage();
    });
  }
  if ($('#search-only-clear')) {
    $('#search-only-clear').addEventListener('click', () => {
      S.fq = '';
      if ($('#search-only-inp')) $('#search-only-inp').value = '';
      $('#search-only-clear').hidden = true;
      renderSearchOnlyPage();
    });
  }

  /* ═══ Enhanced Apple Chat Settings & Group Admin Sheet (#v-user-profile) ═══ */
  function renderGroupAdminSection(gid) {
    const sec = $('#up-group-admin-sec');
    if (!sec || !S.me) return;
    if (!isGroup(gid)) {
      sec.hidden = true;
      return;
    }
    sec.hidden = false;
    const g = S.groups.get(gid) || { id: gid, name: 'Group', members: {} };
    const members = g.members || {};
    const myRole = members[S.me.uid] || '';
    const isGrpAdmin = (g.owner === S.me.uid) || (myRole === 'admin') || !!S.isAdmin;

    const editBox = $('#up-grp-edit-box');
    if (editBox) {
      editBox.hidden = !isGrpAdmin;
      if ($('#up-grp-name-inp') && document.activeElement !== $('#up-grp-name-inp')) {
        $('#up-grp-name-inp').value = g.name || '';
      }
      if ($('#up-grp-bio-inp') && document.activeElement !== $('#up-grp-bio-inp')) {
        $('#up-grp-bio-inp').value = g.bio || '';
      }
    }

    // Populate contacts not yet in group for quick 1-tap Add to Group
    const quickAddBox = $('#up-grp-quick-add');
    if (quickAddBox) {
      quickAddBox.textContent = '';
      const unaddedFriends = [...S.contacts.keys()].filter(u => u && !members[u]);
      unaddedFriends.forEach(u => {
        const row = document.createElement('div');
        row.className = 'row imsg-row';
        row.style.padding = '8px 14px';
        row.appendChild(avw(u, 38));
        const body = document.createElement('div');
        body.className = 'rbody';
        const nm = document.createElement('div');
        nm.className = 'rname';
        nm.style.fontSize = '14px';
        paintName(nm, u);
        body.appendChild(nm);
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'pbtn';
        addBtn.textContent = '+ Add';
        addBtn.addEventListener('click', async () => {
          await addMemberToGroup(gid, u);
        });
        row.append(body, addBtn);
        quickAddBox.appendChild(row);
      });
    }

    // Populate current Group Members with Admin / Kick controls
    const memList = $('#up-grp-members-list');
    if (memList) {
      memList.textContent = '';
      const memUids = Object.keys(members);
      if ($('#up-grp-count-lbl')) {
        $('#up-grp-count-lbl').textContent = `GROUP MEMBERS (${memUids.length})`;
      }
      memUids.forEach(mUid => {
        watchUser(mUid);
        const role = members[mUid];
        const isOwner = g.owner === mUid;
        const isMemAdmin = isOwner || role === 'admin';
        const row = document.createElement('div');
        row.className = 'row imsg-row';
        row.style.padding = '9px 14px';
        row.appendChild(avw(mUid, 42));

        const body = document.createElement('div');
        body.className = 'rbody';
        const nm = document.createElement('div');
        nm.className = 'rname';
        nm.style.fontSize = '14.5px';
        paintName(nm, mUid);
        const badge = document.createElement('span');
        badge.className = 'role-badge' + (isOwner ? ' creator' : '');
        badge.textContent = isOwner ? 'Creator' : (isMemAdmin ? 'Admin' : 'Member');
        nm.appendChild(badge);

        const uRec = S.users.get(mUid) || {};
        const sub = document.createElement('div');
        sub.className = 'rprev';
        sub.style.fontSize = '12.5px';
        sub.textContent = uRec.username ? ('@' + uRec.username) : (mUid === S.me.uid ? 'You' : 'Member');
        body.append(nm, sub);

        const acts = document.createElement('div');
        acts.style.display = 'inline-flex';
        acts.style.gap = '6px';

        if (isGrpAdmin && mUid !== S.me.uid && !isOwner) {
          const admBtn = document.createElement('button');
          admBtn.type = 'button';
          admBtn.className = 'pbtn line';
          admBtn.style.fontSize = '11.5px';
          admBtn.style.height = '28px';
          admBtn.style.padding = '0 10px';
          admBtn.textContent = isMemAdmin ? 'Dismiss Admin' : 'Make Admin';
          admBtn.addEventListener('click', async e => {
            e.stopPropagation();
            const nextRole = isMemAdmin ? 'member' : 'admin';
            await db.ref('groups/' + gid + '/members/' + mUid).set(nextRole).catch(onDenied);
            if (g.members) g.members[mUid] = nextRole;
            S.groups.set(gid, g);
            renderGroupAdminSection(gid);
            toast(nextRole === 'admin' ? (nameOf(mUid) + ' is now a Group Admin') : ('Removed admin role from ' + nameOf(mUid)));
          });

          const kickBtn = document.createElement('button');
          kickBtn.type = 'button';
          kickBtn.className = 'pbtn warn-pill';
          kickBtn.style.fontSize = '11.5px';
          kickBtn.style.height = '28px';
          kickBtn.style.padding = '0 10px';
          kickBtn.textContent = 'Remove';
          kickBtn.addEventListener('click', async e => {
            e.stopPropagation();
            await db.ref('groups/' + gid + '/members/' + mUid).remove().catch(onDenied);
            await db.ref('userChats/' + mUid + '/' + gid).remove().catch(() => {});
            if (g.members) delete g.members[mUid];
            S.groups.set(gid, g);
            renderGroupAdminSection(gid);
            toast('Removed ' + nameOf(mUid) + ' from group');
          });
          acts.append(admBtn, kickBtn);
        }

        row.append(body, acts);
        memList.appendChild(row);
      });
    }

    if ($('#up-opt-delete-grp-row')) {
      $('#up-opt-delete-grp-row').hidden = !isGrpAdmin;
    }
    if ($('#up-opt-leave-grp-row')) {
      $('#up-opt-leave-grp-row').hidden = false;
    }
  }

  async function addMemberToGroup(gid, targetUid) {
    if (!S.me || !gid || !targetUid) return;
    const g = S.groups.get(gid) || {};
    await db.ref('groups/' + gid + '/members/' + targetUid).set('member').catch(onDenied);
    await db.ref('userChats/' + targetUid + '/' + gid).update({
      last: S.me.name + ' added you to ' + (g.name || 'group'),
      ts: TS,
      from: S.me.uid,
      unread: 1
    }).catch(() => {});
    if (!g.members) g.members = {};
    g.members[targetUid] = 'member';
    S.groups.set(gid, g);
    renderGroupAdminSection(gid);
    toast('Added ' + nameOf(targetUid) + ' to group ✓');
  }

  async function deleteEntireGroup(gid) {
    if (!S.me || !gid || !isGroup(gid)) return;
    const g = S.groups.get(gid) || {};
    if (!(await ask('Delete Group?', 'This will permanently delete "' + (g.name || 'this group') + '" for all members.', 'Delete Group'))) return;
    const members = Object.keys(g.members || {});
    const up = {
      ['groups/' + gid]: null,
      ['chats/' + gid]: null,
      ['userChats/' + S.me.uid + '/' + gid]: null
    };
    members.forEach(mUid => {
      up['userChats/' + mUid + '/' + gid] = null;
    });
    await db.ref().update(up).catch(async () => {
      await db.ref('groups/' + gid).remove().catch(() => {});
      await db.ref('userChats/' + S.me.uid + '/' + gid).remove().catch(() => {});
    });
    S.groups.delete(gid);
    S.index.delete(gid);
    S.deletedChats.set(gid, nowMs());
    saveDeletedChats();
    OrbiaWhatsAppCache.saveMetadataSnapshot(S.me.uid);
    closeUserProfileScreen();
    if (S.cur && S.cur.uid === gid) backToList();
    scheduleListRender();
    toast('Group deleted permanently');
  }

  async function leaveGroupChat(gid) {
    if (!S.me || !gid || !isGroup(gid)) return;
    if (!(await ask('Leave Group?', 'You will no longer receive messages from this group.', 'Leave'))) return;
    await db.ref('groups/' + gid + '/members/' + S.me.uid).remove().catch(() => {});
    await db.ref('userChats/' + S.me.uid + '/' + gid).remove().catch(() => {});
    const g = S.groups.get(gid);
    if (g && g.members) delete g.members[S.me.uid];
    S.index.delete(gid);
    S.deletedChats.set(gid, nowMs());
    saveDeletedChats();
    OrbiaWhatsAppCache.saveMetadataSnapshot(S.me.uid);
    closeUserProfileScreen();
    if (S.cur && S.cur.uid === gid) backToList();
    scheduleListRender();
    toast('You left the group');
  }

  function openUserProfile(uid) {
    if (!uid || !S.me) return;
    activeProfileUid = uid;
    const screen = $('#v-user-profile');
    if (!screen) return;
    screen.hidden = false;
    const grp = isGroup(uid);
    const u = S.users.get(uid) || {};
    const g = grp ? (S.groups.get(uid) || {}) : null;
    const avWrap = $('#up-av-wrap');
    if (avWrap) {
      avWrap.replaceChildren(avw(uid, 128));
    }
    if ($('#up-name')) paintName($('#up-name'), uid, grp ? (g.name || 'Group Chat') : undefined);
    if ($('#up-un')) {
      const memCount = grp && g && g.members ? Object.keys(g.members).length : 0;
      $('#up-un').textContent = grp
        ? (`Group · ${memCount} member${memCount === 1 ? '' : 's'}${g && g.bio ? ' · ' + g.bio : ''}`)
        : ('@' + (u.username || 'user'));
    }
    const ix = S.index.get(uid) || {};
    if ($('#up-opt-pin-cb')) $('#up-opt-pin-cb').checked = !!ix.pinned;
    if ($('#up-opt-mute-cb')) $('#up-opt-mute-cb').checked = !!ix.muted;
    if ($('#up-opt-rm-friend-row')) $('#up-opt-rm-friend-row').hidden = grp || !S.contacts.has(uid);
    if ($('#up-opt-block-row')) $('#up-opt-block-row').hidden = grp;
    if ($('#up-opt-block-lbl')) $('#up-opt-block-lbl').textContent = S.blocked.has(uid) ? 'Unblock Contact' : 'Block Contact';
    syncWallpaperSwatchesUI(uid);
    renderGroupAdminSection(uid);

    const mediaGrid = $('#up-shared-media-grid');
    const mediaSec = $('#up-shared-media-sec');
    if (mediaGrid && mediaSec) {
      mediaGrid.textContent = '';
      const photos = [];
      if (S.cur && S.cur.uid === uid) {
        const clrAt = S.clearedChats.get(uid) || 0;
        S.cur.msgs.forEach(m => {
          const mTs = Number(m.timestamp || m.ts || 0);
          if (clrAt && mTs <= clrAt + 1200) return;
          if (m && m.th && safeImgSrc(m.th)) photos.push(safeImgSrc(m.th));
        });
      }
      mediaSec.hidden = photos.length === 0;
      photos.slice(-6).reverse().forEach(src => {
        const im = new Image();
        im.src = src;
        im.className = 'up-shared-thumb';
        im.addEventListener('click', () => openPhotoViewer(src));
        mediaGrid.appendChild(im);
      });
    }
  }
  function closeUserProfileScreen() {
    activeProfileUid = null;
    if ($('#v-user-profile')) $('#v-user-profile').hidden = true;
  }
  if ($('#up-back')) $('#up-back').addEventListener('click', closeUserProfileScreen);
  if ($('#up-done-btn')) $('#up-done-btn').addEventListener('click', closeUserProfileScreen);
  if ($('#up-call-audio')) $('#up-call-audio').addEventListener('click', () => { const u = activeProfileUid; closeUserProfileScreen(); if (u) window.__cognitoStartCall(u, 'audio'); });
  if ($('#up-call-video')) $('#up-call-video').addEventListener('click', () => { const u = activeProfileUid; closeUserProfileScreen(); if (u) window.__cognitoStartCall(u, 'video'); });
  if ($('#up-tile-search')) {
    $('#up-tile-search').addEventListener('click', () => {
      const u = activeProfileUid;
      closeUserProfileScreen();
      if (u && (!S.cur || S.cur.uid !== u)) nav('#/u/' + encodeURIComponent(u));
      if ($('#inchat-search-bar')) {
        $('#inchat-search-bar').hidden = false;
        if ($('#inchat-q')) $('#inchat-q').focus();
      }
    });
  }

  if ($('#up-grp-save-btn')) {
    $('#up-grp-save-btn').addEventListener('click', async () => {
      const gid = activeProfileUid;
      if (!gid || !isGroup(gid) || !S.me) return;
      const name = ($('#up-grp-name-inp') ? $('#up-grp-name-inp').value.trim() : '');
      const bio = ($('#up-grp-bio-inp') ? $('#up-grp-bio-inp').value.trim() : '');
      if (name.length < 2) {
        toast('Group name must be at least 2 characters.', true);
        return;
      }
      await db.ref('groups/' + gid).update({ name, bio }).catch(onDenied);
      const g = S.groups.get(gid) || { id: gid };
      g.name = name;
      g.bio = bio;
      S.groups.set(gid, g);
      openUserProfile(gid);
      paintChatHeader();
      scheduleListRender();
      toast('Group info updated ✓');
    });
  }

  if ($('#up-grp-add-btn')) {
    $('#up-grp-add-btn').addEventListener('click', async () => {
      const gid = activeProfileUid;
      if (!gid || !isGroup(gid) || !S.me) return;
      const raw = ($('#up-grp-add-inp') ? $('#up-grp-add-inp').value.trim().replace(/^@/, '').toLowerCase() : '');
      if (!raw) return;
      let targetUid = null;
      S.users.forEach((u, k) => {
        if (String(u.username || '').toLowerCase() === raw || String(u.name || '').toLowerCase() === raw) {
          targetUid = k;
        }
      });
      if (!targetUid) {
        const snap = await db.ref('usernames/' + raw).once('value').catch(() => null);
        targetUid = snap && snap.val();
      }
      if (!targetUid) {
        toast('User @' + raw + ' not found.', true);
        return;
      }
      if ($('#up-grp-add-inp')) $('#up-grp-add-inp').value = '';
      await addMemberToGroup(gid, targetUid);
    });
  }

  if ($('#up-opt-delete-grp-row')) {
    $('#up-opt-delete-grp-row').addEventListener('click', () => {
      if (activeProfileUid && isGroup(activeProfileUid)) deleteEntireGroup(activeProfileUid);
    });
  }
  if ($('#up-opt-leave-grp-row')) {
    $('#up-opt-leave-grp-row').addEventListener('click', () => {
      if (activeProfileUid && isGroup(activeProfileUid)) leaveGroupChat(activeProfileUid);
    });
  }

  $$('#up-bg-grid .up-bg-swatch').forEach(btn => {
    btn.addEventListener('click', () => {
      triggerSingleTouchHaptic(10);
      const bgId = btn.dataset.bg || 'aurora-auto';
      if (bgId === 'custom') {
        if ($('#up-bg-file')) $('#up-bg-file').click();
        return;
      }
      setChatWallpaperForPeer(activeProfileUid || (S.cur && S.cur.uid), bgId);
      toast('Wallpaper & matched chat bubbles applied ✨');
    });
  });

  if ($('#up-bg-file')) {
    $('#up-bg-file').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        const dataUrl = await toAvatar(f, 1440);
        setChatWallpaperForPeer(activeProfileUid || (S.cur && S.cur.uid), dataUrl);
        toast('Custom chat wallpaper applied ✨');
      } catch {
        toast('Couldn’t load image.', true);
      }
    });
  }

  if ($('#up-opt-pin-cb')) {
    $('#up-opt-pin-cb').addEventListener('change', async e => {
      if (!activeProfileUid || !S.me) return;
      await db.ref('userChats/' + S.me.uid + '/' + activeProfileUid + '/pinned').set(!!e.target.checked).catch(onDenied);
    });
  }
  if ($('#up-opt-mute-cb')) {
    $('#up-opt-mute-cb').addEventListener('change', async e => {
      if (!activeProfileUid || !S.me) return;
      await db.ref('userChats/' + S.me.uid + '/' + activeProfileUid + '/muted').set(!!e.target.checked).catch(onDenied);
    });
  }
  if ($('#up-opt-clear-row')) {
    $('#up-opt-clear-row').addEventListener('click', async () => {
      const u = activeProfileUid;
      if (!u) return;
      await clearChatMessagesOnly(u);
      closeUserProfileScreen();
    });
  }
  if ($('#up-opt-rm-friend-row')) {
    $('#up-opt-rm-friend-row').addEventListener('click', async () => {
      const u = activeProfileUid;
      if (!u) return;
      await removeFriend(u);
      closeUserProfileScreen();
    });
  }
  if ($('#up-opt-del-row')) {
    $('#up-opt-del-row').addEventListener('click', () => {
      const u = activeProfileUid;
      closeUserProfileScreen();
      if (u) {
        if (isGroup(u)) {
          const g = S.groups.get(u) || {};
          if (g.owner === S.me.uid || (g.members && g.members[S.me.uid] === 'admin')) {
            deleteEntireGroup(u);
            return;
          }
        }
        deleteConversation(u);
      }
    });
  }
  async function unblockUser(uid) {
    if (!S.me || !uid) return;
    await db.ref('blocks/' + S.me.uid + '/' + uid).remove().catch(onDenied);
    S.blocked.delete(uid);
    paintComposer();
    paintProfile();
    toast('Unblocked ' + nameOf(uid));
  }
  if ($('#up-opt-block-row')) {
    $('#up-opt-block-row').addEventListener('click', async () => {
      const u = activeProfileUid;
      if (!u || !S.me) return;
      if (S.blocked.has(u)) {
        await unblockUser(u);
      } else {
        await db.ref('blocks/' + S.me.uid + '/' + u).set(TS).catch(onDenied);
        S.blocked.set(u, true);
        toast('Blocked ' + nameOf(u));
      }
      closeUserProfileScreen();
      paintComposer();
      renderList();
    });
  }

  /* ═══ 12. Clean Minimal Monochrome Settings Page (#v-profile) ═══ */
  function paintProfile() {
    if (!S.me) return;
    const rec = S.users.get(S.me.uid) || {};
    const avSlot = $('#pf-av');
    if (avSlot) {
      const old = avSlot.querySelector('.avw');
      if (old) old.remove();
      avSlot.prepend(avw(S.me.uid, 84));
    }
    if ($('#pf-title')) paintName($('#pf-title'), S.me.uid);
    if ($('#pf-hero-un')) $('#pf-hero-un').textContent = (rec.username ? ('@' + rec.username) : '@user');
    if ($('#pf-remove')) $('#pf-remove').hidden = !S.photos.has(S.me.uid);
    if ($('#pf-name') && document.activeElement !== $('#pf-name')) $('#pf-name').value = S.me.name || '';
    if ($('#pf-un')) $('#pf-un').textContent = rec.username ? ('@' + rec.username) : 'Not set';
    if ($('#pf-email')) $('#pf-email').textContent = S.me.email || '';
    if ($('#pf-blocked-n')) $('#pf-blocked-n').textContent = S.blocked.size ? (S.blocked.size + ' blocked') : 'None ›';
    if ($('#pf-sound')) $('#pf-sound').checked = !!prefs.sound;

    if ($('#pf-admin-hdr')) $('#pf-admin-hdr').hidden = !S.isAdmin;
    if ($('#pf-admin')) $('#pf-admin').hidden = !S.isAdmin;

    const upSub = $('#pf-update-sub');
    const upBtn = $('#pf-update-pill');
    if (upSub) {
      const u = S.appUpdate;
      const hasNew = !!(u && u.versionCode && u.versionCode > APP_VERSION_CODE && u.apkUrl);
      upSub.textContent = hasNew ? ('Update v' + u.versionName + ' available') : ('v' + APP_VERSION_NAME + ' · Up to date');
      if (upBtn) upBtn.textContent = hasNew ? 'Update' : 'Check';
    }
    if ($('#pf-bottom-version')) {
      $('#pf-bottom-version').textContent = `Orbia v${APP_VERSION_NAME} (Build ${APP_VERSION_CODE})`;
    }
    updateTopRightThemeButtonUI();
  }

  if ($('#pf-av')) $('#pf-av').addEventListener('click', () => $('#pf-file').click());
  if ($('#pf-change')) $('#pf-change').addEventListener('click', () => $('#pf-file').click());
  if ($('#pf-file')) {
    $('#pf-file').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f || !S.me) return;
      try {
        const dataUrl = await toAvatar(f, 420);
        await db.ref().update({
          ['photos/' + S.me.uid]: dataUrl,
          ['users/' + S.me.uid + '/pv']: TS
        });
        S.photos.set(S.me.uid, dataUrl);
        refreshAvatarsForUid(S.me.uid);
        paintProfile();
        toast('Profile photo updated ✨');
      } catch (err) {
        onDenied(err);
        toast('Couldn’t update photo.', true);
      }
    });
  }

  if ($('#pf-remove')) {
    $('#pf-remove').addEventListener('click', async () => {
      if (!S.me || !S.photos.has(S.me.uid)) return;
      if (!(await ask('Remove profile photo?', 'Your profile will return to the grey circle with your initial letter.', 'Remove'))) return;
      try {
        await db.ref().update({
          ['photos/' + S.me.uid]: null,
          ['users/' + S.me.uid + '/pv']: null
        });
        S.photos.delete(S.me.uid);
        refreshAvatarsForUid(S.me.uid);
        paintProfile();
        toast('Profile photo removed');
      } catch (err) {
        onDenied(err);
        toast('Couldn’t remove photo.', true);
      }
    });
  }

  if ($('#pf-name')) {
    $('#pf-name').addEventListener('input', () => {
      if ($('#pf-save')) $('#pf-save').hidden = $('#pf-name').value.trim() === S.me.name;
    });
  }
  if ($('#pf-save')) {
    $('#pf-save').addEventListener('click', async () => {
      if (!S.me) return;
      const v = $('#pf-name').value.trim().slice(0, 40);
      if (v.length < 2) return;
      S.me.name = v;
      await db.ref('users/' + S.me.uid + '/name').set(v).catch(onDenied);
      $('#pf-save').hidden = true;
      paintProfile();
      toast('Name saved');
    });
  }

  if ($('#pf-un-btn')) {
    $('#pf-un-btn').addEventListener('click', () => {
      if (!S.me) return;
      const rec = S.users.get(S.me.uid) || {};
      if ($('#un-in')) $('#un-in').value = rec.username || '';
      setMsg('#un-msg', '');
      if ($('#dlg-un')) $('#dlg-un').showModal();
    });
  }
  if ($('#un-no')) $('#un-no').addEventListener('click', () => $('#dlg-un').close());
  if ($('#un-ok')) {
    $('#un-ok').addEventListener('click', async () => {
      if (!S.me) return;
      const nextUn = ($('#un-in') ? $('#un-in').value.trim().toLowerCase() : '');
      const rec = S.users.get(S.me.uid) || {};
      if (!UN_RE.test(nextUn)) return setMsg('#un-msg', 'Use 3–20 letters, numbers, dot or underscore.', 'bad');
      const st = await checkName(nextUn, rec.username || null);
      if (st === 'taken') return setMsg('#un-msg', 'That username is already taken.', 'bad');
      await setUsername(S.me.uid, nextUn, rec.username || null, S.me.name, S.me.email || '').catch(onDenied);
      store.set('cognito.un.' + S.me.uid, nextUn);
      $('#dlg-un').close();
      toast('Username updated to @' + nextUn);
    });
  }

  function renderBlockedUsers() {
    const box = $('#bl-list');
    if (!box) return;
    box.textContent = '';
    if (!S.blocked.size) {
      box.innerHTML = '<div class="empty"><strong>No blocked users</strong></div>';
      return;
    }
    S.blocked.forEach((_, uid) => {
      const row = document.createElement('div');
      row.className = 'row imsg-row';
      row.appendChild(avw(uid, 42));
      const nm = document.createElement('span');
      nm.className = 'rname';
      nm.style.flex = '1';
      paintName(nm, uid);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pbtn line';
      btn.textContent = 'Unblock';
      btn.addEventListener('click', async () => {
        await unblockUser(uid);
        renderBlockedUsers();
      });
      row.append(nm, btn);
      box.appendChild(row);
    });
  }
  if ($('#pf-blocked')) $('#pf-blocked').addEventListener('click', () => { renderBlockedUsers(); $('#dlg-blocked').showModal(); });
  if ($('#bl-x')) $('#bl-x').addEventListener('click', () => $('#dlg-blocked').close());

  if ($('#pf-sound')) {
    $('#pf-sound').addEventListener('change', e => {
      prefs.sound = !!e.target.checked;
      savePrefs();
    });
  }
  if ($('#pf-reset')) {
    $('#pf-reset').addEventListener('click', async () => {
      if (!S.me || !S.me.email) return;
      await auth.sendPasswordResetEmail(S.me.email).catch(onDenied);
      toast('Password reset email sent to ' + S.me.email);
    });
  }
  if ($('#pf-out')) {
    $('#pf-out').addEventListener('click', () => {
      history.replaceState(null, '', '#/');
      signOut();
    });
  }

  /* ═══ Admin Control Page (#dlg-bg Manage Users & Badges) ═══ */
  let adminWatchedAll = false;
  let selectedAdminUid = null;

  function watchAllUsersForAdmin() {
    if (adminWatchedAll) return;
    adminWatchedAll = true;
    const allRef = db.ref('users');
    listen(allRef, 'child_added', s => {
      const v = s.val();
      if (v) S.users.set(s.key, { uid: s.key, ...v });
      if ($('#dlg-bg') && $('#dlg-bg').open) renderAdminUsers();
    });
    listen(allRef, 'child_changed', s => {
      const v = s.val();
      if (v) S.users.set(s.key, { uid: s.key, ...v });
      if ($('#dlg-bg') && $('#dlg-bg').open) renderAdminUsers();
    });
  }

  function showAdminList() {
    selectedAdminUid = null;
    if ($('#bg-list')) $('#bg-list').hidden = false;
    if ($('#bg-wrap')) $('#bg-wrap').hidden = false;
    if ($('#bg-card')) $('#bg-card').hidden = true;
    if ($('#bg-back')) $('#bg-back').hidden = true;
    if ($('#bg-title')) $('#bg-title').textContent = 'Manage Users & Badges';
  }

  function renderAdminUsers() {
    if (selectedAdminUid) {
      renderAdminUserCard(selectedAdminUid);
      return;
    }
    const list = $('#bg-list');
    if (!list) return;
    const q = ($('#bg-q') ? $('#bg-q').value.trim().replace(/^@/, '').toLowerCase() : '');
    list.textContent = '';
    const all = [...S.users.values()].filter(u => {
      if (!u || !u.uid) return false;
      if (!q) return true;
      return String(u.name || '').toLowerCase().includes(q) || String(u.username || '').toLowerCase().includes(q);
    });
    if (!all.length) {
      list.innerHTML = '<div class="empty"><strong>No matching users</strong></div>';
      return;
    }
    all.forEach(u => {
      const row = document.createElement('div');
      row.className = 'row imsg-row';
      row.appendChild(avw(u.uid, 44));
      const body = document.createElement('div');
      body.className = 'rbody';
      const nm = document.createElement('div');
      nm.className = 'rname';
      paintName(nm, u.uid);
      const sub = document.createElement('div');
      sub.className = 'rprev';
      sub.textContent = '@' + (u.username || 'user') + (S.disabled.has(u.uid) ? ' · DISABLED' : '');
      body.append(nm, sub);
      row.appendChild(body);
      row.addEventListener('click', () => {
        selectedAdminUid = u.uid;
        renderAdminUserCard(u.uid);
      });
      list.appendChild(row);
    });
  }

  function renderAdminUserCard(uid) {
    const card = $('#bg-card');
    if (!card) return;
    if ($('#bg-list')) $('#bg-list').hidden = true;
    if ($('#bg-wrap')) $('#bg-wrap').hidden = true;
    card.hidden = false;
    if ($('#bg-back')) $('#bg-back').hidden = false;
    if ($('#bg-title')) $('#bg-title').textContent = 'Manage User';

    const u = S.users.get(uid) || { uid };
    const isVer = !!(u.verified || u.badge);
    const isDis = S.disabled.has(uid);

    card.innerHTML = '';
    const hero = document.createElement('div');
    hero.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 0';
    hero.appendChild(avw(uid, 96));
    const nm = document.createElement('div');
    nm.className = 'pf-name-big';
    paintName(nm, uid);
    const un = document.createElement('div');
    un.className = 'pf-hero-un';
    un.textContent = '@' + (u.username || 'user');
    hero.append(nm, un);
    card.appendChild(hero);

    const acts = document.createElement('div');
    acts.style.cssText = 'display:flex;flex-direction:column;gap:10px;padding:8px 0';

    const verBtn = document.createElement('button');
    verBtn.type = 'button';
    verBtn.className = 'btn ' + (isVer ? '' : 'primary');
    verBtn.textContent = isVer ? 'Remove Verified Badge ✓' : 'Grant Verified Badge ✓';
    verBtn.addEventListener('click', async () => {
      await db.ref('users/' + uid + '/verified').set(isVer ? null : true).catch(onDenied);
      toast(isVer ? 'Verified badge removed' : 'Verified badge granted ✓');
    });

    const disBtn = document.createElement('button');
    disBtn.type = 'button';
    disBtn.className = 'btn warn';
    disBtn.textContent = isDis ? 'Re-Enable User Account' : 'Disable User Account';
    disBtn.addEventListener('click', async () => {
      await db.ref('disabled/' + uid).set(isDis ? null : true).catch(onDenied);
      toast(isDis ? 'Account re-enabled' : 'Account disabled');
      renderAdminUserCard(uid);
    });

    acts.append(verBtn, disBtn);
    card.appendChild(acts);
  }

  if ($('#pf-bg')) {
    $('#pf-bg').addEventListener('click', () => {
      watchAllUsersForAdmin();
      if ($('#bg-q')) $('#bg-q').value = '';
      showAdminList();
      renderAdminUsers();
      if ($('#dlg-bg')) $('#dlg-bg').showModal();
    });
  }
  if ($('#bg-x')) $('#bg-x').addEventListener('click', () => $('#dlg-bg').close());
  if ($('#bg-back')) $('#bg-back').addEventListener('click', () => { showAdminList(); renderAdminUsers(); });
  if ($('#bg-q')) $('#bg-q').addEventListener('input', renderAdminUsers);

  if ($('#pf-admin-update')) {
    $('#pf-admin-update').addEventListener('click', () => {
      const cur = S.appUpdate || {};
      if ($('#adu-code')) $('#adu-code').value = cur.versionCode ? String(cur.versionCode + 1) : String(APP_VERSION_CODE + 1);
      if ($('#adu-name')) $('#adu-name').value = cur.versionName || APP_VERSION_NAME;
      if ($('#adu-url')) $('#adu-url').value = cur.apkUrl || '';
      if ($('#adu-notes')) $('#adu-notes').value = cur.notes || '';
      if ($('#adu-force')) $('#adu-force').checked = !!cur.force;
      setMsg('#adu-err', '');
      if ($('#dlg-admin-update')) $('#dlg-admin-update').showModal();
    });
  }
  if ($('#adu-x')) $('#adu-x').addEventListener('click', () => $('#dlg-admin-update').close());
  if ($('#adu-no')) $('#adu-no').addEventListener('click', () => $('#dlg-admin-update').close());
  if ($('#adu-clear')) {
    $('#adu-clear').addEventListener('click', async () => {
      await db.ref('appUpdate').remove().catch(onDenied);
      $('#dlg-admin-update').close();
      toast('Active app update cleared');
    });
  }
  if ($('#adu-go')) {
    $('#adu-go').addEventListener('click', async () => {
      const versionCode = parseInt($('#adu-code').value.trim(), 10);
      const versionName = $('#adu-name').value.trim();
      const apkUrl = $('#adu-url').value.trim();
      const notes = $('#adu-notes').value.trim().slice(0, 500);
      const force = !!$('#adu-force').checked;
      if (!versionCode || !versionName || !apkUrl.startsWith('https://')) {
        return setMsg('#adu-err', 'Enter a valid build number, version name, and HTTPS APK URL.', 'bad');
      }
      await db.ref('appUpdate').set({ versionCode, versionName, apkUrl, notes, force, ts: TS }).catch(onDenied);
      $('#dlg-admin-update').close();
      toast('Published v' + versionName + ' OTA update 🚀');
    });
  }
  if ($('#pf-check-update')) {
    $('#pf-check-update').addEventListener('click', async () => {
      const snap = await db.ref('appUpdate').once('value').catch(() => null);
      const u = snap && snap.val();
      S.appUpdate = u || null;
      paintProfile();
      if (u && u.versionCode > APP_VERSION_CODE && u.apkUrl) {
        if (await ask('Update v' + u.versionName + ' Available 🚀', u.notes || 'Install the latest version of Orbia now.', 'Download')) {
          window.open(u.apkUrl, '_blank', 'noopener,noreferrer');
        }
      } else {
        toast('You’re running the latest version (' + APP_VERSION_NAME + ') ✓');
      }
    });
  }

  /* ═══ Boot Firebase Auth Listener ═══ */
  let bootResolved = false;
  const bootFallbackTimer = setTimeout(() => {
    if (!bootResolved) {
      bootResolved = true;
      if ($('#boot')) $('#boot').hidden = true;
      if (!registering) routeAuth(auth.currentUser);
    }
  }, 2000);

  auth.onAuthStateChanged(user => {
    bootResolved = true;
    clearTimeout(bootFallbackTimer);
    if ($('#boot')) $('#boot').hidden = true;
    if (registering) return;
    routeAuth(user);
  });
}
// === END CONTROLLER ===

export default function App() {
  useEffect(() => {
    ensureFirebaseLoaded()
      .then(() => {
        bootOrbiaEngine();
      })
      .catch(err => {
        console.error('Failed to initialize Orbia:', err);
        const bootEl = document.getElementById('boot');
        if (bootEl) bootEl.hidden = true;
        const authEl = document.getElementById('auth');
        if (authEl) authEl.hidden = false;
      });
  }, []);

  return (
    <div className="cognito-react-shell" style={{ height: '100dvh', width: '100%' }}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></symbol>
          <symbol id="i-back" viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></symbol>
          <symbol id="i-chevron" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></symbol>
          <symbol id="i-up" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></symbol>
          <symbol id="i-cam" viewBox="0 0 24 24"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></symbol>
          <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol>
          <symbol id="i-chat" viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.1 1 4.1 2.7 5.5-.2 1.4-.9 2.8-1.7 3.8 1.8-.2 3.6-.8 4.9-1.7 1.3.4 2.7.6 4.1.6 5.5 0 10-3.6 10-8.2S17.5 3 12 3z" fill="currentColor" stroke="none"/></symbol>
          <symbol id="i-users" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17.2 14.5c2.6.1 4.4 1.9 4.9 4.5"/></symbol>
          <symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 20c.8-4 3.8-6 8-6s7.2 2 8 6"/></symbol>
          <symbol id="i-verified" viewBox="0 0 24 24"><path d="M12.00 1.70 L15.33 3.96 L19.28 4.72 L20.04 8.67 L22.30 12.00 L20.04 15.33 L19.28 19.28 L15.33 20.04 L12.00 22.30 L8.67 20.04 L4.72 19.28 L3.96 15.33 L1.70 12.00 L3.96 8.67 L4.72 4.72 L8.67 3.96Z" fill="#0A84FF" stroke="#0A84FF" strokeWidth="1.4" strokeLinejoin="round"/><path d="M8.1 12.4l2.7 2.7 5.2-5.6" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></symbol>
          <symbol id="i-compose" viewBox="0 0 24 24"><path d="M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></symbol>
          <symbol id="i-edit" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></symbol>
          <symbol id="i-reply" viewBox="0 0 24 24"><path d="M9 17l-5-5 5-5"/><path d="M4 12h11a5 5 0 0 1 5 5v2"/></symbol>
          <symbol id="i-copy" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></symbol>
          <symbol id="i-heart" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></symbol>
          <symbol id="i-smile" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></symbol>
          <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"/></symbol>
          <symbol id="i-moon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></symbol>
          <symbol id="i-mic" viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="19" x2="12" y2="22"/></symbol>
          <symbol id="i-speaker" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></symbol>
          <symbol id="i-flip" viewBox="0 0 24 24"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></symbol>
          <symbol id="i-eye" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></symbol>
          <symbol id="i-eye-off" viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-6.5 0-10-8-10-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="m1 1 22 22"/></symbol>
          <symbol id="i-pin" viewBox="0 0 24 24"><path d="M15 4.5l-4 4L7 10l-1.5 1.5 7 7L14 17l1.5-4 4-4M9 15l-4.5 4.5M14.5 4L20 9.5"/></symbol>
          <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
          <symbol id="i-mail" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3 7 9 6 9-6"/></symbol>
          <symbol id="i-lock" viewBox="0 0 24 24"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></symbol>
          <symbol id="i-at" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/></symbol>
          <symbol id="i-bell" viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></symbol>
          <symbol id="i-bell-off" viewBox="0 0 24 24"><path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M18.63 13A17.89 17.89 0 0 1 18 8"/><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="M18 8a6 6 0 0 0-9.33-5"/><line x1="1" y1="1" x2="23" y2="23"/></symbol>
          <symbol id="i-phone" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></symbol>
          <symbol id="i-video" viewBox="0 0 24 24"><path d="m22 8-6 4 6 4V8z"/><rect x="2" y="6" width="14" height="12" rx="3"/></symbol>
          <symbol id="i-gear" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></symbol>
          <symbol id="i-nfc" viewBox="0 0 24 24"><path d="M6 8.32a7.43 7.43 0 0 1 0 7.36"/><path d="M9.46 6.21a11.76 11.76 0 0 1 0 11.58"/><path d="M12.91 4.1a15.91 15.91 0 0 1 .01 15.8"/><path d="M16.37 2a20.16 20.16 0 0 1 0 20"/></symbol>
          <symbol id="i-trash" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></symbol>
          <symbol id="i-ban" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></symbol>
          <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></symbol>
        </defs>
      </svg>

      <div id="boot">
        <img className="mark" alt="Orbia" src="/logo.png" />
      </div>

      {/* ── AUTH SCREEN ── */}
      <main id="auth" hidden>
        <div id="auth-box">
          <div className="auth-brand">
            <img className="mark" alt="Orbia" src="/logo.png" />
            <h1 data-app="">Orbia</h1>
            <p>Fast, private, ephemeral messaging</p>
          </div>
          <div className="auth-tabs" id="auth-tabs">
            <button type="button" id="tab-login" className="on">Sign In</button>
            <button type="button" id="tab-register">Create Account</button>
          </div>

          <form id="login" className="panel" noValidate>
            <div className="inp-wrap">
              <svg className="ic"><use href="#i-mail"/></svg>
              <input id="email" type="email" autoComplete="username" inputMode="email" autoCapitalize="off" spellCheck="false" placeholder="Email or @username" aria-label="Email address" />
            </div>
            <div className="inp-wrap">
              <svg className="ic"><use href="#i-lock"/></svg>
              <input id="pass" type="password" autoComplete="current-password" placeholder="Password" aria-label="Password" />
              <button type="button" className="pw-eye" data-for="pass" aria-label="Show password"><svg className="ic"><use href="#i-eye"/></svg></button>
            </div>
            <p className="status bad" id="auth-err" role="alert"></p>
            <button className="btn primary" id="auth-btn" type="submit">Sign In</button>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
              <button className="link" id="forgot" type="button">Forgot password?</button>
              <button className="link" id="go-register" type="button">Create Account →</button>
            </div>
          </form>

          <form id="register" className="panel" noValidate hidden>
            <div className="inp-wrap"><svg className="ic"><use href="#i-user"/></svg><input id="r-name" autoComplete="name" maxLength="40" placeholder="Full name" /></div>
            <div className="inp-wrap"><svg className="ic"><use href="#i-at"/></svg><input id="r-user" autoComplete="off" autoCapitalize="off" spellCheck="false" maxLength="20" placeholder="username (3–20 chars)" /></div>
            <div className="inp-wrap"><svg className="ic"><use href="#i-mail"/></svg><input id="r-email" type="email" autoComplete="email" inputMode="email" placeholder="Email address" /></div>
            <div className="inp-wrap"><svg className="ic"><use href="#i-lock"/></svg><input id="r-pass" type="password" autoComplete="new-password" placeholder="Password (8+ chars)" /><button type="button" className="pw-eye" data-for="r-pass"><svg className="ic"><use href="#i-eye"/></svg></button></div>
            <div className="inp-wrap"><svg className="ic"><use href="#i-lock"/></svg><input id="r-pass2" type="password" autoComplete="new-password" placeholder="Confirm password" /><button type="button" className="pw-eye" data-for="r-pass2"><svg className="ic"><use href="#i-eye"/></svg></button></div>
            <p className="status bad" id="r-err" role="alert"></p>
            <button className="btn primary" id="r-btn" type="submit">Create Account</button>
            <p className="alt">Already have an account? <button className="link" id="go-login" type="button">Sign in</button></p>
          </form>

          <form id="gate" className="panel" noValidate hidden>
            <h2 style={{ fontSize: '20px', textAlign: 'center', margin: '0' }}>Complete your profile</h2>
            <div className="inp-wrap"><svg className="ic"><use href="#i-user"/></svg><input id="g-name" maxLength="40" placeholder="Your full name" /></div>
            <div className="inp-wrap"><svg className="ic"><use href="#i-at"/></svg><input id="g-user" maxLength="20" placeholder="username" /></div>
            <p className="status" id="g-msg" role="alert"></p>
            <button className="btn primary" id="g-btn" type="submit">Continue</button>
            <button className="link" id="g-out" type="button" style={{ alignSelf: 'center' }}>Use a different account</button>
          </form>
        </div>
      </main>

      {/* ── MAIN APPLICATION (4 Pages: 1 Messages | 2 People | 3 Search + NFC Scan | 4 Settings) ── */}
      <div id="app" hidden data-view="list">
        <nav id="nav" aria-label="Main">
          <button className="tab on" id="t-chats" data-t="chats" type="button">
            <span className="tab-ic-wrap">
              <svg className="ic"><use href="#i-chat"/></svg>
              <b className="tbadge" id="tb-chats" hidden>1</b>
            </span>
            <span className="tab-lbl">Messages</span>
          </button>
          <button className="tab" id="t-people" data-t="people" type="button">
            <span className="tab-ic-wrap">
              <svg className="ic"><use href="#i-users"/></svg>
              <b className="tbadge" id="tb-people" hidden></b>
            </span>
            <span className="tab-lbl">People</span>
          </button>
          <button className="tab" id="t-search" data-t="search" type="button">
            <span className="tab-ic-wrap">
              <svg className="ic"><use href="#i-search"/></svg>
            </span>
            <span className="tab-lbl">Search</span>
          </button>
          <button className="tab" id="b-me" data-t="me" type="button">
            <span className="tab-ic-wrap">
              <svg className="ic"><use href="#i-gear"/></svg>
            </span>
            <span className="tab-lbl">Settings</span>
          </button>
        </nav>

        <aside id="side">
          {/* ── PAGE 1: MESSAGES LIST SCREEN ── */}
          <section id="v-list" className="page">
            <div className="imsg-top-utility">
              <button type="button" className="imsg-edit-link" id="msg-edit-btn">Edit</button>
              <button className="imsg-compose-btn" id="chat-new-grp-btn" type="button" title="New Group / Compose" aria-label="New Group">
                <svg className="ic"><use href="#i-compose"/></svg>
              </button>
            </div>

            <header className="imsg-large-title-bar">
              <h1>Messages</h1>
            </header>

            <div id="chat-searchrow" className="imsg-search-bar">
              <svg className="ic search-ic"><use href="#i-search"/></svg>
              <input id="chat-q" type="search" placeholder="Search messages or groups" autoComplete="off" autoCapitalize="off" spellCheck="false" aria-label="Search" />
              <button type="button" id="chat-q-clear" className="ios26-clear" hidden aria-label="Clear search">✕</button>
            </div>

            <div className="imsg-filter-pills" id="msg-chips-row">
              <button type="button" className="cognito-pill-chip on" id="msg-chip-all" data-mc="all">All</button>
              <button type="button" className="cognito-pill-chip" id="msg-chip-unread" data-mc="unread">Unread</button>
              <button type="button" className="cognito-pill-chip" id="msg-chip-groups" data-mc="groups">Groups</button>
            </div>

            <div id="list" className="scroll"></div>
            <div id="list-empty" className="empty" hidden></div>
          </section>

          {/* ── PAGE 2: PEOPLE TAB (NFC Removed from People Page!) ── */}
          <section id="v-people" className="page" hidden>
            <div className="imsg-top-utility" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="imsg-edit-link" id="people-connect-btn">
                <svg className="ic" style={{ width: '16px', height: '16px' }}><use href="#i-nfc"/></svg>
                <span>NFC Radar</span>
              </button>
            </div>
            <header className="imsg-large-title-bar">
              <h1>People</h1>
            </header>
            <div className="scroll" style={{ padding: '4px 16px 100px' }}>
              <div id="req-block" hidden>
                <div className="sec">Add Requests <span id="rq-n"></span></div>
                <div id="req-list"></div>
              </div>
              <div className="sec">Following &amp; Friends <span id="fr-n"></span></div>
              <div id="fr-list"></div>
              <div id="fr-empty" className="empty" hidden>
                <strong>No people added yet</strong>Open the Search tab to search people or scan nearby via NFC.
              </div>
            </div>
          </section>

          {/* ── PAGE 3: SEARCH PEOPLE & GROUPS DIV + RIGHT-SIDE NFC SCAN BUTTON (#v-search) ── */}
          <section id="v-search" className="page" hidden>
            <div className="search-only-page-wrap" id="search-only-wrap">
              <div className="search-bar-with-nfc">
                <div className="imsg-search-bar search-only-bar">
                  <svg className="ic search-ic"><use href="#i-search"/></svg>
                  <input id="search-only-inp" type="search" placeholder="Search @username, people or groups…" autoComplete="off" autoCapitalize="off" spellCheck="false" />
                  <button type="button" id="search-only-clear" className="ios26-clear" hidden>✕</button>
                </div>
                <button type="button" className="search-nfc-scan-btn" id="search-nfc-scan-btn" title="Scan nearby via NFC Radar">
                  <svg className="ic" style={{ width: '16px', height: '16px' }}><use href="#i-nfc"/></svg>
                  <span>Scan</span>
                </button>
              </div>
              <div id="search-only-results" className="scroll"></div>
            </div>
          </section>

          {/* ── PAGE 4: CLEAN MINIMAL MONOCHROME SETTINGS PAGE (#v-profile) ── */}
          <section id="v-profile" className="page" hidden>
            <div className="imsg-top-utility" style={{ paddingTop: '14px' }}>
              <span style={{ fontSize: '13px', color: 'var(--muted)', fontWeight: '600' }}>Account &amp; App</span>
              <button type="button" className="pf-top-theme-pill" id="pf-top-theme-btn">
                <svg className="ic" style={{ width: '17px', height: '17px' }}><use href="#i-moon"/></svg>
                <span>Dark</span>
              </button>
            </div>
            <header className="imsg-large-title-bar">
              <h1>Settings</h1>
            </header>

            <div className="pad scroll" style={{ paddingBottom: '112px' }}>
              <div className="pf-minimal-hero">
                <button className="avbtn" id="pf-av" type="button" aria-label="Change photo">
                  <span className="cam"><svg className="ic"><use href="#i-cam"/></svg></span>
                </button>
                <input type="file" id="pf-file" accept="image/*" hidden />
                <div className="pf-minimal-meta">
                  <div className="pf-name-big" id="pf-title"></div>
                  <div className="pf-hero-un" id="pf-hero-un"></div>
                  <div className="pf-minimal-links">
                    <button type="button" className="link" id="pf-change">Edit Photo</button>
                    <button type="button" className="link" id="pf-remove" style={{ color: 'var(--danger)' }} hidden>Remove Photo</button>
                  </div>
                </div>
              </div>

              <div className="pf-sec-title">PROFILE</div>
              <div className="group pf-mono-group">
                <label className="field">
                  <span className="pf-mono-lbl">Name</span>
                  <input id="pf-name" maxLength="40" placeholder="Your name" />
                  <button className="btn primary" id="pf-save" type="button" hidden style={{ height: '28px', padding: '0 11px', fontSize: '12px' }}>Save</button>
                </label>
                <div className="field">
                  <span className="pf-mono-lbl">Username</span>
                  <div className="val" id="pf-un"></div>
                  <button className="pbtn line" id="pf-un-btn" type="button">Edit</button>
                </div>
                <div className="field">
                  <span className="pf-mono-lbl">Email</span>
                  <div className="val" id="pf-email"></div>
                </div>
              </div>

              <div className="pf-sec-title">PREFERENCES</div>
              <div className="group pf-mono-group">
                <label className="toggle">
                  <span>Message Ring &amp; Haptics<small>Harmonic bell ring on receive &amp; 3× heart pulse</small></span>
                  <input type="checkbox" id="pf-sound" defaultChecked /><i></i>
                </label>
                <button className="row-btn" id="pf-blocked" type="button">
                  <span className="pf-mono-lbl">Blocked Contacts</span>
                  <small id="pf-blocked-n" style={{ color: 'var(--muted)' }}>None ›</small>
                </button>
                <div className="field" id="pf-check-update" style={{ cursor: 'pointer' }}>
                  <div>
                    <div className="pf-mono-lbl">App Version</div>
                    <small id="pf-update-sub" style={{ color: 'var(--muted)', fontSize: '12px' }}>v4.1.0 · Up to date</small>
                  </div>
                  <button className="pbtn line" id="pf-update-pill" type="button">Check</button>
                </div>
              </div>

              <div className="pf-sec-title" id="pf-admin-hdr" hidden>ADMIN</div>
              <div className="group pf-mono-group" id="pf-admin" hidden>
                <button className="row-btn" id="pf-bg" type="button">
                  <span className="pf-mono-lbl">Manage Users &amp; Verified Badges</span>
                  <small style={{ color: 'var(--muted)' }}>Open ›</small>
                </button>
                <button className="row-btn" id="pf-admin-update" type="button">
                  <span className="pf-mono-lbl">Push App Update (APK)</span>
                  <small style={{ color: 'var(--muted)' }}>OTA ›</small>
                </button>
              </div>

              <div className="pf-sec-title">SESSION</div>
              <div className="group pf-mono-group">
                <button className="row-btn" id="pf-reset" type="button">
                  <span className="pf-mono-lbl">Reset Password via Email</span>
                </button>
                <button className="row-btn danger" id="pf-out" type="button">
                  <span style={{ fontWeight: '600' }}>Sign Out</span>
                </button>
              </div>

              <div className="settings-version-footer" id="pf-bottom-version">
                Orbia v4.1.0 (Build 13)
              </div>
            </div>
          </section>
        </aside>

        {/* ── CONVERSATION VIEW (#conv) ── */}
        <section id="chat">
          <div id="chat-empty">
            <img className="mark" alt="Orbia" src="/logo.png" />
            <strong data-app="">Orbia</strong>
            <span>Select a conversation to start messaging.</span>
          </div>

          <div id="conv" hidden>
            <header className="bar chat-bar imsg-chat-header hover-glass-hdr">
              <button className="imsg-back-btn" id="c-back" type="button" aria-label="Back to Messages">
                <svg className="ic"><use href="#i-back"/></svg>
              </button>

              <div className="chat-center-stack hover-profile-pill" id="c-who" style={{ cursor: 'pointer' }}>
                <span id="c-av"></span>
                <div className="who">
                  <div id="c-name"></div>
                  <div id="c-status" hidden></div>
                </div>
              </div>

              <div className="chat-call-actions" id="c-call-actions">
                <button className="imsg-hdr-btn" id="c-call-video" type="button" title="FaceTime Video" aria-label="Video Call">
                  <svg className="ic"><use href="#i-video"/></svg>
                </button>
                <button className="imsg-hdr-btn" id="c-call-audio" type="button" title="Audio Call" aria-label="Audio Call">
                  <svg className="ic"><use href="#i-phone"/></svg>
                </button>
              </div>
            </header>

            <div id="inchat-search-bar" className="inchat-search-bar" hidden>
              <svg className="ic" style={{ width: '16px', height: '16px', color: 'var(--muted)' }}><use href="#i-search"/></svg>
              <input id="inchat-q" type="search" placeholder="Search in conversation…" autoComplete="off" />
              <button type="button" className="link" id="inchat-q-close">Done</button>
            </div>

            <div id="pin-bar" hidden>
              <div className="pin-bar-line"></div>
              <div className="pin-bar-body">
                <div className="pin-bar-lbl"><svg className="ic" style={{ width: '12px', height: '12px' }}><use href="#i-pin"/></svg> Pinned message</div>
                <div className="pin-bar-txt" id="pin-bar-txt"></div>
              </div>
              <button className="icon" id="pin-bar-x" type="button" aria-label="Unpin"><svg className="ic" style={{ width: '16px', height: '16px' }}><use href="#i-x"/></svg></button>
            </div>

            <div id="msgs" className="scroll" data-chat-bg="aurora-dark" role="log" aria-live="polite"></div>

            <div id="notice" hidden>
              <span id="notice-t"></span>
              <button className="pbtn" id="notice-b" type="button"></button>
            </div>

            <div id="ctx-bar" hidden>
              <div className="ctx-accent"></div>
              <div className="ctx-body">
                <div id="ctx-title"></div>
                <div id="ctx-text"></div>
              </div>
              <button className="icon" id="ctx-x" type="button" aria-label="Cancel"><svg className="ic"><use href="#i-x"/></svg></button>
            </div>

            <div id="emoji-popover" className="imsg-emoji-popover" hidden></div>

            <footer className="composer imsg-composer hover-transparent-composer" id="composer" hidden>
              <button className="imsg-plus-btn" id="attach" type="button" aria-label="Add photo">
                <svg className="ic"><use href="#i-plus"/></svg>
              </button>
              <input type="file" id="img-file" accept="image/*" hidden />

              <div className="imsg-input-pill">
                <div className="imsg-att-card" id="imsg-att-card" hidden>
                  <div className="imsg-att-thumb-wrap">
                    <img id="imsg-att-img" alt="Attachment preview" />
                    <button type="button" className="imsg-att-remove" id="imsg-att-clear" aria-label="Remove photo">✕</button>
                  </div>
                </div>
                <div className="imsg-input-row">
                  <textarea id="in" rows="1" placeholder="iMessage" maxLength="4000" aria-label="Message" enterKeyHint="send"></textarea>
                  <button type="button" className="imsg-emoji-btn" id="emoji-btn" title="Emojis" aria-label="Emojis">
                    <svg className="ic"><use href="#i-smile"/></svg>
                  </button>
                </div>
              </div>

              <button className="send imsg-send-btn" id="send" type="button" aria-label="Send" disabled>
                <svg className="ic"><use href="#i-up"/></svg>
              </button>
            </footer>
          </div>
        </section>

        {/* ── ENHANCED CHAT SETTINGS / CONTACT INFO PAGE (#v-user-profile — Large 128px Photo & Studio Wallpaper Picker!) ── */}
        <section id="v-user-profile" hidden aria-label="Chat Settings">
          <div className="up-shell">
            <header className="up-topbar">
              <button type="button" className="imsg-back-btn" id="up-back"><svg className="ic"><use href="#i-back"/></svg></button>
              <span className="up-topbar-title">Chat Settings</span>
              <button type="button" className="up-done-pill" id="up-done-btn">Done</button>
            </header>

            <div className="up-hero hover-hero-card">
              <div className="up-av-wrap" id="up-av-wrap"></div>
              <div className="up-name" id="up-name"></div>
              <div className="up-un" id="up-un"></div>

              <div className="ios-contact-tiles">
                <button type="button" className="ios-contact-tile" id="up-call-audio">
                  <span className="tile-ic-circle"><svg className="ic"><use href="#i-phone"/></svg></span>
                  <span>Audio</span>
                </button>
                <button type="button" className="ios-contact-tile" id="up-call-video">
                  <span className="tile-ic-circle"><svg className="ic"><use href="#i-video"/></svg></span>
                  <span>Video</span>
                </button>
                <button type="button" className="ios-contact-tile" id="up-tile-search">
                  <span className="tile-ic-circle"><svg className="ic"><use href="#i-search"/></svg></span>
                  <span>Search</span>
                </button>
              </div>
            </div>

            <div id="up-group-admin-sec" hidden>
              <div className="up-sec-hdr">GROUP ADMIN &amp; ADD MEMBERS</div>
              <div className="up-card cognito-cs-card">
                <div id="up-grp-edit-box" style={{ padding: '12px 14px', borderBottom: '0.5px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <input id="up-grp-name-inp" maxLength="50" placeholder="Group Name" style={{ height: '38px', padding: '0 12px', borderRadius: '10px', background: 'var(--surface2)', border: '0.5px solid var(--border)', color: 'var(--text)' }} />
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input id="up-grp-bio-inp" maxLength="160" placeholder="Group description / topic" style={{ flex: 1, height: '38px', padding: '0 12px', borderRadius: '10px', background: 'var(--surface2)', border: '0.5px solid var(--border)', color: 'var(--text)' }} />
                    <button type="button" className="pbtn" id="up-grp-save-btn" style={{ height: '38px' }}>Save</button>
                  </div>
                </div>
                <div className="up-grp-add-bar">
                  <input id="up-grp-add-inp" placeholder="Add member by @username or name…" autoComplete="off" />
                  <button type="button" className="pbtn" id="up-grp-add-btn">+ Add</button>
                </div>
                <div id="up-grp-quick-add"></div>
                <div className="up-sec-hdr" id="up-grp-count-lbl" style={{ padding: '10px 14px 4px', margin: 0 }}>GROUP MEMBERS</div>
                <div id="up-grp-members-list"></div>
                <button type="button" className="up-opt-row" id="up-opt-leave-grp-row">
                  <span className="up-opt-title" style={{ color: 'var(--warn)', fontWeight: '600' }}>Leave Group</span>
                </button>
                <button type="button" className="up-opt-row" id="up-opt-delete-grp-row">
                  <span className="up-opt-title" style={{ color: 'var(--danger)', fontWeight: '700' }}>Delete Group You Created</span>
                </button>
              </div>
            </div>

            <div className="up-sec-hdr">WALLPAPER &amp; MATCHED BUBBLE THEME</div>
            <div className="up-card cognito-cs-card up-wallpaper-studio">
              <div className="up-bg-grid" id="up-bg-grid">
                <button type="button" className="up-bg-swatch on" data-bg="aurora-auto">
                  <span className="sw-preview sw-aurora-auto"><i className="sw-bub-dot"></i></span>
                  <small>Aurora Auto</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="aurora-light">
                  <span className="sw-preview sw-aurora-light"><i className="sw-bub-dot"></i></span>
                  <small>Aurora Light</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="aurora-dark">
                  <span className="sw-preview sw-aurora-dark"><i className="sw-bub-dot"></i></span>
                  <small>Aurora Dark</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="halloween-dark">
                  <span className="sw-preview sw-hal-dark">🎃</span>
                  <small>Haunted Moon</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="halloween-light">
                  <span className="sw-preview sw-hal-light">🎃</span>
                  <small>Pumpkin Light</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="halloween-auto">
                  <span className="sw-preview sw-hal-auto">👻</span>
                  <small>Halloween Auto</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="cyberpunk">
                  <span className="sw-preview sw-cyberpunk"><i className="sw-bub-dot" style={{ background: '#f43f5e' }}></i></span>
                  <small>Cyberpunk</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="ocean">
                  <span className="sw-preview sw-ocean"><i className="sw-bub-dot" style={{ background: '#06b6d4' }}></i></span>
                  <small>Ocean Abyss</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="sunset">
                  <span className="sw-preview sw-sunset"><i className="sw-bub-dot" style={{ background: '#f97316' }}></i></span>
                  <small>Sunset Dunes</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="forest">
                  <span className="sw-preview sw-forest"><i className="sw-bub-dot" style={{ background: '#10b981' }}></i></span>
                  <small>Emerald Woods</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="default">
                  <span className="sw-preview sw-default"><i className="sw-bub-dot"></i></span>
                  <small>Minimal</small>
                </button>
                <button type="button" className="up-bg-swatch" data-bg="custom">
                  <span className="sw-preview sw-custom">+ Photo</span>
                  <small>Custom</small>
                </button>
              </div>
              <input type="file" id="up-bg-file" accept="image/*" hidden />
            </div>

            <div id="up-shared-media-sec" hidden>
              <div className="up-sec-hdr">SHARED PHOTOS</div>
              <div className="up-card cognito-cs-card" style={{ padding: '12px' }}>
                <div className="up-shared-media-grid" id="up-shared-media-grid"></div>
              </div>
            </div>

            <div className="up-sec-hdr">CONVERSATION PREFERENCES</div>
            <div className="up-card cognito-cs-card">
              <label className="toggle up-opt-row" id="up-opt-pin-row">
                <span className="up-opt-body">
                  <span className="up-opt-title">Pin Conversation</span>
                  <small>Keep this chat at the top of Messages</small>
                </span>
                <input type="checkbox" id="up-opt-pin-cb" /><i></i>
              </label>
              <label className="toggle up-opt-row" id="up-opt-mute-row">
                <span className="up-opt-body">
                  <span className="up-opt-title">Hide Alerts</span>
                  <small>Silence incoming message rings for this chat</small>
                </span>
                <input type="checkbox" id="up-opt-mute-cb" /><i></i>
              </label>
              <button type="button" className="up-opt-row" id="up-opt-clear-row">
                <span className="up-opt-title" style={{ color: '#0A84FF', fontWeight: '600' }}>Clear Chat History</span>
                <small style={{ color: 'var(--muted)' }}>Clear all ›</small>
              </button>
            </div>

            <div className="up-sec-hdr">PRIVACY &amp; ACTIONS</div>
            <div className="up-card cognito-cs-card">
              <button type="button" className="up-opt-row" id="up-opt-rm-friend-row">
                <span className="up-opt-title" style={{ color: 'var(--danger)', fontWeight: '600' }}>Remove from People</span>
              </button>
              <button type="button" className="up-opt-row" id="up-opt-block-row">
                <span className="up-opt-title" id="up-opt-block-lbl" style={{ color: 'var(--danger)', fontWeight: '600' }}>Block Contact</span>
              </button>
              <button type="button" className="up-opt-row" id="up-opt-del-row">
                <span className="up-opt-title" style={{ color: 'var(--danger)', fontWeight: '600' }}>Delete Conversation</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* ── FLOATING EMOJI REACTION & EDIT/REPLY/COPY/PIN/UNSEND PICKER (#picker) ── */}
      <div id="picker-backdrop" hidden></div>
      <div id="picker" role="menu" hidden></div>

      {/* ── ANIMATED NFC / AIRDROP RADAR CONNECT MODAL (#dlg-namedrop) ── */}
      <dialog id="dlg-namedrop" aria-label="Nearby NFC Connect">
        <div className="namedrop-box" id="namedrop-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', zIndex: 6 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span className="nfc-live-badge"><svg className="ic" style={{ width: '16px', height: '16px' }}><use href="#i-nfc"/></svg></span>
              <strong style={{ fontSize: '18px', fontWeight: '800', color: '#fff' }}>Nearby NFC Radar</strong>
            </div>
            <button className="icon" id="nd-close" type="button" aria-label="Close" style={{ color: '#fff' }}><svg className="ic"><use href="#i-x"/></svg></button>
          </div>
          <div className="connect-orbit-stage" id="connect-orbit-stage">
            <div className="nfc-radar-sweep"></div>
            <div className="airdrop-rings-wrap">
              <div className="ring"></div>
              <div className="ring"></div>
              <div className="ring"></div>
              <div className="ring"></div>
            </div>
            <div id="connect-orbit-nodes"></div>
            <div className="connect-center-me" id="connect-center-me" title="Tap to scan nearby">
              <div className="connect-center-ring" id="nd-av"></div>
              <div id="nd-un" style={{ fontSize: '12.5px', fontWeight: '800', color: '#fff' }}></div>
            </div>
          </div>
          <p id="nd-status" style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.84)', fontWeight: '600', textAlign: 'center', zIndex: 6, margin: '0' }}>
            Scanning for nearby users with NFC open…
          </p>
          <button type="button" className="btn primary" id="nd-pair-btn" style={{ width: '100%', height: '44px', fontSize: '14px', zIndex: 6, background: 'linear-gradient(135deg, #8B5CF6, #0A84FF)', border: 0 }}>
            Scan Nearby (NFC + Radar)
          </button>
        </div>
      </dialog>

      {/* ── NFC / USER PROFILE PREVIEW CARD MODAL (#dlg-card — 128px Photo & No "Orbia Member") ── */}
      <dialog id="dlg-card" aria-label="User Profile">
        <div className="dlg-h">
          <h2>Profile</h2>
          <button className="icon" id="card-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
        </div>
        <div id="pcard" className="dlg-b" style={{ alignItems: 'center', textAlign: 'center', paddingTop: '22px', paddingBottom: '22px' }}></div>
      </dialog>

      {/* ── AUTHENTIC APPLE iOS 26 NEW GROUP SHEET WITH "To:" RECIPIENT BAR (#dlg-grp-create) ── */}
      <dialog id="dlg-grp-create" aria-label="New Group Message">
        <div className="ios-sheet-hdr">
          <button className="link" id="gc-no" type="button">Cancel</button>
          <h2>New Group</h2>
          <button className="link" id="gc-go" type="button" style={{ fontWeight: '700' }}>Create</button>
        </div>

        <div className="ios-to-bar">
          <span className="ios-to-lbl">To:</span>
          <div className="ios-to-chips" id="gc-to-chips"></div>
          <input id="gc-search" type="search" placeholder="Search contacts…" autoComplete="off" />
        </div>

        <div className="dlg-b" style={{ paddingTop: '12px' }}>
          <div className="ios-grp-identity-card">
            <button type="button" className="avbtn" id="gc-av-btn" aria-label="Group photo">
              <span className="avw grey-letter-av" style={{ '--s': '58px' }}>
                <span className="av" id="gc-av-prev">G</span>
              </span>
              <span className="cam"><svg className="ic"><use href="#i-cam"/></svg></span>
            </button>
            <input type="file" id="gc-file" accept="image/*" hidden />
            <div className="ios-grp-id-inputs">
              <input id="gc-name" maxLength="50" placeholder="Group Name (Required)" autoComplete="off" />
              <input id="gc-bio" maxLength="160" placeholder="Group topic or description (Optional)" autoComplete="off" />
            </div>
          </div>

          <div className="sec" style={{ margin: '2px 0 0' }}>SUGGESTED CONTACTS</div>
          <div id="gc-members" className="gc-members-box scroll"></div>
          <p className="status bad" id="gc-err" role="alert"></p>
        </div>
      </dialog>

      {/* ── FULL-PAGE APPLE iOS 26 CALL & FACETIME VIDEO CALL SCREEN (#dlg-call) ── */}
      <dialog id="dlg-call" aria-label="Call">
        <div className="call-stage">
          <div className="call-ambient-bg" id="call-ambient-bg"></div>
          <video id="call-remote-video" autoPlay playsInline hidden></video>
          <audio id="call-remote-audio" autoPlay playsInline hidden></audio>
          <div className="call-local-pip" id="call-local-pip" hidden>
            <video id="call-local-video" autoPlay playsInline muted></video>
          </div>
          <div className="call-top-info">
            <div className="call-e2e-pill" id="call-e2e-pill">📞 Orbia Audio · End-to-End Encrypted</div>
            <div className="call-peer-name" id="call-peer-name">Member</div>
            <div className="call-state-txt" id="call-state-txt">Calling…</div>
          </div>
          <div className="call-center-avatar" id="call-center-av-wrap">
            <div className="call-pulse-ring"></div>
            <div className="call-pulse-ring delay"></div>
            <div id="call-center-av"></div>
          </div>
          <div className="call-bottom-bar">
            <div className="call-incoming-row" id="call-incoming-bar" hidden>
              <div className="call-inc-action">
                <button type="button" className="call-big-circle decline" id="call-decline-btn" aria-label="Decline">
                  <svg className="ic" style={{ transform: 'rotate(135deg)', width: '28px', height: '28px' }}><use href="#i-phone"/></svg>
                </button>
                <span>Decline</span>
              </div>
              <div className="call-inc-action">
                <button type="button" className="call-big-circle accept" id="call-accept-btn" aria-label="Accept">
                  <svg className="ic" style={{ width: '28px', height: '28px' }}><use href="#i-phone"/></svg>
                </button>
                <span>Accept</span>
              </div>
            </div>
            <div className="call-controls-pill" id="call-active-bar" hidden>
              <button type="button" className="call-ctrl-btn on" id="call-spk-btn">
                <span className="call-ctrl-circle"><svg className="ic"><use href="#i-speaker"/></svg></span>
                <span>Speaker</span>
              </button>
              <button type="button" className="call-ctrl-btn" id="call-cam-btn" hidden>
                <span className="call-ctrl-circle"><svg className="ic"><use href="#i-video"/></svg></span>
                <span>FaceTime</span>
              </button>
              <button type="button" className="call-ctrl-btn" id="call-mic-btn">
                <span className="call-ctrl-circle"><svg className="ic"><use href="#i-mic"/></svg></span>
                <span id="call-mic-lbl">Mute</span>
              </button>
              <button type="button" className="call-ctrl-btn" id="call-flip-btn" hidden>
                <span className="call-ctrl-circle"><svg className="ic"><use href="#i-flip"/></svg></span>
                <span>Flip</span>
              </button>
              <button type="button" className="call-ctrl-btn end" id="call-end-btn">
                <span className="call-ctrl-circle end-red">
                  <svg className="ic" style={{ transform: 'rotate(135deg)' }}><use href="#i-phone"/></svg>
                </span>
                <span>End</span>
              </button>
            </div>
          </div>
        </div>
      </dialog>

      {/* ── ADMIN CONTROL PAGE MODALS (#dlg-bg Manage Users & Badges + #dlg-admin-update Push APK) ── */}
      <dialog id="dlg-bg" aria-label="Manage users">
        <div className="dlg-h">
          <button className="icon" id="bg-back" type="button" aria-label="Back" hidden><svg className="ic"><use href="#i-back"/></svg></button>
          <h2 id="bg-title">Manage Users &amp; Badges</h2>
          <button className="icon" id="bg-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
        </div>
        <div className="dlg-b">
          <div id="bg-wrap">
            <input id="bg-q" type="search" placeholder="Search users by name or @username…" autoComplete="off" />
          </div>
          <div id="bg-list" className="scroll" style={{ maxHeight: '320px' }}></div>
          <div id="bg-card" hidden></div>
        </div>
      </dialog>

      <dialog id="dlg-admin-update" aria-label="Push App Update">
        <div className="dlg-h">
          <h2>Push App Update (APK)</h2>
          <button className="icon" id="adu-x" type="button" aria-label="Close"><svg className="ic"><use href="#i-x"/></svg></button>
        </div>
        <div className="dlg-b">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <input id="adu-code" type="number" min="1" placeholder="Build # (e.g. 14)" />
            <input id="adu-name" placeholder="Version (e.g. 4.2.0)" />
          </div>
          <input id="adu-url" type="url" placeholder="Direct HTTPS APK URL" />
          <input id="adu-notes" maxLength="500" placeholder="Release notes (What’s new?)" />
          <label className="toggle" style={{ padding: '4px 0' }}>
            <span>Force mandatory update<small>Require users to update</small></span>
            <input type="checkbox" id="adu-force" /><i></i>
          </label>
          <p className="status bad" id="adu-err"></p>
          <div className="dlg-act" style={{ justifyContent: 'space-between' }}>
            <button className="btn warn" id="adu-clear" type="button">Clear Active</button>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn" id="adu-no" type="button">Cancel</button>
              <button className="btn primary" id="adu-go" type="button">Publish</button>
            </div>
          </div>
        </div>
      </dialog>

      {/* ── USERNAME, BLOCKED USERS, CHAT OPTIONS, PHOTO VIEW & CONFIRM MODALS ── */}
      <dialog id="dlg-un" aria-label="Change username">
        <div className="dlg-h"><h2>Change Username</h2></div>
        <div className="dlg-b">
          <input id="un-in" maxLength="20" placeholder="username" autoComplete="off" />
          <p className="status" id="un-msg"></p>
          <div className="dlg-act">
            <button className="btn" id="un-no" type="button">Cancel</button>
            <button className="btn primary" id="un-ok" type="button">Save</button>
          </div>
        </div>
      </dialog>

      <dialog id="dlg-blocked" aria-label="Blocked users">
        <div className="dlg-h"><h2>Blocked Contacts</h2><button className="icon" id="bl-x" type="button"><svg className="ic"><use href="#i-x"/></svg></button></div>
        <div id="bl-list" className="dlg-b scroll" style={{ maxHeight: '300px' }}></div>
      </dialog>

      <dialog id="dlg-row-chat" aria-label="Chat options">
        <div className="dlg-h"><h2 id="rc-title">Chat</h2><button className="icon" id="rc-x" type="button"><svg className="ic"><use href="#i-x"/></svg></button></div>
        <div className="dlg-b">
          <button className="btn primary" id="rc-pin" type="button">Pin to Top 📌</button>
          <button className="btn" id="rc-profile" type="button">Chat Settings &amp; Wallpaper</button>
          <button className="btn warn" id="rc-del" type="button">Delete Conversation</button>
          <button className="btn" id="rc-no" type="button">Cancel</button>
        </div>
      </dialog>

      <dialog id="dlg-msg" aria-label="Unsend message">
        <div className="dlg-h"><h2>Unsend message?</h2></div>
        <div className="dlg-b">
          <button className="btn warn" id="dm-all" type="button">Unsend for Everyone</button>
          <button className="btn" id="dm-no" type="button">Cancel</button>
        </div>
      </dialog>

      <dialog id="dlg-img" aria-label="Photo">
        <div className="dlg-h"><h2>Photo</h2><button className="icon" id="iv-x" type="button"><svg className="ic"><use href="#i-x"/></svg></button></div>
        <div className="dlg-b"><img id="iv-img" alt="Full" style={{ width: '100%', borderRadius: '14px' }} /></div>
      </dialog>

      <dialog id="dlg-confirm" aria-label="Confirm">
        <div className="dlg-h"><h2 id="cf-t">Confirm</h2></div>
        <div className="dlg-b">
          <p id="cf-p"></p>
          <div className="dlg-act">
            <button className="btn" id="cf-no" type="button">Cancel</button>
            <button className="btn warn" id="cf-ok" type="button">OK</button>
          </div>
        </div>
      </dialog>

      <div id="toast" role="status" aria-live="polite"></div>
    </div>
  );
}
