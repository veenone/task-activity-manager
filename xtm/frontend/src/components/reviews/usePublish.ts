import type { PublishOutcome } from "../../api";
import { useConfirm } from "../useConfirm";

// usePublish runs a one-way publish: when Confluence holds a page XTM did not
// write, or someone edited XTM's page, the first call writes nothing and asks,
// and only the user's yes sends the second call. Null means they said no.
export function usePublish() {
  const { confirm } = useConfirm();
  return async (call: (confirmed: boolean) => Promise<PublishOutcome>, what: string): Promise<PublishOutcome | null> => {
    const out = await call(false);
    if (!out.ask) return out;
    const ok = await confirm({ title: `Publish ${what}?`, message: out.ask, confirmLabel: "Publish" });
    return ok ? call(true) : null;
  };
}
