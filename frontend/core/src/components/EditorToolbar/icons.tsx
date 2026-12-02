import type { ReactNode } from "react";

export type IconName =
  | "bold" | "italic" | "underline" | "strike"
  | "paragraph" | "heading2" | "heading3"
  | "bulletList" | "orderedList" | "taskList"
  | "table" | "link"
  | "undo" | "redo"
  | "eye" | "eyeOff" | "bug" | "warning" | "check" | "sun" | "moon";

// Drawn in currentColor on a 16px grid, so dark mode and forced colors follow
// the text colour the button already has. The apps draw their icons from
// this set too, never with an emoji (#641).
const SHAPES: Record<IconName, ReactNode> = {
  bold: <path d="M4.5 2.5h4a2.75 2.75 0 0 1 0 5.5h-4zM4.5 8h4.75a2.75 2.75 0 0 1 0 5.5H4.5z" strokeWidth="2" />,
  italic: <path d="M10 2.5H6.5M9.5 13.5H6M9 2.5 7 13.5" />,
  underline: <path d="M4.5 2.5v5a3.5 3.5 0 0 0 7 0v-5M3.5 13.5h9" />,
  strike: <path d="M2.5 8h11M11 4.5A3 2.25 0 0 0 8 2.75c-1.9 0-3 .9-3 2.1 0 .8.5 1.5 1.5 1.9M5 11.5a3 2.25 0 0 0 3 1.75c1.9 0 3-.9 3-2.1" />,
  heading2: <path d="M2 3.5v9M7 3.5v9M2 8h5M9.5 6a1.75 1.75 0 1 1 3.5 0c0 1.5-3.5 3-3.5 6.5H13" />,
  heading3: <path d="M2 3.5v9M7 3.5v9M2 8h5M9.5 4.5H13l-2 2.5a2 2 0 1 1-1.5 3.5" />,
  bulletList: (
    <>
      <path d="M6 4h7.5M6 8h7.5M6 12h7.5" />
      <circle cx="3" cy="4" r="0.75" fill="currentColor" />
      <circle cx="3" cy="8" r="0.75" fill="currentColor" />
      <circle cx="3" cy="12" r="0.75" fill="currentColor" />
    </>
  ),
  paragraph: <path d="M2.5 3.5h11M2.5 7h11M2.5 10.5h11M2.5 14h6" />,
  orderedList: <path d="M6.5 4h7M6.5 8h7M6.5 12h7M2.5 2.75l1-.5v3.5M2.25 10.25a.9.9 0 0 1 1.5-.25c.3.45-1.75 1.75-1.75 1.75h1.75" />,
  taskList: (
    <>
      <rect x="2" y="2.5" width="4" height="4" rx="1" />
      <path d="m2.5 11.5 1 1 1.75-2M8.5 4.5h5M8.5 11.5h5" />
    </>
  ),
  table: (
    <>
      <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
      <path d="M2 6.5h12M2 10h12M6.5 6.5v7" />
    </>
  ),
  link: <path d="M6.75 9.25a2.5 2.5 0 0 0 3.5 0l2-2a2.5 2.5 0 0 0-3.5-3.5l-.75.75M9.25 6.75a2.5 2.5 0 0 0-3.5 0l-2 2a2.5 2.5 0 0 0 3.5 3.5l.75-.75" />,
  undo: <path d="M5.5 3.5 2.5 6.5l3 3M2.5 6.5h7a3.5 3.5 0 0 1 0 7H7" />,
  redo: <path d="m10.5 3.5 3 3-3 3M13.5 6.5h-7a3.5 3.5 0 0 0 0 7H9" />,
  eye: (
    <>
      <path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" />
      <circle cx="8" cy="8" r="2" />
    </>
  ),
  eyeOff: <path d="M6.6 3.65A6 6 0 0 1 8 3.5c4 0 6.5 4.5 6.5 4.5a11 11 0 0 1-1.7 2.2M4.2 4.9C2.5 6.1 1.5 8 1.5 8s2.5 4.5 6.5 4.5c1.1 0 2.1-.3 3-.8M6.6 6.6a2 2 0 0 0 2.8 2.8M2 2l12 12" />,
  bug: (
    <>
      <rect x="5" y="5" width="6" height="8.5" rx="3" />
      <path d="M6 5a2 2 0 0 1 4 0M2.5 9H5M11 9h2.5M3 5.5 5 7M13 5.5 11 7M3 13l2-1.5M13 13l-2-1.5" />
    </>
  ),
  warning: <path d="M8 2.25 14.25 13.5H1.75zM8 6.5v3M8 11.6v.05" />,
  check: <path d="m3 8.5 3 3 7-7" />,
  sun: (
    <>
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1.1 1.1M11.9 11.9 13 13M3 13l1.1-1.1M11.9 4.1 13 3" />
    </>
  ),
  moon: <path d="M13.5 9.5a5.5 5.5 0 0 1-7-7 5.5 5.5 0 1 0 7 7z" />,
};

/** A 16px stroke icon from the shared set, drawn in the current text colour and hidden from screen readers: the control around it carries the name. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      className="icon"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {SHAPES[name]}
    </svg>
  );
}
