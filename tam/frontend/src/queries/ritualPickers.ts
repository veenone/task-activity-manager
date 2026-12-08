import { useMemo, useState } from "react";
import { errMsg } from "@agile-suite/core";
import { useBoardSprints, useBoards } from "./boards";

// useRitualPickers is the Rituals view's board and sprint pickers, read from
// the board cache through the same queries the Boards view uses, so a sync
// that brings a board or a sprint reaches them (#689). A pick survives a
// refetch while the list still holds it; otherwise the first scrum board and
// the board's active sprint (or its first) stand in, which is also what the
// view opens on. A draft sprint gets no ritual pages until Commit creates it,
// so it is not offered.
export function useRitualPickers(profileId: string) {
  const boardsQuery = useBoards(profileId);
  const boards = useMemo(
    () => (boardsQuery.data ? boardsQuery.data.filter((b) => b.type === "scrum") : boardsQuery.isError ? [] : null),
    [boardsQuery.data, boardsQuery.isError],
  );
  const [pickedBoard, setBoardId] = useState(0);
  const boardId = boards?.some((b) => b.id === pickedBoard) ? pickedBoard : boards?.[0]?.id ?? 0;

  const sprintsQuery = useBoardSprints(profileId, boardId);
  const sprints = useMemo(() => (sprintsQuery.data ?? []).filter((s) => !s.draft), [sprintsQuery.data]);
  const [pickedSprint, setSprintId] = useState(0);
  const sprintId = sprints.some((s) => s.id === pickedSprint)
    ? pickedSprint
    : sprints.find((s) => s.state === "active")?.id ?? sprints[0]?.id ?? 0;

  const failed = boardsQuery.error ?? sprintsQuery.error;
  return {
    boards,
    boardId,
    setBoardId,
    sprints,
    // The board whose sprint list has loaded, so an empty list reads as "no
    // sprints" only once it is an answer rather than the wait for one.
    sprintsFor: sprintsQuery.isSuccess ? boardId : 0,
    sprintId,
    setSprintId,
    loadError: failed ? errMsg(failed) : "",
  };
}
