import React from 'react';

/* ═══════════════════════════════════════════════════════════════════════════
   1. ORBIA ICONS (Exact 1:1 port of OrbiaIcons.kt, ActionMenuIcons, CallLineIcons)
   ═══════════════════════════════════════════════════════════════════════════ */

export function OrbiaIcon({ name, size = 20, color = 'currentColor', style = {}, className = '' }) {
  const s = typeof size === 'number' ? `${size}px` : size;
  const svgProps = {
    width: s,
    height: s,
    viewBox: '0 0 24 24',
    fill: 'none',
    style: { flexShrink: 0, display: 'inline-block', verticalAlign: 'middle', ...style },
    className
  };

  switch (name) {
    case 'Compose':
      return (
        <svg {...svgProps}>
          <path
            d="M11 4H6.5C4.8 4 4 4.8 4 6.5V17.5C4 19.2 4.8 20 6.5 20H17.5C19.2 20 20 19.2 20 17.5V13M17.8 3.6C18.5 2.9 19.6 2.9 20.3 3.6C21 4.3 21 5.4 20.3 6.1L12.2 14.2L9.2 14.8L9.8 11.8Z"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'Plus':
      return (
        <svg {...svgProps}>
          <path d="M12 5V19M5 12H19" stroke={color} strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'Camera':
      return (
        <svg {...svgProps}>
          <path
            d="M3.5 8.5C3.5 7.4 4.4 6.5 5.5 6.5H7.3L8.8 4.5H15.2L16.7 6.5H18.5C19.6 6.5 20.5 7.4 20.5 8.5V17.5C20.5 18.6 19.6 19.5 18.5 19.5H5.5C4.4 19.5 3.5 18.6 3.5 17.5ZM15.2 13C15.2 14.77 13.77 16.2 12 16.2C10.23 16.2 8.8 14.77 8.8 13C8.8 11.23 10.23 9.8 12 9.8C13.77 9.8 15.2 11.23 15.2 13Z"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'Photo':
      return (
        <svg {...svgProps}>
          <path
            d="M4 6.5C4 5.1 5.1 4 6.5 4H17.5C18.9 4 20 5.1 20 6.5V17.5C20 18.9 18.9 20 17.5 20H6.5C5.1 20 4 18.9 4 17.5ZM4.5 16.5L9.2 12.2L13 15.6L15.8 13L19.5 16.8M9.5 8.5C9.5 9.33 8.83 10 8 10C7.17 10 6.5 9.33 6.5 8.5C6.5 7.67 7.17 7 8 7C8.83 7 9.5 7.67 9.5 8.5Z"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'Mic':
      return (
        <svg {...svgProps}>
          <path
            d="M12 3.5C10.3 3.5 9 4.8 9 6.5V11.5C9 13.2 10.3 14.5 12 14.5C13.7 14.5 15 13.2 15 11.5V6.5C15 4.8 13.7 3.5 12 3.5ZM6 11.2C6 14.6 8.7 17.3 12 17.3C15.3 17.3 18 14.6 18 11.2M12 17.3V20.5M9 20.5H15"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'MicSlash':
      return (
        <svg {...svgProps}>
          <path
            d="M9 6.5C9 4.8 10.3 3.5 12 3.5C13.7 3.5 15 4.8 15 6.5V11.5M6.5 11C6.5 14 9 16.5 12 16.5C13.5 16.5 14.8 15.9 15.8 14.9M12 16.5V20.5M8.5 20.5H15.5M4 4L20 20"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'ArrowUpSend':
      return (
        <svg {...svgProps}>
          <path
            d="M12 19V5M6.5 10.5L12 5L17.5 10.5"
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'ChevronLeft':
      return (
        <svg {...svgProps}>
          <path
            d="M15 4.5L7.5 12L15 19.5"
            stroke={color}
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'ChevronRight':
      return (
        <svg {...svgProps}>
          <path
            d="M9 5.5L15.5 12L9 18.5"
            stroke={color}
            strokeWidth="2.0"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'ChevronDown':
      return (
        <svg {...svgProps}>
          <path
            d="M6 9.5L12 15.5L18 9.5"
            stroke={color}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'Info':
      return (
        <svg {...svgProps}>
          <path
            d="M21 12C21 16.97 16.97 21 12 21C7.03 21 3 16.97 3 12C3 7.03 7.03 3 12 3C16.97 3 21 7.03 21 12ZM12 11.2V16.5M12 7.8H12.02"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'Phone':
      return (
        <svg {...svgProps}>
          <path
            d="M6.6 4.2H9.4L10.8 8.2L8.7 9.8C9.8 12.1 11.9 14.2 14.2 15.3L15.8 13.2L19.8 14.6V17.4C19.8 18.8 18.6 20 17.1 20C9.8 19.5 4.5 14.2 4 6.9C4 5.4 5.2 4.2 6.6 4.2Z"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'PhoneHangup':
      return (
        <svg {...svgProps}>
          <path
            d="M3.5 14.5C7.5 10.5 16.5 10.5 20.5 14.5L19 17.2C18.5 18 17.4 18.2 16.5 17.6L14.8 16.2C13.2 15.5 10.8 15.5 9.2 16.2L7.5 17.6C6.6 18.2 5.5 18 5 17.2Z"
            stroke={color}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'Video':
      return (
        <svg {...svgProps}>
          <path
            d="M3.5 8C3.5 6.6 4.6 5.5 6 5.5H13.5C14.9 5.5 16 6.6 16 8V16C16 17.4 14.9 18.5 13.5 18.5H6C4.6 18.5 3.5 17.4 3.5 16ZM16 10.2L20.5 7.4V16.6L16 13.8Z"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'VideoSlash':
      return (
        <svg {...svgProps}>
          <path
            d="M3.5 7.5C3.5 6.4 4.4 5.5 5.5 5.5H13.5C14.6 5.5 15.5 6.4 15.5 7.5V16.5C15.5 17.6 14.6 18.5 13.5 18.5H5.5C4.4 18.5 3.5 17.6 3.5 16.5ZM15.5 10L20.5 7.2V16.8L15.5 14M4 4L20 20"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'ShareLocationPin':
      return (
        <svg {...svgProps}>
          <path
            d="M12 21C12 21 18.5 15.2 18.5 10C18.5 6.4 15.6 3.5 12 3.5C8.4 3.5 5.5 6.4 5.5 10C5.5 15.2 12 21 12 21ZM14.3 10C14.3 11.27 13.27 12.3 12 12.3C10.73 12.3 9.7 11.27 9.7 10C9.7 8.73 10.73 7.7 12 7.7C13.27 7.7 14.3 8.73 14.3 10Z"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'BellSlash':
      return (
        <svg {...svgProps}>
          <path
            d="M18 15V10C18 6.7 15.5 4 12 4C10.6 4 9.3 4.5 8.3 5.3M6 8.8V14L4.2 16.5H16.5M10 19.2C10.5 20.1 11.2 20.5 12 20.5C12.8 20.5 13.5 20.1 14 19.2M3.5 3.5L20.5 20.5"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'Pin':
      return (
        <svg {...svgProps}>
          <path
            d="M14.5 4L20 9.5L18 11.5L14.8 10.6L11.2 14.2L12.2 17.5L10.5 19.2L4.8 13.5L6.5 11.8L9.8 12.8L13.4 9.2L12.5 6ZM4 20L7.6 16.4"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'Trash':
      return (
        <svg {...svgProps}>
          <path
            d="M4.5 6.5H19.5M9.5 6.5V4.8C9.5 4.1 10.1 3.5 10.8 3.5H13.2C13.9 3.5 14.5 4.1 14.5 4.8V6.5M6.5 6.5L7.3 18.8C7.4 19.8 8.2 20.5 9.2 20.5H14.8C15.8 20.5 16.6 19.8 16.7 18.8L17.5 6.5M10.2 10.5V16.5M13.8 10.5V16.5"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'Flag':
      return (
        <svg {...svgProps}>
          <path
            d="M5.5 20.5V4.5M5.5 4.5C8.5 3.2 11.5 5.8 14.5 4.5C16.5 3.7 18.2 4.2 19 4.8V13.8C18.2 13.2 16.5 12.7 14.5 13.5C11.5 14.8 8.5 12.2 5.5 13.5"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'CheckmarkSeal':
      return (
        <svg {...svgProps}>
          <path
            d="M12 2L14.8 4.1L18.3 3.8L19.5 7.1L22 9.5L20.8 12.8L22 16.1L19.1 18.2L17.9 21.4L14.4 21L12 23L9.6 21L6.1 21.4L4.9 18.2L2 16.1L3.2 12.8L2 9.5L4.5 7.1L5.7 3.8L9.2 4.1Z"
            fill="#0A84FF"
          />
          <path
            d="M8.2 12.4L10.8 15L16 9.6"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'Search':
      return (
        <svg {...svgProps}>
          <path
            d="M17 10.8C17 14.22 14.22 17 10.8 17C7.38 17 4.6 14.22 4.6 10.8C4.6 7.38 7.38 4.6 10.8 4.6C14.22 4.6 17 7.38 17 10.8ZM15.4 15.4L20 20"
            stroke={color}
            strokeWidth="2.0"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'Xmark':
      return (
        <svg {...svgProps}>
          <path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" stroke={color} strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'Ellipsis':
      return (
        <svg {...svgProps}>
          <path d="M6 12H6.1M12 12H12.1M18 12H18.1" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'Link':
      return (
        <svg {...svgProps}>
          <path
            d="M10 13.5C11.5 15 14 15 15.5 13.5L18.5 10.5C20 9 20 6.5 18.5 5C17 3.5 14.5 3.5 13 5L11.5 6.5M14 10.5C12.5 9 10 9 8.5 10.5L5.5 13.5C4 15 4 17.5 5.5 19C7 20.5 9.5 20.5 11 19L12.5 17.5"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'Doc':
      return (
        <svg {...svgProps}>
          <path
            d="M6 3.5H14L18.5 8V19C18.5 19.8 17.8 20.5 17 20.5H6C5.2 20.5 4.5 19.8 4.5 19V5C4.5 4.2 5.2 3.5 6 3.5ZM13.5 3.5V8.5H18.5M8 13H15M8 16.5H13"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'NfcWaves':
      return (
        <svg {...svgProps}>
          <path
            d="M5.5 15.5C7.5 13.5 7.5 10.5 5.5 8.5M9.2 17.8C12.5 14.5 12.5 9.5 9.2 6.2M13 20C17.5 15.5 17.5 8.5 13 4M16.8 21.8C22.2 16.4 22.2 7.6 16.8 2.2"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'PollBars':
      return (
        <svg {...svgProps}>
          <path
            d="M6.5 19V12M12 19V5M17.5 19V9"
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'ReplyArrow':
      return (
        <svg {...svgProps}>
          <path
            d="M9 14L4 9L9 4M4 9H14.5C17.8 9 20 11.2 20 14.5V19"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'ForwardArrow':
      return (
        <svg {...svgProps}>
          <path
            d="M15 14L20 9L15 4M20 9H9.5C6.2 9 4 11.2 4 14.5V19"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'CopyDoc':
      return (
        <svg {...svgProps}>
          <path
            d="M9 9H18C19.1 9 20 9.9 20 11V19C20 20.1 19.1 21 18 21H9C7.9 21 7 20.1 7 19V11C7 9.9 7.9 9 9 9ZM5 15H4.5C3.7 15 3 14.3 3 13.5V5.5C3 4.7 3.7 4 4.5 4H13.5C14.3 4 15 4.7 15 5.5V6"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'UndoSendCurvedArrow':
      return (
        <svg {...svgProps}>
          <path
            d="M9 8L5 12L9 16M5 12H14C17.3 12 19.5 14.2 19.5 17C19.5 18.5 18.8 19.8 17.5 20.5"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'SpeakerWave':
      return (
        <svg {...svgProps}>
          <path
            d="M4 9.5H7.5L12 5.5V18.5L7.5 14.5H4ZM15.5 9C17 10.5 17 13.5 15.5 15M18.2 6.5C21 9.5 21 14.5 18.2 17.5"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'CameraFlipArrows':
      return (
        <svg {...svgProps}>
          <path
            d="M4.5 11C5.2 6.8 8.6 4 12.8 4C15.8 4 18.2 5.5 19.5 8M19.5 4.5V8.2H15.8M19.5 13C18.8 17.2 15.4 20 11.2 20C8.2 20 5.8 18.5 4.5 16M4.5 19.5V15.8H8.2"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'KeypadDots':
      return (
        <svg {...svgProps}>
          <path
            d="M7 6H7.1M12 6H12.1M17 6H17.1M7 11H7.1M12 11H12.1M17 11H17.1M7 16H7.1M12 16H12.1M17 16H17.1M12 20.5H12.1"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'PersonAdd':
      return (
        <svg {...svgProps}>
          <path
            d="M13.5 8C13.5 9.9 11.9 11.5 10 11.5C8.1 11.5 6.5 9.9 6.5 8C6.5 6.1 8.1 4.5 10 4.5C11.9 4.5 13.5 6.1 13.5 8ZM4 19.5C4 16.2 6.7 14 10 14C13.3 14 16 16.2 16 19.5M19 8V14M16 11H22"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'MessageBubble':
      return (
        <svg {...svgProps}>
          <path
            d="M4 12C4 7.6 7.6 4.5 12 4.5C16.4 4.5 20 7.6 20 12C20 16.4 16.4 19.5 12 19.5C10.4 19.5 8.9 19.1 7.6 18.3L4.2 19.5L5.2 16.2C4.4 15 4 13.5 4 12Z"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'RemindAlarm':
      return (
        <svg {...svgProps}>
          <path
            d="M19.5 13C19.5 17.1 16.1 20.5 12 20.5C7.9 20.5 4.5 17.1 4.5 13C4.5 8.9 7.9 5.5 12 5.5C16.1 5.5 19.5 8.9 19.5 13ZM12 9V13L14.8 14.8M4 6L7 3.5M20 6L17 3.5"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'ShareUpArrow':
      return (
        <svg {...svgProps}>
          <path
            d="M12 15V4M8 8L12 4L16 8M5 13V18.5C5 19.6 5.9 20.5 7 20.5H17C18.1 20.5 19 19.6 19 18.5V13"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'DownloadArrow':
      return (
        <svg {...svgProps}>
          <path
            d="M12 4V15M8 11L12 15L16 11M5 18.5H19"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'FilterLines':
      return (
        <svg {...svgProps}>
          <path
            d="M4 7H20M7 12H17M10 17H14"
            stroke={color}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'Checkmark':
      return (
        <svg {...svgProps}>
          <path
            d="M5 12.5L10 17.5L19.5 6.5"
            stroke={color}
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'DownloadTray':
      return (
        <svg {...svgProps}>
          <path
            d="M12 4.5V14.5M8.5 11.2L12 14.8L15.5 11.2M5.5 14V16.8C5.5 18.2 6.6 19.2 8 19.2H16C17.4 19.2 18.5 18.2 18.5 16.8V14"
            stroke={color}
            strokeWidth="2.0"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'AudioWaveform':
      return (
        <svg {...svgProps}>
          <path
            d="M5 10.8V13.2M8.5 7.8V16.2M12 4.8V19.2M15.5 7.8V16.2M19 10.8V13.2"
            stroke={color}
            strokeWidth="2.15"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    default:
      return null;
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. ORBIA HAPTICS & SYNTHESIZED PCM SOUNDS (OrbiaSoundAndHaptics.kt)
   ═══════════════════════════════════════════════════════════════════════════ */

let sharedAudioCtx = null;
function getAudioContext() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function isVibrateEnabled() {
  try {
    return localStorage.getItem('orbia.vibrateEnabled') !== 'false';
  } catch {
    return true;
  }
}

function isSoundEnabled() {
  try {
    return localStorage.getItem('orbia.soundEnabled') !== 'false';
  } catch {
    return true;
  }
}

function vibrateRaw(pattern) {
  if (!isVibrateEnabled()) return;
  try {
    if (window.CognitoAndroid) {
      if (Array.isArray(pattern) && typeof window.CognitoAndroid.vibratePattern === 'function') {
        window.CognitoAndroid.vibratePattern(JSON.stringify(pattern));
        return;
      }
      if (typeof window.CognitoAndroid.vibrate === 'function') {
        window.CognitoAndroid.vibrate(Array.isArray(pattern) ? pattern[1] || 15 : pattern);
        return;
      }
    }
    if (navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  } catch {}
}

/**
 * One shared server clock. Every timestamp in the database is written with the server's clock, so expiry checks and
 * "5h ago" labels must use this instead of the device clock (a device with a wrong clock would see things expire
 * too early or too late). App.jsx keeps `offsetMs` up to date from `.info/serverTimeOffset`.
 */
export const OrbiaClock = {
  offsetMs: 0,
  setOffset(ms) {
    this.offsetMs = Number(ms) || 0;
  },
  now() {
    return Date.now() + this.offsetMs;
  }
};

export const OrbiaHaptics = {
  // Intentionally silent: a tick on every tap made page switching feel buzzy.
  lightTick() {},
  mediumPin() {
    vibrateRaw(18);
  },
  heavySlamThud() {
    vibrateRaw([0, 55, 30, 35]);
  },
  reactionSuccess() {
    vibrateRaw([0, 12, 35, 20]);
  },
  rigidLongPress() {
    vibrateRaw(24);
  },
  warningDestructive() {
    vibrateRaw([0, 30, 55, 45]);
  },
  risingNameDropWave() {
    vibrateRaw([0, 35, 45, 50, 45, 70, 40, 110]);
  }
};

let ringtoneTimer = null;

let _appleMsgAudio = null;
function playAppleMsgAudio() {
  try {
    if (!_appleMsgAudio && typeof Audio !== 'undefined') {
      _appleMsgAudio = new Audio('/sounds/msg_sent_apple.mp3');
      _appleMsgAudio.preload = 'auto';
    }
    if (_appleMsgAudio) {
      const clone = _appleMsgAudio.cloneNode(true);
      clone.volume = 0.85;
      clone.play().catch(() => {});
      return true;
    }
  } catch {}
  return false;
}

if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
  try {
    _appleMsgAudio = new Audio('/sounds/msg_sent_apple.mp3');
    _appleMsgAudio.preload = 'auto';
  } catch {}
}

export const OrbiaSounds = {
  preload() {
    if (!_appleMsgAudio && typeof Audio !== 'undefined') {
      try {
        _appleMsgAudio = new Audio('/sounds/msg_sent_apple.mp3');
        _appleMsgAudio.preload = 'auto';
      } catch {}
    }
  },

  /** 1. Sent Message Sound: plays Apple message sound with 0ms latency (with WebAudio fallback) */
  playSentSwoosh() {
    if (!isSoundEnabled()) return;
    if (playAppleMsgAudio()) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const sampleRate = ctx.sampleRate || 44100;
      const durationSec = 0.185;
      const numSamples = Math.floor(sampleRate * durationSec);
      const buffer = ctx.createBuffer(1, numSamples, sampleRate);
      const data = buffer.getChannelData(0);
      let phase = 0;
      let phase2 = 0;
      let noiseLP = 0;
      let noiseHP = 0;
      let prevNoise = 0;
      for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate;
        const progress = t / durationSec;
        const curve = progress * progress * (0.65 + 0.35 * progress);
        const freq = 380.0 + 1100.0 * curve;
        phase += (2.0 * Math.PI * freq) / sampleRate;
        phase2 += (2.0 * Math.PI * (freq * 1.5)) / sampleRate;
        const white = Math.random() * 2 - 1;
        noiseLP += 0.24 * (white - noiseLP);
        noiseHP = 0.88 * (noiseHP + noiseLP - prevNoise);
        prevNoise = noiseLP;
        const bellEnv = Math.sin(Math.PI * progress);
        const tonalEnv = bellEnv * Math.exp(-progress * 0.85);
        const airEnv = Math.sin(Math.PI * Math.min(1.0, progress * 1.25)) * (1.0 - 0.45 * progress);
        const tonal = (Math.sin(phase) * 0.40 + Math.sin(phase2) * 0.11) * tonalEnv;
        const airy = noiseHP * 0.16 * airEnv;
        data[i] = Math.max(-0.95, Math.min(0.95, tonal + airy));
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start();
    } catch {}
  },

  /** 2. Received Message Sound: plays the exact same Apple message sound */
  playReceivedChime() {
    if (!isSoundEnabled()) return;
    if (playAppleMsgAudio()) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const sampleRate = ctx.sampleRate || 44100;
      const numSamples = Math.floor(sampleRate * 0.55);
      const buffer = ctx.createBuffer(1, numSamples, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate;
        let v = 0.0;
        const env1 = Math.min(1.0, t / 0.008) * Math.exp(-t * 7.8);
        v += env1 * (0.50 * Math.sin(2.0 * Math.PI * 783.99 * t) + 0.22 * Math.sin(2.0 * Math.PI * 1567.98 * t));
        if (t >= 0.10) {
          const t2 = t - 0.10;
          const env2 = Math.min(1.0, t2 / 0.008) * Math.exp(-t2 * 6.0);
          v += env2 * (0.54 * Math.sin(2.0 * Math.PI * 1174.66 * t2) + 0.24 * Math.sin(2.0 * Math.PI * 1567.98 * t2));
        }
        data[i] = Math.max(-0.95, Math.min(0.95, v * 0.65));
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start();
    } catch {}
  },

  /** 3. Reaction Pop: 95ms quick harmonic pop (620Hz -> 980Hz) */
  playReactionPop() {
    if (!isSoundEnabled()) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const sampleRate = ctx.sampleRate || 44100;
      const durationSec = 0.095;
      const numSamples = Math.floor(sampleRate * durationSec);
      const buffer = ctx.createBuffer(1, numSamples, sampleRate);
      const data = buffer.getChannelData(0);
      let phase = 0;
      for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate;
        const progress = t / durationSec;
        const freq = 620.0 + 360.0 * progress;
        phase += (2.0 * Math.PI * freq) / sampleRate;
        const env = Math.min(1.0, progress * 8.0) * Math.exp(-progress * 4.2);
        data[i] = Math.sin(phase) * env * 0.48;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start();
    } catch {}
  },

  /** 4. Call Ringtone Loop: synthesized marimba-like triad pulse (C5, E5, G5, C6) */
  playSingleRingtoneChord() {
    if (!isSoundEnabled()) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const sampleRate = ctx.sampleRate || 44100;
      const chordDuration = 0.75;
      const numSamples = Math.floor(sampleRate * chordDuration);
      const buffer = ctx.createBuffer(1, numSamples, sampleRate);
      const data = buffer.getChannelData(0);
      const notes = [523.25, 659.25, 783.99, 1046.50];
      for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate;
        let v = 0.0;
        for (let idx = 0; idx < notes.length; idx++) {
          const onset = idx * 0.11;
          if (t >= onset) {
            const dt = t - onset;
            const env = Math.min(1.0, dt / 0.006) * Math.exp(-dt * 6.5);
            v += env * 0.32 * Math.sin(2.0 * Math.PI * notes[idx] * dt);
          }
        }
        data[i] = Math.max(-0.92, Math.min(0.92, v));
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start();
    } catch {}
  },

  startIncomingRingtone() {
    if (ringtoneTimer) return;
    this.playSingleRingtoneChord();
    ringtoneTimer = setInterval(() => {
      this.playSingleRingtoneChord();
    }, 1600);
  },

  stopIncomingRingtone() {
    if (ringtoneTimer) {
      clearInterval(ringtoneTimer);
      ringtoneTimer = null;
    }
  }
};

/* ═══════════════════════════════════════════════════════════════════════════
   3. ORBIA CHAT WALLPAPER (Exact 1:1 port of Wallpapers.kt)
   ═══════════════════════════════════════════════════════════════════════════ */

export function normalizeWallpaperId(raw) {
  const v = (raw || '').trim();
  if (v.startsWith('data:image/') || v.startsWith('https://')) return v;
  switch (v.toLowerCase()) {
    case 'none':
      return 'none';
    case 'colour':
    case 'color':
    case 'sunset':
    case 'halloween':
      return 'sunset';
    case 'sky':
    case 'twilight':
      return 'twilight';
    case 'water':
    case 'ocean':
      return 'ocean';
    case 'aurora':
    case '':
    case 'default':
      return 'aurora';
    case 'rose':
    case 'sakura':
      return 'rose';
    case 'midnight':
    case 'cosmos':
      return 'midnight';
    case 'emerald':
      return 'emerald';
    default:
      return 'aurora';
  }
}

export function OrbiaChatWallpaper({ wallpaperId = 'aurora', isDark = true }) {
  const id = normalizeWallpaperId(wallpaperId);

  if (id.startsWith('data:image/') || id.startsWith('https://')) {
    return (
      <img
        src={id}
        alt="Custom Chat Wallpaper"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          pointerEvents: 'none',
          zIndex: 0
        }}
      />
    );
  }

  const baseStyle = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: 0
  };

  if (id === 'none') {
    return (
      <div
        style={{
          ...baseStyle,
          background: isDark
            ? 'linear-gradient(180deg, #14243B 0%, #0E1A2B 50%, #09111D 100%)'
            : 'linear-gradient(180deg, #EEF3FA 0%, #F5F7FB 50%, #FFFFFF 100%)'
        }}
      />
    );
  }

  if (id === 'sunset') {
    return (
      <div
        style={{
          ...baseStyle,
          background: isDark
            ? 'radial-gradient(circle at 25% 35%, rgba(255,184,0,0.52), rgba(255,94,58,0.20) 50%, transparent 75%), radial-gradient(circle at 82% 28%, rgba(255,112,200,0.52), rgba(155,81,224,0.20) 50%, transparent 75%), linear-gradient(135deg, #3A1C3D 0%, #4A2521 50%, #28152B 100%)'
            : 'radial-gradient(circle at 25% 35%, rgba(255,184,0,0.48), rgba(255,94,58,0.20) 50%, transparent 75%), radial-gradient(circle at 82% 28%, rgba(255,112,200,0.48), rgba(155,81,224,0.20) 50%, transparent 75%), linear-gradient(135deg, #FFD86B 0%, #FFA85C 50%, #FF9AD5 100%)'
        }}
      />
    );
  }

  if (id === 'twilight') {
    return (
      <div
        style={{
          ...baseStyle,
          background:
            'radial-gradient(circle at 50% 24%, rgba(255,107,74,0.34), transparent 70%), linear-gradient(180deg, #1A1829 0%, #3E2735 28%, #476C8A 56%, #D68A59 80%, #E55812 100%)'
        }}
      />
    );
  }

  if (id === 'ocean') {
    return (
      <div
        style={{
          ...baseStyle,
          background: isDark
            ? 'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.16), transparent 55%), radial-gradient(circle at 70% 52%, rgba(255,255,255,0.14), transparent 55%), radial-gradient(circle at 28% 78%, rgba(255,255,255,0.14), transparent 55%), linear-gradient(180deg, #0E3A4F 0%, #1D627D 35%, #28809E 68%, #124259 100%)'
            : 'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.24), transparent 55%), radial-gradient(circle at 70% 52%, rgba(255,255,255,0.20), transparent 55%), linear-gradient(180deg, #5AB9D6 0%, #8CD3E8 38%, #B5E3F0 72%, #75B2CC 100%)'
        }}
      />
    );
  }

  if (id === 'rose') {
    return (
      <div
        style={{
          ...baseStyle,
          background:
            'radial-gradient(circle at 30% 45%, rgba(255,255,255,0.28), transparent 65%), linear-gradient(135deg, #E01CD4 0%, #FF3B9A 35%, #FF61D2 70%, #B5179E 100%)'
        }}
      />
    );
  }

  if (id === 'midnight') {
    return (
      <div
        style={{
          ...baseStyle,
          background:
            'radial-gradient(circle at 55% 62%, rgba(224,90,71,0.34), transparent 65%), linear-gradient(180deg, #090A12 0%, #1A101E 26%, #3B1A26 52%, #102542 78%, #6B8EAD 100%)'
        }}
      />
    );
  }

  if (id === 'emerald') {
    return (
      <div
        style={{
          ...baseStyle,
          background: isDark
            ? 'radial-gradient(circle at 25% 25%, rgba(16,185,129,0.22), rgba(6,182,212,0.10) 50%, transparent 70%), linear-gradient(180deg, #041C17 0%, #062922 38%, #0A362D 72%, #031411 100%)'
            : 'radial-gradient(circle at 25% 25%, rgba(16,185,129,0.20), rgba(6,182,212,0.08) 50%, transparent 70%), linear-gradient(180deg, #F2FBF7 0%, #E6F9F0 38%, #D9F5E8 72%, #ECFDF5 100%)'
        }}
      />
    );
  }

  return (
    <div
      style={{
        ...baseStyle,
        background:
          'radial-gradient(circle at 78% 28%, rgba(200,62,139,0.40), rgba(121,40,202,0.16) 50%, transparent 75%), radial-gradient(circle at 42% 76%, rgba(255,117,151,0.34), rgba(255,179,64,0.14) 50%, transparent 75%), radial-gradient(circle at 22% 20%, rgba(28,224,220,0.22), transparent 60%), linear-gradient(180deg, #0E0816 0%, #180E29 36%, #2B123A 72%, #12071C 100%)'
      }}
    />
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. CORE SHARED UI COMPONENTS (Exact 1:1 port of Components.kt & Models.kt)
   ═══════════════════════════════════════════════════════════════════════════ */

export const OrbiaConstants = {
  USERNAME_REGEX: /^[a-z0-9_.]{3,20}$/,
  CALL_PREFIX: '__COGNITO_CALL__:',
  LEGACY_CALL_PREFIX: '__ORBIA_CALL__|',
  AUDIO_MSG_PREFIX: '__ORBIA_AUDIO__|',
  POLL_MSG_PREFIX: '__ORBIA_POLL__|',
  EFFECT_TAG_PREFIX: '[effect:',
  CALL_RING_TIMEOUT_MS: 45000,
  PRESENCE_FRESH_MS: 60000,
  PRESENCE_HEARTBEAT_MS: 22000,
  NFC_HEARTBEAT_MS: 6000,
  NFC_PEER_FRESH_MS: 35000,
  TYPING_FRESH_MS: 5000,
  HEART_HOLD_FRESH_MS: 12000,
  HEART_MUTUAL_WINDOW_MS: 10000,
  EXPIRY_24H_MS: 86400000,
  USERNAME_COOLDOWN_MS: 14 * 86400000,
  EDIT_WINDOW_MS: 15 * 60000,
  UNSEND_WINDOW_MS: 2 * 60000,
  isGroup(id) {
    return typeof id === 'string' && id.startsWith('g_');
  },
  chatId(uidA, uidB) {
    if (this.isGroup(uidB)) return uidB;
    if (this.isGroup(uidA)) return uidA;
    return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
  }
};

export const OrbiaPreviewFormatter = {
  stripEffectTag(rawText) {
    if (!rawText || typeof rawText !== 'string') return '';
    return rawText.replace(/^\[effect:[^\]]+\]\s*/i, '');
  },
  extractEffect(rawText) {
    if (!rawText || typeof rawText !== 'string' || !rawText.startsWith('[effect:')) return null;
    const closeIdx = rawText.indexOf(']');
    if (closeIdx <= 8) return null;
    const effectId = rawText.slice(8, closeIdx).toLowerCase();
    const body = rawText.slice(closeIdx + 1);
    return { effectId, body };
  },
  parseCallPayload(rawText) {
    if (!rawText || typeof rawText !== 'string') return null;
    const stripped = this.stripEffectTag(rawText);
    try {
      if (stripped.startsWith(OrbiaConstants.CALL_PREFIX)) {
        const jo = JSON.parse(stripped.slice(OrbiaConstants.CALL_PREFIX.length));
        return {
          type: jo.type === 'video' ? 'video' : 'audio',
          caller: jo.caller || '',
          state: jo.state || 'ended',
          dur: Number(jo.dur || 0)
        };
      }
      if (stripped.startsWith(OrbiaConstants.LEGACY_CALL_PREFIX)) {
        const jo = JSON.parse(stripped.slice(OrbiaConstants.LEGACY_CALL_PREFIX.length));
        const mode = jo.type || jo.mode || 'audio';
        const st = jo.state || jo.status || 'ended';
        return {
          type: mode === 'video' ? 'video' : 'audio',
          caller: jo.caller || '',
          state: st === 'declined' || st === 'missed' ? st : 'ended',
          dur: Number(jo.dur || 0)
        };
      }
    } catch {}
    return null;
  },
  cleanPreviewText(rawText) {
    if (!rawText || typeof rawText !== 'string') return '';
    const withoutEffect = this.stripEffectTag(rawText.trim());
    if (!withoutEffect) return '';
    if (withoutEffect.startsWith(OrbiaConstants.AUDIO_MSG_PREFIX)) return 'Voice message';
    if (withoutEffect.startsWith(OrbiaConstants.POLL_MSG_PREFIX)) {
      const q = withoutEffect.slice(OrbiaConstants.POLL_MSG_PREFIX.length).split('|')[0]?.trim();
      return q ? `Poll: ${q}` : 'Poll';
    }
    if (withoutEffect.startsWith('Incoming video call|')) return 'Video call';
    if (withoutEffect.startsWith('Incoming voice call|')) return 'Audio call';
    const call = this.parseCallPayload(withoutEffect);
    if (call) {
      return call.type === 'video' ? 'Video call' : 'Audio call';
    }
    return withoutEffect;
  }
};

export function formatClockTimestamp(ts) {
  if (!ts || ts <= 0) return '';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function formatListTimestamp(ts) {
  if (!ts || ts <= 0) return '';
  const now = OrbiaClock.now();
  const diff = now - ts;
  const d = new Date(ts);
  if (diff < 86400000 && d.getDate() === new Date(now).getDate()) {
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  if (diff < 7 * 86400000) {
    return d.toLocaleDateString([], { weekday: 'long' });
  }
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

export function formatLastSeenText(ts) {
  if (!ts || ts <= 0) return '';
  const sec = Math.max(0, Math.floor((OrbiaClock.now() - ts) / 1000));
  if (sec < 60) return 'just now';
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
}

export function OrbiaVerifiedBadge({ size = 16, style = {} }) {
  return <OrbiaIcon name="CheckmarkSeal" size={size} style={style} />;
}

export function OrbiaAvatar({
  name = '',
  photoDataUrl = null,
  size = 50,
  isVerified = false,
  isOnline = false,
  isGroup = false,
  hasActiveStory = false,
  isStorySeen = false,
  onClick = null,
  style = {}
}) {
  const clean = (name || '').trim();
  let initials = 'M';
  if (clean) {
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 1) initials = parts[0].slice(0, 1).toUpperCase();
    else if (parts.length > 1) initials = (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  const innerSize = hasActiveStory ? size - 5 : size;
  const hasPhoto = photoDataUrl && (photoDataUrl.startsWith('data:image') || photoDataUrl.startsWith('https://'));

  return (
    <div
      onClick={onClick || undefined}
      style={{
        position: 'relative',
        width: `${size}px`,
        height: `${size}px`,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        cursor: onClick ? 'pointer' : 'default',
        ...style
      }}
    >
      {hasActiveStory && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            padding: '2px',
            background: isStorySeen
              ? 'rgba(142, 142, 147, 0.45)'
              : 'linear-gradient(135deg, #1B9BFA, #0A84FF, #BF5AF2)',
            WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
            pointerEvents: 'none'
          }}
        />
      )}

      {hasPhoto ? (
        <img
          src={photoDataUrl}
          alt={name || 'Avatar'}
          style={{
            width: `${innerSize}px`,
            height: `${innerSize}px`,
            borderRadius: '50%',
            objectFit: 'cover',
            display: 'block'
          }}
        />
      ) : (
        <div
          style={{
            width: `${innerSize}px`,
            height: `${innerSize}px`,
            borderRadius: '50%',
            background: ['#775dc4', '#327979', '#ad566a', '#526eb0', '#995f3d'][Array.from(name || '').reduce((sum, c) => sum + c.charCodeAt(0), 0) % 5],
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#FFFFFF',
            fontWeight: 600,
            fontSize: `${Math.round(innerSize * 0.38)}px`
          }}
        >
          {initials}
        </div>
      )}

      {isVerified ? (
        <div style={{ position: 'absolute', right: -1, bottom: -1, display: 'flex' }}>
          <OrbiaVerifiedBadge size={Math.min(20, Math.max(14, Math.round(size * 0.30)))} />
        </div>
      ) : isOnline && !isGroup ? (
        <div
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: `${Math.min(14, Math.max(9, Math.round(size * 0.24)))}px`,
            height: `${Math.min(14, Math.max(9, Math.round(size * 0.24)))}px`,
            borderRadius: '50%',
            backgroundColor: 'var(--success)',
            border: '1.8px solid var(--bg)'
          }}
        />
      ) : null}
    </div>
  );
}

export function OrbiaGlassCircleButton({
  icon,
  contentDescription = '',
  onClick,
  size = 40,
  iconSize = 20,
  tint = 'var(--accent)',
  style = {}
}) {
  const s = Math.max(36, size);
  return (
    <button
      type="button"
      aria-label={contentDescription}
      title={contentDescription}
      className="orbia-glass-circle-btn"
      onClick={(e) => {
        e.stopPropagation();
        OrbiaHaptics.lightTick();
        onClick && onClick(e);
      }}
      style={{
        width: `${s}px`,
        height: `${s}px`,
        color: tint,
        ...style
      }}
    >
      <OrbiaIcon name={icon} size={iconSize} color={tint} />
    </button>
  );
}

export function OrbiaInsetGroupedSection({ header, footer, headerTitle, footerText, style = {}, children }) {
  const h = header || headerTitle;
  const f = footer || footerText;
  return (
    <div className="orbia-grouped-section" style={style}>
      {h ? <div className="orbia-grouped-header">{h}</div> : null}
      <div className="orbia-grouped-card">{children}</div>
      {f ? <div className="orbia-grouped-footer">{f}</div> : null}
    </div>
  );
}

export function OrbiaInsetGroupedRow({
  title,
  subtitle = null,
  valueText = null,
  titleColor = null,
  isDestructive = false,
  isAccent = false,
  showChevron = false,
  showDivider = false,
  leading = null,
  trailing = null,
  onClick = null,
  style = {}
}) {
  const resolvedColor = titleColor || (isDestructive ? 'var(--danger)' : isAccent ? 'var(--accent)' : 'var(--text-primary)');
  return (
    <div style={{ width: '100%', ...style }}>
      <div
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        className={`orbia-grouped-row ${onClick ? 'clickable' : ''}`}
        onClick={
          onClick
            ? (e) => {
                OrbiaHaptics.lightTick();
                onClick(e);
              }
            : undefined
        }
        style={{ cursor: onClick ? 'pointer' : 'default' }}
      >
        {leading ? <div style={{ marginRight: '12px', display: 'flex', alignItems: 'center' }}>{leading}</div> : null}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="orbia-body" style={{ color: resolvedColor, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {title}
          </div>
          {subtitle ? (
            <div className="orbia-footnote" style={{ color: 'var(--text-secondary)', marginTop: '1px' }}>
              {subtitle}
            </div>
          ) : null}
        </div>
        {valueText ? (
          <div className="orbia-body" style={{ color: 'var(--text-secondary)', marginRight: '6px' }}>
            {valueText}
          </div>
        ) : null}
        {trailing ? <div style={{ display: 'flex', alignItems: 'center' }}>{trailing}</div> : null}
        {showChevron ? (
          <div style={{ marginLeft: '4px', opacity: 0.55, display: 'flex' }}>
            <OrbiaIcon name="ChevronRight" size={16} color="var(--text-secondary)" />
          </div>
        ) : null}
      </div>
      {showDivider ? <div className={`orbia-hairline-divider ${leading ? 'with-leading' : ''}`} /> : null}
    </div>
  );
}

export function OrbiaSegmentedControl({ options = [], selectedOption, onSelect, style = {} }) {
  return (
    <div className="orbia-segmented" style={style}>
      {options.map((opt) => {
        const isSelected = opt === selectedOption;
        return (
          <button
            key={opt}
            type="button"
            className={`orbia-segmented-opt ${isSelected ? 'selected' : ''}`}
            onClick={() => {
              OrbiaHaptics.lightTick();
              onSelect && onSelect(opt);
            }}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

export function OrbiaIosSwitch({ checked = false, onCheckedChange }) {
  return (
    <div
      role="switch"
      aria-checked={checked}
      className={`orbia-ios-switch ${checked ? 'checked' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        OrbiaHaptics.lightTick();
        onCheckedChange && onCheckedChange(!checked);
      }}
    >
      <div className="orbia-ios-switch-thumb" />
    </div>
  );
}

export function OrbiaSheetModal({ onDismiss, fullHeight = false, children, style = {} }) {
  return (
    <div className="orbia-overlay-backdrop" onClick={onDismiss}>
      <div
        className={`orbia-sheet-modal ${fullHeight ? 'full-height' : ''}`}
        onClick={(e) => e.stopPropagation()}
        style={style}
      >
        <div className="orbia-sheet-grabber-wrap">
          <div className="orbia-sheet-grabber" />
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

export function OrbiaActionSheet({ title, message = null, actions = [], onDismiss }) {
  return (
    <div
      className="orbia-overlay-backdrop"
      onClick={onDismiss}
      style={{ padding: '16px 8px 12px 8px' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: '520px', display: 'flex', flexDirection: 'column' }}
      >
        <div
          style={{
            background: 'var(--grouped-surface)',
            borderRadius: '16px',
            overflow: 'hidden',
            opacity: 0.96
          }}
        >
          {(title || message) && (
            <>
              <div style={{ padding: '12px 16px', textAlign: 'center' }}>
                {title ? (
                  <div className="orbia-footnote" style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
                    {title}
                  </div>
                ) : null}
                {message ? (
                  <div className="orbia-footnote" style={{ color: 'var(--text-secondary)', marginTop: '4px' }}>
                    {message}
                  </div>
                ) : null}
              </div>
              <div className="orbia-full-divider" />
            </>
          )}
          {actions.map((item, idx) => (
            <React.Fragment key={idx}>
              <button
                type="button"
                onClick={() => {
                  if (item.isDestructive) OrbiaHaptics.warningDestructive();
                  else OrbiaHaptics.lightTick();
                  onDismiss && onDismiss();
                  item.onClick && item.onClick();
                }}
                style={{
                  width: '100%',
                  minHeight: '52px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: item.isDestructive ? 'var(--danger)' : 'var(--accent)',
                  fontSize: '17px',
                  fontWeight: item.isDestructive ? 600 : 400
                }}
              >
                {item.label}
              </button>
              {idx < actions.length - 1 && <div className="orbia-full-divider" />}
            </React.Fragment>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            OrbiaHaptics.lightTick();
            onDismiss && onDismiss();
          }}
          style={{
            marginTop: '8px',
            width: '100%',
            minHeight: '52px',
            borderRadius: '16px',
            background: 'var(--grouped-surface)',
            color: 'var(--accent)',
            fontSize: '17px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export function IosMessageSelectionCheckbox({ selected = false, onClick, style = {} }) {
  return (
    <div
      role="checkbox"
      aria-checked={selected}
      onClick={(e) => {
        e.stopPropagation();
        onClick && onClick();
      }}
      style={{
        width: '22px',
        height: '22px',
        borderRadius: '50%',
        backgroundColor: selected ? 'var(--accent)' : 'transparent',
        border: `1.6px solid ${selected ? 'var(--accent)' : 'rgba(142, 142, 147, 0.65)'}`,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#FFFFFF',
        fontSize: '12px',
        fontWeight: 700,
        cursor: 'pointer',
        flexShrink: 0,
        ...style
      }}
    >
      {selected ? '✓' : ''}
    </div>
  );
}

export function CallPermissionAlertOverlay({ title, message, onNotNow, onOpenSettings }) {
  return (
    <div
      className="orbia-overlay-backdrop"
      onClick={onNotNow}
      style={{ justifyContent: 'center', padding: '0 42px' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '290px',
          borderRadius: '16px',
          background: 'var(--grouped-surface)',
          border: '0.5px solid var(--glass-border)',
          overflow: 'hidden',
          textAlign: 'center'
        }}
      >
        <div style={{ padding: '20px 18px' }}>
          <div className="orbia-headline" style={{ color: 'var(--text-primary)' }}>
            {title}
          </div>
          <div className="orbia-footnote" style={{ color: 'var(--text-secondary)', marginTop: '6px' }}>
            {message}
          </div>
        </div>
        <div className="orbia-full-divider" />
        <div style={{ display: 'flex', height: '46px' }}>
          <button
            type="button"
            onClick={onNotNow}
            className="orbia-body"
            style={{ flex: 1, color: 'var(--accent)' }}
          >
            Not Now
          </button>
          <div style={{ width: '0.5px', background: 'var(--separator)' }} />
          <button
            type="button"
            onClick={onOpenSettings || onNotNow}
            className="orbia-body-semibold"
            style={{ flex: 1, color: 'var(--accent)' }}
          >
            Open Settings
          </button>
        </div>
      </div>
    </div>
  );
}
