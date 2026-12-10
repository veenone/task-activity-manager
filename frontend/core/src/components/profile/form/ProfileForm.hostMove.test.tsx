import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useProfileForm } from "./useProfileForm";
import type { ProfileFormAdapter, ProfileFormOptions, ReuseCandidate } from "./useProfileForm";
import { KeyField, NameField, UrlField } from "./fields";
import { TokenFields } from "./TokenFields";
import { ProfileStartFrom } from "./StartFrom";
import { ProfileFormFooter } from "./ProfileFormFooter";

// A token belongs to its server (#714): an edit or a copy whose URL leaves
// the stored host asks for a new token, or for the explicit keep option.

const seed = { name: "QA", url: "https://jira.example.com", key: "QA", scope: "", caCert: "", allowTls: false };

function Harness(props: Partial<ProfileFormOptions<ReuseCandidate>> & { adapter: ProfileFormAdapter }) {
  const f = useProfileForm<ReuseCandidate>({ isDemoUrl: (u) => u === "demo", ...props });
  return (
    <div>
      <ProfileStartFrom f={f} reuse={{ label: "Start from", blank: "A blank profile", option: (p) => `Copy of: ${p.name}` }} />
      <NameField f={f} label="Profile name" placeholder="" />
      <UrlField f={f} label="Jira base URL" placeholder="" />
      <KeyField f={f} label="Project key" placeholder="" />
      <TokenFields f={f} />
      <ProfileFormFooter f={f} createLabel="Create profile" cacheWarning="" onCancel={() => {}} />
    </div>
  );
}

const adapter = (): ProfileFormAdapter => ({ test: vi.fn(async () => "alice"), save: vi.fn(async () => undefined) });

async function moveUrl(to: string) {
  const url = screen.getByLabelText("Jira base URL");
  await userEvent.clear(url);
  await userEvent.type(url, to);
}

describe("a URL on another host", () => {
  it("saves an edit on the same host without a token", async () => {
    const a = adapter();
    render(<Harness adapter={a} seed={seed} isEdit />);
    await moveUrl("https://jira.example.com/jira");
    expect(screen.queryByRole("checkbox", { name: /Keep the current token/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(a.save).toHaveBeenCalled());
    expect(vi.mocked(a.save).mock.calls[0][0]).toMatchObject({ token: "", keepToken: false });
  });

  it("holds an edit until a new token is typed", async () => {
    const a = adapter();
    render(<Harness adapter={a} seed={seed} isEdit />);
    await moveUrl("https://jira.other.com");
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(screen.getByText(/another server/)).toBeInTheDocument();
    expect(save).toBeDisabled();
    expect(screen.getByRole("button", { name: "Test connection" })).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Personal Access Token"), "other-pat");
    await userEvent.click(save);
    await waitFor(() => expect(a.save).toHaveBeenCalled());
    expect(vi.mocked(a.save).mock.calls[0][0]).toMatchObject({ token: "other-pat", keepToken: false });
  });

  it("saves an edit with the keep option, which starts unticked", async () => {
    const a = adapter();
    render(<Harness adapter={a} seed={seed} isEdit />);
    await moveUrl("https://jira.mirror.com");
    const keep = screen.getByRole("checkbox", { name: /Keep the current token/ });
    expect(keep).not.toBeChecked();
    await userEvent.click(keep);
    expect(screen.queryByLabelText("Personal Access Token")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Test connection" }));
    await waitFor(() => expect(a.test).toHaveBeenCalledWith(expect.objectContaining({ stored: true, keepToken: true })));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(a.save).toHaveBeenCalled());
    expect(vi.mocked(a.save).mock.calls[0][0]).toMatchObject({ token: "", keepToken: true });
  });

  it("offers no keep option when the stored URL had no server", async () => {
    render(<Harness adapter={adapter()} seed={{ ...seed, url: "demo" }} isEdit />);
    await moveUrl("https://jira.example.com");
    expect(screen.queryByRole("checkbox", { name: /Keep the current token/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });

  it("offers the keep option on a copy too", async () => {
    const a = adapter();
    const others = [{ id: "p2", name: "Other", projectKey: "OTH", jiraUrl: "https://jira.example.com" }];
    render(<Harness adapter={a} reuseCandidates={others} />);
    await userEvent.selectOptions(screen.getByLabelText("Start from"), "p2");
    await userEvent.type(screen.getByLabelText("Profile name"), "Mirror");
    await userEvent.type(screen.getByLabelText("Jira base URL"), "https://jira.mirror.com");
    await userEvent.type(screen.getByLabelText("Project key"), "QA");
    const save = screen.getByRole("button", { name: "Create profile" });
    expect(save).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: /Keep the current token/ }));
    await userEvent.click(save);
    await waitFor(() => expect(a.save).toHaveBeenCalled());
    expect(vi.mocked(a.save).mock.calls[0][0]).toMatchObject({ token: "", keepToken: true, reuseFrom: "p2" });
  });
});
