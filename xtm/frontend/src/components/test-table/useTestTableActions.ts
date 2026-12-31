import { ListMatchingKeys, ExportTests, ExportAllureTests, ExportImportTemplateFromTests, CreateSavedView, DeleteSavedView, errMsg } from "../../api";
import type { TestQuery } from "../../api";
import type { SortCol } from "./columns";
import type { TestTableProps, TestTableState } from "./useTestTableState";

// useTestTableActions is what the grid does beyond its own state: save, apply
// and delete a saved view, export the filtered tests, write them as an import
// template, and select every test matching the filter.
export function useTestTableActions(s: TestTableState, p: TestTableProps) {
  const { profileId, selectedSet, onSelectAllMatching, prompt, notice, search, setSearch, debouncedSearch, status, setStatus, execType, setExecType, review, setReview, sortBy, setSortBy, desc, setDesc, setError, selectingAll, setSelectingAll, setSelectAllError, savedViews, setSavedViews, activeView, setActiveView } = s;
  const { folderId, containerKey, component } = p;

  async function saveView() {
    const name = await prompt({
      title: "Save current filter as",
      placeholder: "View name",
      submitLabel: "Save",
    });
    if (!name || !name.trim()) return;
    const query = JSON.stringify({ search, status, execType, review, sortBy, desc });
    setError("");
    try {
      const v = await CreateSavedView(profileId, name.trim(), query);
      setSavedViews((prev) => [v, ...prev]);
      setActiveView(v.id);
    } catch (e) {
      setError(errMsg(e));
    }
  }

  function applyView(id: string) {
    setActiveView(id);
    if (!id) return;
    const v = savedViews.find((x) => x.id === id);
    if (!v) return;
    try {
      const q = JSON.parse(v.query) as Partial<{
        search: string;
        status: string;
        execType: string;
        review: string;
        sortBy: SortCol;
        desc: boolean;
      }>;
      setSearch(q.search ?? "");
      setStatus(q.status ?? "");
      setExecType(q.execType ?? "");
      setReview(q.review ?? "");
      setSortBy(q.sortBy ?? "key");
      setDesc(q.desc ?? false);
    } catch {
      // Ignore a malformed saved query rather than break the grid.
    }
  }

  async function deleteActiveView() {
    if (!activeView) return;
    setError("");
    try {
      await DeleteSavedView(profileId, activeView);
      setSavedViews((prev) => prev.filter((v) => v.id !== activeView));
      setActiveView("");
    } catch (e) {
      setError(errMsg(e));
    }
  }

  // filterQuery is the grid's filter with no paging: every matching test.
  function filterQuery(): TestQuery {
    return {
      search: debouncedSearch,
      status: status.trim(),
      folderId,
      containerKey,
      component,
      execType,
      review,
      sortBy,
      desc,
      limit: 0,
      offset: 0,
    };
  }

  async function exportTests() {
    try {
      const path = await ExportTests(profileId, filterQuery());
      if (path) await notice({ title: "Tests exported", message: path });
    } catch (e) {
      await notice({ title: "Export failed", message: errMsg(e), tone: "error" });
    }
  }

  // exportImportTemplate writes the checked tests, or every filtered test when
  // none are checked, with keys and steps in the import layout (#658).
  async function exportImportTemplate() {
    try {
      const path = await ExportImportTemplateFromTests(profileId, filterQuery(), [...selectedSet]);
      if (path) await notice({ title: "Import template saved", message: path });
    } catch (e) {
      await notice({ title: "Template export failed", message: errMsg(e), tone: "error" });
    }
  }

  // exportForAllure writes the tests that came from allure-code back in its
  // layout, with their Jira keys, and says what is in the file (#787).
  async function exportForAllure() {
    try {
      const r = await ExportAllureTests(profileId, filterQuery(), [...selectedSet]);
      if (!r.path) return;
      const parts = [`Tests: ${r.tests}`, `changed in XTM since the import: ${r.changed}`];
      if (r.pending) parts.push(`without a Jira key until you commit them: ${r.pending}`);
      if (r.left) parts.push(`checked but left out, not from allure-code: ${r.left}`);
      await notice({ title: "Exported for allure-code", message: `${r.path}\n\n${parts.join("; ")}.` });
    } catch (e) {
      await notice({ title: "Export for allure-code failed", message: errMsg(e), tone: "error" });
    }
  }

  async function selectAllMatching() {
    if (selectingAll) return;
    setSelectingAll(true);
    setSelectAllError("");
    try {
      const keys = await ListMatchingKeys(profileId, filterQuery());
      onSelectAllMatching(keys);
    } catch (e) {
      setSelectAllError(errMsg(e));
    } finally {
      setSelectingAll(false);
    }
  }

  return { saveView, applyView, deleteActiveView, exportTests, exportForAllure, exportImportTemplate, selectAllMatching };
}

export type TestTableActions = ReturnType<typeof useTestTableActions>;
