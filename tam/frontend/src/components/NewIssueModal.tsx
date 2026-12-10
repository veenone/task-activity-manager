import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Modal, RichTextField, announce, call, errMsg, toPlainText, useConfirm, useProfile } from "@agile-suite/core";
import type { RichFormat } from "@agile-suite/core";
import { BrowserOpenURL, CreateIssue, ISSUE_TYPES } from "../api";
import type { DraftType, FieldSpec, IssueDraft, IssueType, ProjectType, Profile, Settings } from "../api";
import { MetaField, splitMetaFields } from "./MetaField";
import { useCreateFields } from "../queries/pending";
import { useEpics } from "../queries/tree";
import { useOpenSprints } from "../queries/boards";
import { useProjectTypes, useSubtaskType } from "../queries/people";
import { useProfileProjects } from "../queries/projects";
import { projectOf } from "../lib/permissions";
import { ProjectField } from "./ProjectField";
import { AssigneePicker } from "./AssigneePicker";
import { PriorityPicker } from "./PriorityPicker";
import { invalidateWrites } from "../queries/invalidate";
import { duplicateNameIds, sprintOptionLabel } from "../lib/sprintOptions";
import { parseIds } from "../lib/catalog";
import { CatalogField } from "./CatalogField";
import type { CatalogField as CatalogFieldName } from "../api";

// The two catalog fields, in the order the issue panel shows them.
const CATALOG_FIELDS: { id: CatalogFieldName; label: string }[] = [
  { id: "components", label: "Components" },
  { id: "fixVersions", label: "Fix versions" },
];

interface Props {
  onClose: () => void;
  onCreated: (key: string) => void;
  // initialType seeds the type select; EpicsView's "+ New epic" opens the
  // dialog with it set to "epic" so drafting an epic is one click away.
  initialType?: IssueType;
  // lockType fixes the draft to initialType and drops the type select. The
  // Epics view's "+ New epic" is a statement, not an opening question: the
  // user already chose, so re-offering the choice was the dialog disagreeing
  // with the button that opened it. Separate from initialType because a
  // seeded type is not always a fixed one.
  lockType?: boolean;
  // parentKey fixes the draft's parent, for a sub-task drafted from the
  // issue it belongs to. Unlike the epic picker this is not a choice: the
  // issue the user was looking at is the parent.
  parentKey?: string;
  // parentSummary names that issue beside its key, so the link the draft is
  // about to make is legible without looking it up.
  parentSummary?: string;
  // initialEpic seeds the Epic picker for a type that has one. Unlike
  // parentKey this is a default the user may change: a draft started while
  // an epic is on screen almost always belongs to it, and starting at
  // "(none)" made every such draft an orphan that had to be reparented
  // afterwards.
  initialEpic?: string;
}

// CREATABLE are the types this app can draft on its own. A sub-task is not
// among them: it cannot exist without a parent, so it is only drafted from an
// issue, through lockType with that issue as the parent.
const CREATABLE: IssueType[] = ["task", "epic", "story", "bug", "requirement"];

// NO_PROJECT_TYPES is what the Type select says when it is on TAM's own list
// rather than the project's. A profile that has never synced has nothing
// recorded, and this app reads the store rather than Jira when the dialog
// opens, so the honest thing is to offer something usable and say where it
// came from (issue #65 item 2).
const NO_PROJECT_TYPES = "These are TAM's own types. A sync reads the ones this project has.";

// TypeOption is one entry in the Type select: the value a draft carries and
// the name the reader sees, which is the project's own word for the type.
interface TypeOption {
  value: DraftType;
  label: string;
}

// offeredTypes is what the Type select lists: the project's own types when a
// sync has recorded them, minus the sub-task levels, since a sub-task is
// drafted from the issue it belongs to and never chosen here. A type TAM
// maps onto one of its own carries that logical type, so the grid chip, the
// filter bar and the epic tree go on working; a type TAM has no concept of
// carries the project's own name, which the Jira backend accepts because
// the project's type list has it.
function offeredTypes(types: ProjectType[] | undefined): TypeOption[] {
  const own = (types ?? []).filter((t) => !t.subtask);
  if (own.length === 0) {
    return ISSUE_TYPES.filter((t) => CREATABLE.includes(t.id)).map((t) => ({ value: t.id, label: t.label }));
  }
  return own.map((t) => ({ value: t.logical || t.name, label: t.name }));
}

