import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useProfileForm } from "./useProfileForm";
import type { ProfileFormAdapter, ReuseCandidate } from "./useProfileForm";
import { UrlField } from "./fields";
import { TokenFields } from "./TokenFields";
import { ProfileFormFooter } from "./ProfileFormFooter";

// A form editing a profile saved at https://jira.example.com, or copying one.
function Harness({ adapter, copy }: { adapter: ProfileFormAdapter; copy?: boolean }) {
  const src: ReuseCandidate = { id: "p1", name: "Platform", projectKey: "PLAT", jiraUrl: "https://jira.example.com" };
  const f = useProfileForm<ReuseCandidate>({
    isDemoUrl: (u) => u === "demo",
    seed: { name: "Platform", url: "https://jira.example.com", key: "PLAT" },
    isEdit: !copy,
    startFrom: copy ? "p1" : undefined,
    reuseCandidates: copy ? [src] : [],
    adapter,
  });
  return (
    <div>
      <UrlField f={f} label="Jira base URL" />
      <TokenFields f={f} />
      <ProfileFormFooter f={f} createLabel="Create profile" cacheWarning="" onCancel={() => {}} />
    </div>
  );
}

const adapter = (): ProfileFormAdapter => ({ test: vi.fn(async () => "alice"), save: vi.fn(async () => undefined) });
const moveTo = async (url: string) => {
  const field = screen.getByLabelText("Jira base URL");
  await userEvent.clear(field);
  await userEvent.type(field, url);
};

describe("a token and another host (#714)", () => {
  it("asks for no token and no option while the host is the same", async () => {
    render(<Harness adapter={adapter()} />);
    await moveTo("https://jira.example.com/jira");
    expect(screen.queryByLabelText(/keep the current token/i)).toBeNull();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  });

  it("holds Save for a new token when an edit moves to another host", async () => {
    const a = adapter();
    render(<Harness adapter={a} />);
    await moveTo("https://mirror.example.com");
    expect(screen.getByText(/points at another server/i)).toBeInTheDocument();
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Personal Access Token"), "new-pat");
    expect(save).toBeEnabled();
    await userEvent.click(save);
    await waitFor(() => expect(a.save).toHaveBeenCalledWith(expect.objectContaining({ token: "new-pat", keepToken: false })));
  });

  it("lets the unticked-by-default option stand in for the token, and sends it", async () => {
    const a = adapter();
    render(<Harness adapter={a} />);
    await moveTo("https://mirror.example.com");
    const keep = screen.getByLabelText(/keep the current token for the new host/i);
    expect(keep).not.toBeChecked();
    await userEvent.click(keep);
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(a.save).toHaveBeenCalledWith(expect.objectContaining({ token: "", keepToken: true })));
  });

  it("drops the option when the URL comes back to the saved host", async () => {
    const a = adapter();
    render(<Harness adapter={a} />);
    await moveTo("https://mirror.example.com");
    await userEvent.click(screen.getByLabelText(/keep the current token for the new host/i));
    await moveTo("https://jira.example.com");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(a.save).toHaveBeenCalledWith(expect.objectContaining({ keepToken: false })));
  });

  it("offers the same option to a copy on another host", async () => {
    const a = adapter();
    render(<Harness adapter={a} copy />);
    await moveTo("https://mirror.example.com");
    expect(screen.getByRole("button", { name: "Create profile" })).toBeDisabled();
    await userEvent.click(screen.getByLabelText(/keep the current token for the new host/i));
    await userEvent.click(screen.getByRole("button", { name: "Create profile" }));
    await waitFor(() => expect(a.save).toHaveBeenCalledWith(expect.objectContaining({ token: "", reuseFrom: "p1", keepToken: true })));
  });
});
