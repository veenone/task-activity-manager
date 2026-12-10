// Bulk add and its presets: many drafts in one call, and the profile's saved texts.

import * as App from "../../wailsjs/go/main/App";
import { bulkissues } from "../../wailsjs/go/models";

export interface BulkBatchItem {
  type: string;
  summary: string;
  parent: number;
}

export interface BulkBatch {
  epic: string;
  priority: string;
  labels: string[];
  sprintId: string;
  sprintName: string;
  items: BulkBatchItem[];
}

export interface TaskPreset {
  name: string;
  text: string;
}

// CreateIssuesBulk drafts the whole batch or none of it and answers with the
// temporary keys in order. project is "" for the profile's own.
export const CreateIssuesBulk = (profileId: string, project: string, batch: BulkBatch): Promise<string[]> =>
  App.CreateIssuesBulk(profileId, project, bulkissues.Batch.createFrom(batch));
export const ListTaskPresets: (profileId: string) => Promise<TaskPreset[]> = App.ListTaskPresets;
export const SaveTaskPreset: (profileId: string, name: string, text: string) => Promise<TaskPreset[]> = App.SaveTaskPreset;
export const DeleteTaskPreset: (profileId: string, name: string) => Promise<TaskPreset[]> = App.DeleteTaskPreset;
// The projects the profile covers, its own first. One entry means the
// dialogs draw no project control.
export const GetProfileProjects: (profileId: string) => Promise<string[]> = App.GetProfileProjects;
