const line = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.25,
  "aria-hidden": true,
} as const;

export const BackIcon = () => (
  <svg {...line} className="size-6">
    <path d="M15.5 4.5 8 12l7.5 7.5" />
  </svg>
);

export const NextIcon = () => (
  <svg {...line} className="size-5">
    <path d="m9 5 7 7-7 7" />
  </svg>
);

export const DownIcon = () => (
  <svg {...line} className="size-4">
    <path d="m5 9 7 7 7-7" />
  </svg>
);

export const PlayIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-4">
    <path d="M4 3v18l17-9z" />
  </svg>
);

export const PauseIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-4">
    <path d="M5 3h5v18H5zM14 3h5v18h-5z" />
  </svg>
);

export const SkipIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-5">
    <path d="M4 4v16l12-8zM17 4h3v16h-3z" />
  </svg>
);

export const ReadyIcon = () => (
  <svg {...line} className="size-4">
    <path d="m4 12.5 5.5 5.5L20 6.5" />
  </svg>
);

export const PartlyIcon = () => (
  <svg {...line} className="size-4">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none" />
  </svg>
);

export const CloseIcon = () => (
  <svg {...line} className="size-5">
    <path d="m5 5 14 14M19 5 5 19" />
  </svg>
);
