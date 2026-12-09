// Review series (#697 Phase 3): templates that review sessions are started from.

import {
  ListReviewSeries as listBinding,
  GetReviewSeries as getBinding,
  CreateReviewSeries as createBinding,
  UpdateReviewSeries as updateBinding,
  StartReviewFromSeries as startBinding,
} from "../../wailsjs/go/main/App";
import { reviewsession } from "../../wailsjs/go/models";
import type { ReviewRefusal, ReviewSession } from "./reviews";

export { DeleteReviewSeries } from "../../wailsjs/go/main/App";

// SeriesSession is one session of a series with its decisions counted.
export interface SeriesSession {
  id: string;
  title: string;
  state: string;
  createdAt: string;
  closedAt: string;
  items: number;
  approved: number;
  rework: number;
  deferred: number;
  undecided: number;
}

// ReviewSeries mirrors reviewsession.Series. filter is a JSON browse query,
// the tests a session starts with.
export interface ReviewSeries {
  id: string;
  title: string;
  cadence: string;
  filter: string;
  facilitator: string;
  participants: string;
  eligibleStatuses: string[];
  targetPlan: string;
  approveStatus: string;
  approveLabels: string[];
  approveFixVersions: string[];
  reworkStatus: string;
  reworkLabel: string;
  createdAt: string;
  updatedAt: string;
  sessionCount: number;
  sessions: SeriesSession[];
}

export interface SeriesStart {
  session: ReviewSession;
  refused: ReviewRefusal[];
}

export const emptySeries: ReviewSeries = {
  id: "",
  title: "",
  cadence: "",
  filter: "{}",
  facilitator: "",
  participants: "",
  eligibleStatuses: [],
  targetPlan: "",
  approveStatus: "",
  approveLabels: [],
  approveFixVersions: [],
  reworkStatus: "",
  reworkLabel: "",
  createdAt: "",
  updatedAt: "",
  sessionCount: 0,
  sessions: [],
};

export function ListReviewSeries(profileId: string): Promise<ReviewSeries[]> {
  return listBinding(profileId) as unknown as Promise<ReviewSeries[]>;
}

export function GetReviewSeries(profileId: string, id: string): Promise<ReviewSeries> {
  return getBinding(profileId, id) as unknown as Promise<ReviewSeries>;
}

export function CreateReviewSeries(profileId: string, s: ReviewSeries): Promise<ReviewSeries> {
  return createBinding(profileId, reviewsession.Series.createFrom(s)) as unknown as Promise<ReviewSeries>;
}

export function UpdateReviewSeries(profileId: string, s: ReviewSeries): Promise<void> {
  return updateBinding(profileId, reviewsession.Series.createFrom(s));
}

export function StartReviewFromSeries(profileId: string, seriesId: string, title: string): Promise<SeriesStart> {
  return startBinding(profileId, seriesId, title) as unknown as Promise<SeriesStart>;
}
