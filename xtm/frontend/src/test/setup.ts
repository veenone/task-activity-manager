// Extends Vitest's expect with jest-dom matchers (toBeInTheDocument, etc.).
import "@testing-library/jest-dom/vitest";

import { afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";

// jsdom has no canvas, so the dashboard's G2 charts draw into core's recorder
// and the suites assert on the spec it was handed.
vi.mock("@agile-suite/core/src/g2/engine", () => import("@agile-suite/core/src/g2/fakeG2"));

// Testing Library only registers its own afterEach cleanup when Vitest globals
// are enabled, and this project keeps them off (vite.config.ts sets no
// `globals`). Without this, every render stays mounted for the rest of the
// file, so a second test rendering the same component sees two of everything.
// Registered here rather than per file so component tests get it for free.
afterEach(cleanup);
