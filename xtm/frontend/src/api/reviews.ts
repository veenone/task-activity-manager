// Review sessions (#697): scope tests, walk through them, decide, close.

import {
  ListReviewSessions as listBinding,
  GetReviewSession as getBinding,
  ReviewSessionDefaults as defaultsBinding,
  CreateReviewSession as createBinding,
  UpdateReviewSession as updateBinding,
  AddTestsToReviewSession as addBinding,
  DecideReviewItem as decideBinding,
  CloseReviewSession as closeBinding,
  PublishReviewSession as publishBinding,
  PublishReviewIndex as publishIndexBinding,
} from "../../wailsjs/go/main/App";
import { reviewsession } from "../../wailsjs/go/models";

export {
  DeleteReviewSession,
  RemoveTestFromReviewSession,
  StartReviewSession,
  ExportReviewSessions,
  ConfluenceSettings,
  SetConfluenceSettings,
} from "../../wailsjs/go/main/App";

// Decision on a review item; "" is undecided, which closes like defer.
export type ReviewDecisionKind = "" | "approve" | "rework" | "defer";

// ReviewItem mirrors reviewsession.Item. summary and status are a snapshot
// from when the test was scoped.
export interface ReviewItem {
  testKey: string;
  rank: number;
  summary: string;
  status: string;
  decision: ReviewDecisionKind;
  targetStatus: string;
  labels: string[];
  fixVersions: string[];
  remarks: string;
  decidedAt: string;
  appliedAt: string;
  applyError: string;
}

// ReviewSession mirrors reviewsession.Session. items is empty in a list.
export interface ReviewSession {
  id: string;
  title: string;
  state: "draft" | "running" | "closed" | "";
  facilitator: string;
  participants: string;
  eligibleStatuses: string[];
  targetPlan: string;
  approveStatus: string;
  approveLabels: string[];
  approveFixVersions: string[];
  reworkStatus: string;
  reworkLabel: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  closedAt: string;
  // The Confluence page a closed session was published to, or "".
  confluencePageId: string;
  // The series the session was started from, or "".
  seriesId: string;
  itemCount: number;
  decidedCount: number;
  items: ReviewItem[];
}

// ReviewDecision is what the run view sends. A null list or an empty target
// status takes the session's default for the decision.
export interface ReviewDecision {
  decision: ReviewDecisionKind;
  targetStatus: string;
  labels: string[] | null;
  fixVersions: string[] | null;
  remarks: string;
}

export interface ReviewRefusal {
  key: string;
  reason: string;
}

export interface ReviewAddResult {
  added: string[];
  refused: ReviewRefusal[];
}

export interface ReviewCloseResult {
  applied: string[];
  skipped: ReviewRefusal[];
}

// PublishOutcome mirrors confluence.Outcome: a publish that wrote pageId, or
// one that stopped at ask and wrote nothing.
export interface PublishOutcome {
  title: string;
  pageId: string;
  ask: string;
}

export function PublishReviewSession(profileId: string, id: string, confirmed: boolean): Promise<PublishOutcome> {
  return publishBinding(profileId, id, confirmed);
}

export function PublishReviewIndex(profileId: string, title: string, ids: string[], confirmed: boolean): Promise<PublishOutcome> {
  return publishIndexBinding(profileId, title, ids, confirmed);
}

export function ListReviewSessions(profileId: string): Promise<ReviewSession[]> {
  return listBinding(profileId) as unknown as Promise<ReviewSession[]>;
}

export function GetReviewSession(profileId: string, id: string): Promise<ReviewSession> {
  return getBinding(profileId, id) as unknown as Promise<ReviewSession>;
}

export function ReviewSessionDefaults(profileId: string): Promise<ReviewSession> {
  return defaultsBinding(profileId) as unknown as Promise<ReviewSession>;
}

export function CreateReviewSession(profileId: string, s: ReviewSession): Promise<ReviewSession> {
  return createBinding(profileId, reviewsession.Session.createFrom(s)) as unknown as Promise<ReviewSession>;
}

export function UpdateReviewSession(profileId: string, s: ReviewSession): Promise<void> {
  return updateBinding(profileId, reviewsession.Session.createFrom(s));
}

export function AddTestsToReviewSession(profileId: string, id: string, keys: string[]): Promise<ReviewAddResult> {
  return addBinding(profileId, id, keys) as unknown as Promise<ReviewAddResult>;
}

export function DecideReviewItem(
  profileId: string,
  id: string,
  key: string,
  d: ReviewDecision,
): Promise<ReviewItem> {
  return decideBinding(profileId, id, key, reviewsession.Decision.createFrom(d)) as unknown as Promise<ReviewItem>;
}

export function CloseReviewSession(profileId: string, id: string): Promise<ReviewCloseResult> {
  return closeBinding(profileId, id) as unknown as Promise<ReviewCloseResult>;
}

// emptySession is a new session's starting shape before defaults load.
export const emptySession: ReviewSession = {
  id: "",
  title: "",
  state: "",
  facilitator: "",
  participants: "",
  eligibleStatuses: [],
  targetPlan: "",
  approveStatus: "",
  approveLabels: [],
  approveFixVersions: [],
  reworkStatus: "",
  reworkLabel: "",
  notes: "",
  createdAt: "",
  updatedAt: "",
  closedAt: "",
  confluencePageId: "",
  seriesId: "",
  itemCount: 0,
  decidedCount: 0,
  items: [],
};
