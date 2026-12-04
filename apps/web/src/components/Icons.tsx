// Small inline icons (decorative; the text next to them carries the meaning).
const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
};

export const FridgeIcon = () => (
  <svg {...base}>
    <rect x="5" y="2" width="14" height="20" rx="2" />
    <path d="M5 10h14M8 6v2M8 13v3" />
  </svg>
);
export const LeafIcon = () => (
  <svg {...base}>
    <path d="M5 21c0-9 6-15 15-16-1 9-7 15-15 16Z" />
    <path d="M5 21 14 12" />
  </svg>
);
export const BowlIcon = () => (
  <svg {...base}>
    <path d="M3 11h18a9 9 0 0 1-18 0Z" />
    <path d="M8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4" />
  </svg>
);
export const CameraIcon = () => (
  <svg {...base}>
    <path d="M4 7h3l2-3h6l2 3h3v13H4Z" />
    <circle cx="12" cy="13" r="4" />
  </svg>
);
export const ImageIcon = () => (
  <svg {...base}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="9" cy="10" r="2" />
    <path d="m21 16-5-5-9 9" />
  </svg>
);
export const CloseIcon = () => (
  <svg {...base}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const InfoIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-5M12 8h.01" />
  </svg>
);
export const BackIcon = () => (
  <svg {...base}>
    <path d="M15 18 9 12l6-6" />
  </svg>
);