// EPIC_SUMMARY_MAX keeps a long epic summary from stretching the select, the
// same cut EditableFields makes.
const EPIC_SUMMARY_MAX = 48;

function epicOptionLabel(key: string, summary: string): string {
  const plain = toPlainText(summary, "summary");
  const cut = plain.length > EPIC_SUMMARY_MAX ? `${plain.slice(0, EPIC_SUMMARY_MAX)}…` : plain;
  return `${key} ${cut}`;
}

function typeLabel(type: DraftType, offered: TypeOption[]): string {
  return offered.find((o) => o.value === type)?.label
    ?? ISSUE_TYPES.find((t) => t.id === type)?.label
    ?? type;
}

// hasParentPicker says whether the type chooses its own parent. A sub-task
// is always drafted from the issue it belongs to, so it never picks one; an
// epic has no parent at all.
function hasParentPicker(type: DraftType): boolean {
  return type !== "epic" && type !== "subtask";
}

// hasSprintPicker says whether the type can belong to a sprint at all. An
// epic cannot: it is not a card a board carries, and Jira has no sprint
// field on it. A sub-task cannot either: it has no sprint of its own in
// Jira, it follows its parent's, and the Agile move endpoint refuses one
// aimed at it.
function hasSprintPicker(type: DraftType): boolean {
  return type !== "epic" && type !== "subtask";
}

// hasPoints says whether a type carries story points. An epic is measured by
// the sum of its children and a requirement is not estimated at all, so
// neither shows the field, and neither sends a value.
function hasPoints(type: DraftType): boolean {
  return type !== "requirement" && type !== "epic";
}

