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

export const FinishedIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-4">
    <circle cx="12" cy="12" r="11" fill="currentColor" />
    <path d="m6.5 12.5 4 4 7-8.5" fill="none" stroke="var(--color-white)" strokeWidth="2.5" />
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

export const ShareIcon = () => (
  <svg {...line} strokeWidth={2} className="size-5">
    <path d="m8.6 10.7 6.8-4M8.6 13.3l6.8 4" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="5.2" r="3" />
    <circle cx="18" cy="18.8" r="3" />
  </svg>
);

export const DownloadIcon = () => (
  <svg {...line} className="size-4">
    <path d="M12 3v12M6.5 10l5.5 5.5 5.5-5.5M4 20.5h16" />
  </svg>
);

/** The Share button of iPhones. */
export const SendIcon = () => (
  <svg {...line} strokeWidth={2} className="size-6 shrink-0">
    <path d="M12 15V2.5M8 6l4-4 4 4M8 9.5H5v12h14v-12h-3" />
  </svg>
);

/** The sign beside "Add to Home Screen" on iPhones. */
export const AddIcon = () => (
  <svg {...line} strokeWidth={2} className="size-6 shrink-0">
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <path d="M12 8v8M8 12h8" />
  </svg>
);
