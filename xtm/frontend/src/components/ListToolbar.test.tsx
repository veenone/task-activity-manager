import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ListToolbar, syncMenuItem } from "./ListToolbar";

const fields = [
  { value: "key", label: "Key" },
  { value: "usage", label: "Usage" },
];

function toolbar(over: Partial<Parameters<typeof ListToolbar>[0]> = {}) {
  const props = {
    search: "",
    onSearch: vi.fn(),
    searchLabel: "Search preconditions",
    placeholder: "Search 42 preconditions",
    show: {
      title: "Show",
      value: "all",
      defaultValue: "all",
      options: [
        { value: "all", label: "All 42" },
        { value: "with", label: "With tests 31" },
      ],
      onPick: vi.fn(),
    },
    sort: { fields, field: "key", desc: false, onChange: vi.fn() },
    actions: [{ key: "import", label: "Import…" }],
    create: { label: "New precondition", title: "Create a precondition", onClick: vi.fn() },
    ...over,
  };
  render(<ListToolbar {...props} />);
  return props;
}

// The two list panels spent three rows of a 240px column on controls (#331).
describe("ListToolbar", () => {
  it("is one row of four controls, and the search says how many there are", () => {
    toolbar();
    expect(screen.getByRole("searchbox", { name: "Search preconditions" })).toHaveAttribute("placeholder", "Search 42 preconditions");
    for (const name of ["View", "More actions", "New precondition"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    // Sort, Sync and the usage pills are behind View and the menu.
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("button", { name: /With tests/ })).toBeNull();
  });

  it("keeps the create action's name and tooltip with no visible words", async () => {
    const p = toolbar();
    const create = screen.getByRole("button", { name: "New precondition" });
    expect(create).toHaveAttribute("title", "Create a precondition");
    await userEvent.click(create);
    expect(p.create.onClick).toHaveBeenCalled();
  });

  it("picks a filter from View, and a picked one shows as a token that clears it", async () => {
    const p = toolbar({ show: { title: "Show", value: "with", defaultValue: "all", options: [{ value: "all", label: "All 42" }, { value: "with", label: "With tests 31" }], onPick: vi.fn() } });
    // Visible with nothing open: the token and the name of the tinted button.
    expect(screen.getByRole("button", { name: "View, 1 filter on" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Remove filter With tests 31" }));
    expect(p.show!.onPick).toHaveBeenCalledWith("all");

    await userEvent.click(screen.getByRole("button", { name: "View, 1 filter on" }));
    await userEvent.click(screen.getByRole("menuitem", { name: /All 42/ }));
    expect(p.show!.onPick).toHaveBeenLastCalledWith("all");
  });

  it("sorts from View: another key keeps the direction, the same key flips it", async () => {
    const p = toolbar();
    await userEvent.click(screen.getByRole("button", { name: "View" }));
    const menu = screen.getByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: /Key ↑/ })).toBeInTheDocument();
    await userEvent.click(within(menu).getByRole("menuitem", { name: /Usage/ }));
    expect(p.sort.onChange).toHaveBeenLastCalledWith("usage", false);

    await userEvent.click(screen.getByRole("button", { name: "View" }));
    await userEvent.click(screen.getByRole("menuitem", { name: /Key/ }));
    expect(p.sort.onChange).toHaveBeenLastCalledWith("key", true);
  });

  it("offers Sync in the menu, saying when it last ran", async () => {
    const onClick = vi.fn();
    toolbar({ actions: [syncMenuItem({ syncing: false, canSync: true, onClick, syncedAt: new Date(2026, 11, 6, 11, 29) })] });
    await userEvent.click(screen.getByRole("button", { name: "More actions" }));
    const item = screen.getByRole("menuitem", { name: /Sync/ });
    expect(item).toHaveTextContent(/Last synced 11:29/);
    await userEvent.click(item);
    expect(onClick).toHaveBeenCalled();
  });
});
