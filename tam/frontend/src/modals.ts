import { createModalContext } from "@agile-suite/core";

export type ModalId = "profiles" | "settings" | "about" | "diagnostics" | "pending" | "newIssue" | "import" | "bulkAdd";

export const { ModalProvider, useModal } = createModalContext<ModalId>();