// NewIssueModal drafts one issue. Nothing it creates exists in Jira: it
// writes a TAM-NEW-n row into the journal, and Commit is what pushes it. The
// dialog says so in its subtitle rather than only in a footnote, because that
// is the one thing about this app a new user has to understand, and it used to
// be the line the error message replaced.
export function NewIssueModal({
  onClose,
  onCreated,
  initialType = "task",
  lockType = false,
  parentKey: fixedParent = "",
  parentSummary = "",
  initialEpic = "",
}: Props) {
  const { activeId, activeProfile } = useProfile<Profile, Settings>();
  const { confirm } = useConfirm();
  const qc = useQueryClient();
  const [chosen, setChosen] = useState<DraftType>(initialType);
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  // The syntax picked for this draft's description, starting at "auto" the
  // way a fresh RichTextField always does; there is no issue key yet for
  // this to be remembered against, unlike EditableFields' module map.
  const [descriptionFormat, setDescriptionFormat] = useState<RichFormat | "auto">("auto");
  const [priority, setPriority] = useState("");
  const [labels, setLabels] = useState("");
  // Catalog ids in the journal's comma form, as the issue panel keeps them.
  const [catalog, setCatalog] = useState<Record<CatalogFieldName, string>>({ components: "", fixVersions: "" });
  const [assignee, setAssignee] = useState("");
  const [points, setPoints] = useState("");
  const [parentKey, setParentKey] = useState(fixedParent || initialEpic);
  // "" is the backlog, a destination and not an absence, the same default
  // MoveIssueToSprint's own picker opens on.
  const [sprintId, setSprintId] = useState("");
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  // The control the last validation failure belongs to, so the message is
  // anchored to a field instead of only sitting in the footer.
  const [invalidField, setInvalidField] = useState("");
  const [saving, setSaving] = useState(false);
  // Which project the draft is for. "" is the profile's own, which is what a
  // profile with one project always means. A sub-task goes where its parent
  // is, so only a draft with no parent asks (#699).
  const profileProjects = useProfileProjects(activeId).data ?? [];
  const [pickedProject, setPickedProject] = useState("");
  const parentProject = profileProjects.includes(projectOf(parentKey ?? "")) ? projectOf(parentKey ?? "") : "";
  const project = parentProject || pickedProject;
  const projectTypes = useProjectTypes(activeId, project);
  const offered = offeredTypes(projectTypes.data);
  // fromProject says the list above is the project's own rather than TAM's
  // fixed one, which is what the note under the select turns on.
  const fromProject = (projectTypes.data ?? []).length > 0;
  // The type the form is on. A locked type is the caller's statement and is
  // never overruled. Otherwise a chosen type this project does not offer
  // falls back to the first it does, so the select is never sitting on a
  // value it cannot show: the list arrives after the first render, and on a
  // project whose types are all its own, "task" is not among them.
  const type: DraftType = lockType || offered.some((o) => o.value === chosen)
    ? chosen
    : offered[0]?.value ?? chosen;
  const meta = useCreateFields(activeId, type, project);
  const epics = useEpics(activeId);
  const openSprints = useOpenSprints(activeId);
  const subtaskType = useSubtaskType(activeId);
  const { required: requiredSpecs, optional: optionalSpecs } = splitMetaFields(meta.data?.fields ?? []);
  const specs = [...requiredSpecs, ...optionalSpecs];
  // False only once the read has landed and said so: a read still in flight
  // has nothing to explain yet, and a failed one has its own message.
  const screenUnknown = meta.isSuccess && !meta.data.screenKnown;
  // More fields opens only on request, or on a validation failure inside it,
  // so the dialog stays as short as the fields Jira insists on.
  const [moreOpen, setMoreOpen] = useState(false);
  const summaryRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Modal focuses the first focusable node, which is its close button; this
  // runs after it (a parent's effect runs after its child's) and moves focus
  // to the field the user actually came here to fill.
  useEffect(() => {
    summaryRef.current?.focus();
  }, []);

  // pendingFocusRef is the one-shot half of F12's fix. invalidField stays
  // set for as long as a field is showing an error, so an effect keyed only
  // on [invalidField, moreOpen] would refire on every later moreOpen change
  // and steal focus back from whatever the user just clicked, including the
  // More fields toggle itself. Setting this ref is what a failure asks for;
  // clearing it the moment the effect below acts on it is what stops that
  // request from being replayed by an unrelated toggle.
  const pendingFocusRef = useRef<string | null>(null);

  // A failure inside the collapsed More fields section opens it first
  // (invalidField and moreOpen land in the same render), so the field this
  // effect looks for is already mounted by the time it runs: focusing here,
  // after commit, is what keeps it from reaching for a node that render
  // has not drawn yet (F12).
  useEffect(() => {
    const field = pendingFocusRef.current;
    if (!field) return;
    pendingFocusRef.current = null;
    formRef.current?.querySelector<HTMLElement>(`#${field}`)?.focus();
  }, [invalidField, moreOpen]);

  const dirty =
    summary !== "" ||
    description !== "" ||
    priority !== "" ||
    labels !== "" ||
    catalog.components !== "" ||
    catalog.fixVersions !== "" ||
    assignee !== "" ||
    points !== "" ||
    Object.values(extra).some((v) => v !== "");

  // Escape, Cancel, and the overlay all land here, so typed work is never
  // thrown away without being asked about.
  async function requestClose() {
    if (!dirty) {
      onClose();
      return;
    }
    const ok = await confirm({
      title: "Discard this draft?",
      message: "What you have typed here has not been saved. Nothing reaches Jira either way.",
      confirmLabel: "Discard",
      danger: true,
    });
    if (ok) onClose();
  }

  // Changing the type changes which fields Jira requires and which of the
  // form's own apply, so everything type-specific is cleared rather than
  // silently carried into a shape it no longer fits.
  function changeType(next: DraftType) {
    setChosen(next);
    setExtra({});
    setError("");
    setInvalidField("");
    setMoreOpen(false);
    if (!hasPoints(next)) setPoints("");
    if (next === "epic") {
      setParentKey("");
      setSprintId("");
    }
  }

  // Focus itself is not done here: the field this names may still be behind
  // a collapsed More fields section, not yet mounted. The effect above does
  // the focusing, once render has caught up with invalidField and moreOpen;
  // pendingFocusRef is what tells it this call, specifically, is still owed
  // one, so a later unrelated moreOpen toggle does not refocus the field.
  function fail(message: string, field: string) {
    setError(message);
    setInvalidField(field);
    pendingFocusRef.current = field;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    // disabled={} stops a click and an implicit Enter, but not a programmatic
    // submit, so the in-flight guard is here too.
    if (saving || meta.isPending) return;
    if (summary.trim() === "") {
      fail("Summary cannot be empty.", "new-summary");
      return;
    }
    if (points.trim() !== "" && Number.isNaN(Number(points.trim()))) {
      fail("Story points must be a number.", "new-points");
      return;
    }
    // The form draws these two itself, so create-meta's word on whether the
    // screen requires them is checked here rather than under More fields.
    for (const f of CATALOG_FIELDS) {
      if (catalog[f.id] === "" && (meta.data?.fields ?? []).some((s) => s.id === f.id && s.required)) {
        fail(`${f.label} is required.`, `new-${f.id}`);
        return;
      }
    }
    for (const s of specs) {
      const v = (extra[s.id] ?? "").trim();
      if (s.required && !v) {
        fail(`${s.name} is required.`, `meta-${s.id}`);
        return;
      }
      // Jira's own number fields get the same check the built-in story points
      // field gets; inputMode is a keyboard hint, not validation.
      if (v !== "" && s.type === "number" && Number.isNaN(Number(v))) {
        if (!s.required) setMoreOpen(true);
        fail(`${s.name} must be a number.`, `meta-${s.id}`);
        return;
      }
    }
    // The name travels with the id: Task 1's create path reads the draft's
    // JSON, and the sprint's name is what the Backlog and the detail panel
    // show before Commit, before there is anything cached to look it up in.
    const chosenSprintName = openSprints.data?.find((s) => String(s.id) === sprintId)?.name ?? "";
    const draft: IssueDraft = {
      type,
      summary: summary.trim(),
      description,
      priority,
      labels: labels.split(",").map((l) => l.trim()).filter(Boolean),
      assignee,
      storyPoints: !hasPoints(type) || points.trim() === "" ? null : Number(points.trim()),
      parentKey: type === "epic" ? "" : parentKey,
      sprintId: type === "epic" ? "" : sprintId,
      sprintName: type === "epic" ? "" : chosenSprintName,
      extra: Object.fromEntries(Object.entries(extra).filter(([, v]) => v.trim() !== "")),
      // The ids this dialog offered, so Commit can leave out any extra the
      // create screen did not carry without asking Jira again. A failed read
      // offered nothing, which is what an empty list says.
      screenFields: meta.isSuccess ? specs.map((s) => s.id) : [],
      project: project || undefined,
      components: parseIds(catalog.components),
      fixVersions: parseIds(catalog.fixVersions),
    };
    setError("");
    setInvalidField("");
    setSaving(true);
    try {
      const key = await call(() => CreateIssue(activeId, draft));
      invalidateWrites(qc, activeId);
      // Creating used to close in silence, so the only evidence was a row the
      // active filters might hide. Naming the placeholder key also teaches the
      // TAM-NEW-n model at the one moment it means something.
      announce(`${typeLabel(type, offered)} drafted as ${key}. Commit creates it in Jira.`);
      onCreated(key);
      onClose();
    } catch (err) {
      setError(errMsg(err));
      setInvalidField("");
    } finally {
      setSaving(false);
    }
  }

  const checking = meta.isPending;
  const parentEpics = epics.data ?? [];
  const sprintChoices = openSprints.data ?? [];
  // The board suffix disambiguates two sprints named alike the same way the
  // detail panel's own Sprint field does; a repeated name here is two
  // genuinely different sprints now that OpenSprints folds one sprint id to
  // one row.
  const sprintDupIds = duplicateNameIds(sprintChoices);

  // Both the required and the More fields lists draw the same control, wired
  // the same way, so one place owns that wiring instead of two identical
  // MetaField calls drifting apart under a later edit.
  function renderMetaField(s: FieldSpec) {
    return (
      <MetaField
        key={s.id}
        spec={s}
        value={extra[s.id] ?? ""}
        invalid={invalidField === `meta-${s.id}`}
        onChange={(v) => setExtra((cur) => ({ ...cur, [s.id]: v }))}
      />
    );
  }

  return (
    <Modal
      onClose={() => void requestClose()}
      className="modal pending-modal new-issue-modal"
      labelledBy="new-issue-title"
      closeOnOverlayClick={false}
    >
      <div className="pending-head">
        <div className="new-issue-title">
          <h2 id="new-issue-title">
            New {type === "subtask" ? (subtaskType.data || "sub-task").toLowerCase() : typeLabel(type, offered).toLowerCase()}
          </h2>
          {/* The one thing a new user has to understand, at full strength and
              in a slot no error message can take. */}
          <p className="muted small">
            Drafted locally{activeProfile ? ` in ${activeProfile.projectKey}` : ""}. Commit creates it in Jira.
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => void requestClose()} title="Close" aria-label="Close">
          ✕
        </button>
      </div>

      <form id="new-issue-form" ref={formRef} className="bulk-body edit-form" onSubmit={(e) => void onSubmit(e)}>
        {!parentProject && <ProjectField profileId={activeId} id="new-project" value={pickedProject} onChange={(k) => { setPickedProject(k); setCatalog({ components: "", fixVersions: "" }); }} />}
        {!lockType && (
          // A real label rather than a wrapping one, so the note under the
          // select does not become part of the field's label text.
          <div className="edit-row">
            <label className="muted small" htmlFor="new-type">Type</label>
            <span className="edit-cell">
              <select id="new-type" className="detail-input" value={type} onChange={(e) => changeType(e.target.value)}>
                {offered.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              {!fromProject && <span className="muted small">{NO_PROJECT_TYPES}</span>}
            </span>
          </div>
        )}
        {type === "subtask" && (
          <div className="edit-row">
            <span className="muted small">Parent</span>
            {/* Stated, not chosen: the issue this was opened from is the
                parent, and it is what the draft carries to Jira's own
                parent field. Naming it here is what makes the link the
                user is about to create visible before they create it. */}
            <span className="new-issue-parent">
              {fixedParent || "none"}
              {parentSummary && <span className="muted small"> {toPlainText(parentSummary, "summary")}</span>}
            </span>
          </div>
        )}
        <label className="edit-row" htmlFor="new-summary">
          <span className="muted small">
            Summary<span className="field-required" aria-hidden="true"> *</span>
          </span>
          <input
            id="new-summary"
            ref={summaryRef}
            className="detail-input"
            type="text"
            aria-required
            aria-invalid={invalidField === "new-summary" || undefined}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
        </label>
        {hasParentPicker(type) && (
          <label className="edit-row" htmlFor="new-parent">
            <span className="muted small">Epic</span>
            {/* Gated on isLoading, not isFetching, the same way the detail
                panel's picker is: a background refetch should not blank the
                control mid-edit. */}
            <select
              id="new-parent"
              className="detail-input"
              disabled={epics.isLoading}
              value={parentKey}
              onChange={(e) => setParentKey(e.target.value)}
            >
              <option value="">{epics.isLoading ? "(loading)" : "(none)"}</option>
              {parentEpics.map((epic) => (
                <option key={epic.key} value={epic.key}>{epicOptionLabel(epic.key, epic.summary)}</option>
              ))}
            </select>
          </label>
        )}
        {hasSprintPicker(type) && (
          <label className="edit-row" htmlFor="new-sprint">
            <span className="muted small">Sprint</span>
            {/* Gated on isLoading, not isFetching, the same way the Epic
                picker above is: a background refetch should not blank the
                control mid-edit. */}
            <select
              id="new-sprint"
              className="detail-input"
              disabled={openSprints.isLoading}
              value={sprintId}
              onChange={(e) => setSprintId(e.target.value)}
            >
              <option value="">{openSprints.isLoading ? "(loading)" : "The backlog"}</option>
              {sprintChoices.map((s) => (
                <option key={s.id} value={String(s.id)}>{sprintOptionLabel(s, sprintDupIds)}</option>
              ))}
            </select>
          </label>
        )}
        {/* A <label> here would wrap the tab buttons too and forward their
            clicks to the textarea instead of running them, so the label is
            its own element pointing at the textarea by id, the same shape
            EditableFields' description row uses. */}
        <div className="edit-row">
          <label className="muted small" htmlFor="new-description">Description</label>
          <RichTextField
            value={description}
            onChange={setDescription}
            format={descriptionFormat}
            onFormatChange={setDescriptionFormat}
            onOpenLink={BrowserOpenURL}
            projectKey={activeProfile?.projectKey}
            textarea={{ id: "new-description", className: "detail-input" }}
          />
        </div>
        <div className="edit-row">
          <label className="muted small" htmlFor="new-priority">Priority</label>
          <PriorityPicker
            profileId={activeId}
            id="new-priority"
            value={priority}
            onChange={setPriority}
            emptyLabel="Jira's default"
          />
        </div>
        <div className="edit-row">
          <label className="muted small" htmlFor="new-labels">Labels</label>
          <span className="edit-cell">
            <input id="new-labels" className="detail-input" type="text" value={labels} onChange={(e) => setLabels(e.target.value)} />
            <span className="muted small">A comma list.</span>
          </span>
        </div>
        {CATALOG_FIELDS.map((f) => (
          <div className="edit-row" key={f.id}>
            <label className="muted small" htmlFor={`new-${f.id}`}>{f.label}</label>
            <CatalogField
              profileId={activeId} issueKey="" project={project} field={f.id} id={`new-${f.id}`} label={f.label}
              value={catalog[f.id]} onChange={(v) => setCatalog((cur) => ({ ...cur, [f.id]: v }))} disabled={saving}
            />
          </div>
        ))}
        <div className="edit-row">
          <label className="muted small" htmlFor="new-assignee">Assignee</label>
          <AssigneePicker
            profileId={activeId}
            id="new-assignee"
            value={assignee}
            onChange={setAssignee}
          />
        </div>
        {hasPoints(type) && (
          <label className="edit-row" htmlFor="new-points">
            <span className="muted small">Story points</span>
            <input
              id="new-points"
              className="detail-input"
              type="text"
              inputMode="decimal"
              aria-invalid={invalidField === "new-points" || undefined}
              value={points}
              onChange={(e) => setPoints(e.target.value)}
            />
          </label>
        )}

        {/* Rendered only when it has something in it: an unconditional
            wrapper drew its border-top above the buttons, attached to
            nothing, on every type that needs no extra fields. */}
        {(meta.isError || checking || specs.length > 0 || screenUnknown) && (
          <div className="meta-fields">
            {meta.isError ? (
              /* Not "Jira validates the rest on Commit" any more: a field
                 nothing can confirm is on the create screen is left out of
                 the payload, so a failed read costs the extra fields
                 outright. The reason comes along because a 403 and a 404
                 are different problems and only the user can see which. */
              <p className="muted small">
                Jira&apos;s create fields could not be read ({meta.error.message}). TAM cannot offer the extra fields
                this issue type has, so a create will carry only the fields above.
              </p>
            ) : checking ? (
              <p className="muted small" role="status">Checking which fields Jira requires.</p>
            ) : (
              <>
                {/* Otherwise More fields is short or absent for no visible
                    reason on an instance whose create metadata only comes
                    from the classic call. */}
                {screenUnknown && (
                  <p className="muted small">
                    This Jira version does not report which fields are on the create screen, so only required ones are offered.
                  </p>
                )}
                {requiredSpecs.length > 0 && (
                  <>
                    <p className="muted small">Jira requires these for a {typeLabel(type, offered).toLowerCase()}:</p>
                    {requiredSpecs.map(renderMetaField)}
                  </>
                )}
                {optionalSpecs.length > 0 && (
                  <div className="meta-more">
                    <button
                      type="button"
                      className="btn btn-ghost meta-more-toggle"
                      aria-expanded={moreOpen}
                      aria-controls="new-issue-more-fields"
                      onClick={() => setMoreOpen((open) => !open)}
                    >
                      <span aria-hidden="true">{moreOpen ? "▾" : "▸"}</span> More fields ({optionalSpecs.length})
                    </button>
                    {moreOpen && (
                      <div id="new-issue-more-fields" className="meta-fields-optional">
                        {optionalSpecs.map(renderMetaField)}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </form>

      <div className="pending-actions">
        {/* The error never replaces the standing hint now; both have a slot. */}
        <span className="new-issue-status">
          {error && (
            <span className="error-text small" role="alert">{error}</span>
          )}
        </span>
        <span className="pending-footer-buttons">
          <button type="button" className="btn" onClick={() => void requestClose()} disabled={saving}>
            Cancel
          </button>
          {/* Submitting before the required fields are known would skip them
              entirely and surface the failure as a Jira 400 at Commit, so the
              button waits. A failed read is different: drafting anyway is the
              intended degrade. */}
          <button type="submit" form="new-issue-form" className="btn btn-primary" disabled={saving || checking}>
            {saving ? "Creating" : checking ? "Checking Jira" : "Create draft"}
          </button>
        </span>
      </div>
    </Modal>
  );
}
