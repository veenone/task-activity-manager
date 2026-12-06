import type { ReactNode } from "react";
import { Menu } from "@agile-suite/core";
import type { MenuItem } from "@agile-suite/core";
import type { SortField } from "./SortControl";
import "./list-toolbar.css";

interface ShowFilter {
  // title heads the section, "Show".
  title: string;
  options: { value: string; label: string }[];
  value: string;
  // defaultValue is the one that filters nothing, which is not drawn as a token.
  defaultValue: string;
  onPick: (value: string) => void;
}

interface Props {
  search: string;
  onSearch: (value: string) => void;
  searchLabel: string;
  // placeholder carries the total, which is what the usage pills were for.
  placeholder: string;
  tour?: string;
  show?: ShowFilter;
  sort: { fields: SortField[]; field: string; desc: boolean; onChange: (field: string, desc: boolean) => void };
  actions: MenuItem[];
  create: { label: string; title?: string; onClick: () => void };
}

// syncMenuItem is a list panel's own Sync, as an item of its actions menu, with
// the time it last ran under it. The time is the session's: nothing stores a
// per-list sync.
export function syncMenuItem({ syncing, canSync, onClick, syncedAt, title }: {
  syncing: boolean;
  canSync: boolean;
  onClick: () => void;
  syncedAt: Date | null;
  title?: string;
}): MenuItem {
  const label: ReactNode = (
    <>
      <span>{syncing ? "Syncing…" : "Sync"}</span>
      {syncedAt && (
        <span className="list-menu-sub">
          {`Last synced ${syncedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })}`}
        </span>
      )}
    </>
  );
  return { key: "sync", label, title, disabled: !canSync || syncing, onClick };
}

// ListToolbar is the one row above a list panel: search, View (the usage
// filter and the sort), the actions menu and the create button. The panel is
// 240 to 360px wide and the list is what it exists for, so the controls that
// were three rows live behind View and the menu (#331).
export function ListToolbar({ search, onSearch, searchLabel, placeholder, tour, show, sort, actions, create }: Props) {
  const picked = show?.options.find((o) => o.value === show.value);
  const filtered = !!show && !!picked && show.value !== show.defaultValue;
  const sortName = sort.fields.find((f) => f.value === sort.field)?.label ?? sort.field;
  const items: MenuItem[] = [
    ...(show
      ? [
          { key: "h-show", label: <span className="list-menu-heading">{show.title}</span>, disabled: true },
          ...show.options.map((o) => ({ key: `show-${o.value}`, label: o.label, checked: o.value === show.value, onClick: () => show.onPick(o.value) })),
          { key: "div", divider: true },
        ]
      : []),
    { key: "h-sort", label: <span className="list-menu-heading">Sort by</span>, disabled: true },
    ...sort.fields.map((f) => {
      const on = f.value === sort.field;
      return {
        key: `sort-${f.value}`,
        label: on ? `${f.label} ${sort.desc ? "↓" : "↑"}` : f.label,
        checked: on,
        title: on ? "Click again to reverse the order" : undefined,
        onClick: () => sort.onChange(f.value, on ? !sort.desc : sort.desc),
      };
    }),
  ];
  return (
    <div className="list-toolbar">
      <div className="list-search">
        {filtered && show && picked && (
          <button type="button" className="list-token" aria-label={`Remove filter ${picked.label}`} title={`Remove filter ${picked.label}`} onClick={() => show.onPick(show.defaultValue)}>
            {picked.label}
            <span aria-hidden="true"> ✕</span>
          </button>
        )}
        <input
          type="search"
          className="list-search-input"
          data-tour={tour}
          aria-label={searchLabel}
          placeholder={placeholder}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
        />
      </div>
      <Menu
        label="View"
        triggerLabel={filtered ? "View, 1 filter on" : "View"}
        title={`Sorted by ${sortName}, ${sort.desc ? "descending" : "ascending"}`}
        triggerClassName={`btn list-view${filtered ? " list-view-on" : ""}`}
        align="right"
        items={items}
      />
      <Menu label="⋯" triggerLabel="More actions" triggerClassName="btn" align="right" items={actions} />
      <button type="button" className="btn btn-primary list-create" aria-label={create.label} title={create.title ?? create.label} onClick={create.onClick}>
        +
      </button>
    </div>
  );
}
