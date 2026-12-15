export namespace backend {
	
	export class Attachment {
	    id: string;
	    name: string;
	    author: string;
	    authorName: string;
	    created: string;
	    size: number;
	    mimeType: string;
	    path: string;
	    pending: boolean;
	    pendingId: number;
	
	    static createFrom(source: any = {}) {
	        return new Attachment(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.author = source["author"];
	        this.authorName = source["authorName"];
	        this.created = source["created"];
	        this.size = source["size"];
	        this.mimeType = source["mimeType"];
	        this.path = source["path"];
	        this.pending = source["pending"];
	        this.pendingId = source["pendingId"];
	    }
	}
	export class Comment {
	    id: string;
	    author: string;
	    authorName: string;
	    created: string;
	    updated: string;
	    body: string;
	    restriction: string;
	
	    static createFrom(source: any = {}) {
	        return new Comment(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.author = source["author"];
	        this.authorName = source["authorName"];
	        this.created = source["created"];
	        this.updated = source["updated"];
	        this.body = source["body"];
	        this.restriction = source["restriction"];
	    }
	}
	export class Component {
	    id: number;
	    project: string;
	    name: string;
	    description: string;
	    leadName: string;
	    leadDisplayName: string;
	    assigneeType: string;
	    draft: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Component(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.project = source["project"];
	        this.name = source["name"];
	        this.description = source["description"];
	        this.leadName = source["leadName"];
	        this.leadDisplayName = source["leadDisplayName"];
	        this.assigneeType = source["assigneeType"];
	        this.draft = source["draft"];
	    }
	}
	export class CreateAttempt {
	    at: string;
	    summary: string;
	    type: string;
	
	    static createFrom(source: any = {}) {
	        return new CreateAttempt(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.at = source["at"];
	        this.summary = source["summary"];
	        this.type = source["type"];
	    }
	}
	export class FieldOption {
	    id: string;
	    value: string;
	
	    static createFrom(source: any = {}) {
	        return new FieldOption(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.value = source["value"];
	    }
	}
	export class FieldSpec {
	    id: string;
	    name: string;
	    type: string;
	    required: boolean;
	    allowedValues: FieldOption[];
	
	    static createFrom(source: any = {}) {
	        return new FieldSpec(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.type = source["type"];
	        this.required = source["required"];
	        this.allowedValues = this.convertValues(source["allowedValues"], FieldOption);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class CreateFieldSet {
	    fields: FieldSpec[];
	    screenKnown: boolean;
	
	    static createFrom(source: any = {}) {
	        return new CreateFieldSet(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.fields = this.convertValues(source["fields"], FieldSpec);
	        this.screenKnown = source["screenKnown"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	export class Filter {
	    id: string;
	    name: string;
	    jql: string;
	    scope: string;
	
	    static createFrom(source: any = {}) {
	        return new Filter(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.jql = source["jql"];
	        this.scope = source["scope"];
	    }
	}
	export class Link {
	    id: string;
	    direction: string;
	    type: string;
	    key: string;
	    summary: string;
	    issueType: string;
	    status: string;
	    statusCategory: string;
	    pending: boolean;
	    pendingId: number;
	    removal: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Link(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.direction = source["direction"];
	        this.type = source["type"];
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.issueType = source["issueType"];
	        this.status = source["status"];
	        this.statusCategory = source["statusCategory"];
	        this.pending = source["pending"];
	        this.pendingId = source["pendingId"];
	        this.removal = source["removal"];
	    }
	}
	export class Issue {
	    key: string;
	    id: string;
	    project: string;
	    type: string;
	    summary: string;
	    status: string;
	    statusId: string;
	    statusCategory: string;
	    assignee: string;
	    assigneeName: string;
	    assigneeEmail: string;
	    reporter: string;
	    priority: string;
	    labels: string[];
	    components: number[];
	    fixVersions: number[];
	    sprintId: string;
	    sprintName: string;
	    parentKey: string;
	    storyPoints?: number;
	    rank: string;
	    created: string;
	    updated: string;
	    originalEstimateSeconds?: number;
	    remainingEstimateSeconds?: number;
	    timeSpentSeconds?: number;
	    aggregateEstimateSeconds?: number;
	    aggregateRemainingSeconds?: number;
	    aggregateTimeSpentSeconds?: number;
	    description?: string;
	    links?: Link[];
	    pending: boolean;
	    draft: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Issue(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.id = source["id"];
	        this.project = source["project"];
	        this.type = source["type"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.statusId = source["statusId"];
	        this.statusCategory = source["statusCategory"];
	        this.assignee = source["assignee"];
	        this.assigneeName = source["assigneeName"];
	        this.assigneeEmail = source["assigneeEmail"];
	        this.reporter = source["reporter"];
	        this.priority = source["priority"];
	        this.labels = source["labels"];
	        this.components = source["components"];
	        this.fixVersions = source["fixVersions"];
	        this.sprintId = source["sprintId"];
	        this.sprintName = source["sprintName"];
	        this.parentKey = source["parentKey"];
	        this.storyPoints = source["storyPoints"];
	        this.rank = source["rank"];
	        this.created = source["created"];
	        this.updated = source["updated"];
	        this.originalEstimateSeconds = source["originalEstimateSeconds"];
	        this.remainingEstimateSeconds = source["remainingEstimateSeconds"];
	        this.timeSpentSeconds = source["timeSpentSeconds"];
	        this.aggregateEstimateSeconds = source["aggregateEstimateSeconds"];
	        this.aggregateRemainingSeconds = source["aggregateRemainingSeconds"];
	        this.aggregateTimeSpentSeconds = source["aggregateTimeSpentSeconds"];
	        this.description = source["description"];
	        this.links = this.convertValues(source["links"], Link);
	        this.pending = source["pending"];
	        this.draft = source["draft"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class IssueDetail {
	    key: string;
	    description: string;
	    links: Link[];
	    fields: Record<string, any>;
	    comments: Comment[];
	    commentTotal: number;
	    commentsTruncated: boolean;
	    fetchedAt: string;
	
	    static createFrom(source: any = {}) {
	        return new IssueDetail(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.description = source["description"];
	        this.links = this.convertValues(source["links"], Link);
	        this.fields = source["fields"];
	        this.comments = this.convertValues(source["comments"], Comment);
	        this.commentTotal = source["commentTotal"];
	        this.commentsTruncated = source["commentsTruncated"];
	        this.fetchedAt = source["fetchedAt"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class IssueDraft {
	    project?: string;
	    type: string;
	    summary: string;
	    description: string;
	    priority: string;
	    labels: string[];
	    assignee: string;
	    storyPoints?: number;
	    components: number[];
	    fixVersions: number[];
	    parentKey: string;
	    statusId: string;
	    sprintId: string;
	    sprintName: string;
	    screenFields: string[];
	    extra: Record<string, string>;
	    lostCreate?: CreateAttempt;
	
	    static createFrom(source: any = {}) {
	        return new IssueDraft(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.project = source["project"];
	        this.type = source["type"];
	        this.summary = source["summary"];
	        this.description = source["description"];
	        this.priority = source["priority"];
	        this.labels = source["labels"];
	        this.assignee = source["assignee"];
	        this.storyPoints = source["storyPoints"];
	        this.components = source["components"];
	        this.fixVersions = source["fixVersions"];
	        this.parentKey = source["parentKey"];
	        this.statusId = source["statusId"];
	        this.sprintId = source["sprintId"];
	        this.sprintName = source["sprintName"];
	        this.screenFields = source["screenFields"];
	        this.extra = source["extra"];
	        this.lostCreate = this.convertValues(source["lostCreate"], CreateAttempt);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class IssueType {
	    id: string;
	    name: string;
	    subtask: boolean;
	    logical: string;
	
	    static createFrom(source: any = {}) {
	        return new IssueType(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.subtask = source["subtask"];
	        this.logical = source["logical"];
	    }
	}
	export class JiraDashboard {
	    id: string;
	    name: string;
	    url: string;
	
	    static createFrom(source: any = {}) {
	        return new JiraDashboard(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.url = source["url"];
	    }
	}
	
	export class LinkDraft {
	    type: string;
	    direction: string;
	    toKey: string;
	    toSummary: string;
	    toType: string;
	    removeId?: string;
	
	    static createFrom(source: any = {}) {
	        return new LinkDraft(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.type = source["type"];
	        this.direction = source["direction"];
	        this.toKey = source["toKey"];
	        this.toSummary = source["toSummary"];
	        this.toType = source["toType"];
	        this.removeId = source["removeId"];
	    }
	}
	export class LinkType {
	    name: string;
	    inward: string;
	    outward: string;
	
	    static createFrom(source: any = {}) {
	        return new LinkType(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.inward = source["inward"];
	        this.outward = source["outward"];
	    }
	}
	export class Worklog {
	    id: string;
	    author: string;
	    authorName: string;
	    authorEmail: string;
	    started: string;
	    timeSpent: string;
	    seconds: number;
	    comment: string;
	    pending: boolean;
	    pendingId: number;
	    deleted: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Worklog(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.author = source["author"];
	        this.authorName = source["authorName"];
	        this.authorEmail = source["authorEmail"];
	        this.started = source["started"];
	        this.timeSpent = source["timeSpent"];
	        this.seconds = source["seconds"];
	        this.comment = source["comment"];
	        this.pending = source["pending"];
	        this.pendingId = source["pendingId"];
	        this.deleted = source["deleted"];
	    }
	}
	export class LoggedWork {
	    key: string;
	    summary: string;
	    log: Worklog;
	
	    static createFrom(source: any = {}) {
	        return new LoggedWork(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.log = this.convertValues(source["log"], Worklog);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Sprint {
	    id: number;
	    boardId: number;
	    name: string;
	    state: string;
	    startDate: string;
	    endDate: string;
	    goal: string;
	    completeDate: string;
	
	    static createFrom(source: any = {}) {
	        return new Sprint(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.boardId = source["boardId"];
	        this.name = source["name"];
	        this.state = source["state"];
	        this.startDate = source["startDate"];
	        this.endDate = source["endDate"];
	        this.goal = source["goal"];
	        this.completeDate = source["completeDate"];
	    }
	}
	export class TransitionCheck {
	    reason?: string;
	    reachable: string[];
	    allowed: boolean;
	
	    static createFrom(source: any = {}) {
	        return new TransitionCheck(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.reason = source["reason"];
	        this.reachable = source["reachable"];
	        this.allowed = source["allowed"];
	    }
	}
	export class User {
	    name: string;
	    displayName: string;
	
	    static createFrom(source: any = {}) {
	        return new User(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.displayName = source["displayName"];
	    }
	}
	export class Version {
	    id: number;
	    project: string;
	    name: string;
	    description: string;
	    startDate: string;
	    releaseDate: string;
	    released: boolean;
	    archived: boolean;
	    draft: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Version(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.project = source["project"];
	        this.name = source["name"];
	        this.description = source["description"];
	        this.startDate = source["startDate"];
	        this.releaseDate = source["releaseDate"];
	        this.released = source["released"];
	        this.archived = source["archived"];
	        this.draft = source["draft"];
	    }
	}

}

export namespace boardrepo {
	
	export class Board {
	    id: number;
	    name: string;
	    type: string;
	    draft: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Board(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.type = source["type"];
	        this.draft = source["draft"];
	    }
	}
	export class LaneView {
	    id: string;
	    label: string;
	    count: number;
	    cells: backend.Issue[][];
	    overflow: number[];
	
	    static createFrom(source: any = {}) {
	        return new LaneView(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.label = source["label"];
	        this.count = source["count"];
	        this.cells = this.convertValues(source["cells"], backend.Issue);
	        this.overflow = source["overflow"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ColumnView {
	    name: string;
	    statusIds: string[];
	    total: number;
	    points: number;
	    counted: number;
	    min?: number;
	    max?: number;
	    constraint: string;
	    localMax?: number;
	
	    static createFrom(source: any = {}) {
	        return new ColumnView(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.statusIds = source["statusIds"];
	        this.total = source["total"];
	        this.points = source["points"];
	        this.counted = source["counted"];
	        this.min = source["min"];
	        this.max = source["max"];
	        this.constraint = source["constraint"];
	        this.localMax = source["localMax"];
	    }
	}
	export class BoardView {
	    boardId: number;
	    sprintId: string;
	    swimlane: string;
	    columns: ColumnView[];
	    lanes: LaneView[];
	    donePoints: number;
	    unmapped: number;
	    unmappedStatuses: string[];
	    notSynced: number;
	    capped: boolean;
	    needsStatusSync: boolean;
	
	    static createFrom(source: any = {}) {
	        return new BoardView(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.boardId = source["boardId"];
	        this.sprintId = source["sprintId"];
	        this.swimlane = source["swimlane"];
	        this.columns = this.convertValues(source["columns"], ColumnView);
	        this.lanes = this.convertValues(source["lanes"], LaneView);
	        this.donePoints = source["donePoints"];
	        this.unmapped = source["unmapped"];
	        this.unmappedStatuses = source["unmappedStatuses"];
	        this.notSynced = source["notSynced"];
	        this.capped = source["capped"];
	        this.needsStatusSync = source["needsStatusSync"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	export class Sprint {
	    id: number;
	    boardId: number;
	    name: string;
	    state: string;
	    startDate: string;
	    endDate: string;
	    goal: string;
	    completeDate: string;
	    draft: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Sprint(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.boardId = source["boardId"];
	        this.name = source["name"];
	        this.state = source["state"];
	        this.startDate = source["startDate"];
	        this.endDate = source["endDate"];
	        this.goal = source["goal"];
	        this.completeDate = source["completeDate"];
	        this.draft = source["draft"];
	    }
	}
	export class SprintChoice {
	    id: number;
	    name: string;
	    boardName: string;
	    state: string;
	    draft: boolean;
	
	    static createFrom(source: any = {}) {
	        return new SprintChoice(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.boardName = source["boardName"];
	        this.state = source["state"];
	        this.draft = source["draft"];
	    }
	}
	export class SprintDetail {
	    id: number;
	    boardId: number;
	    name: string;
	    state: string;
	    startDate: string;
	    endDate: string;
	    goal: string;
	    completeDate: string;
	    draft: boolean;
	    issues: backend.Issue[];
	    total: number;
	    done: number;
	    points: number;
	    donePoints: number;
	    membershipCached: boolean;
	    notSynced: number;
	    truncated: boolean;
	
	    static createFrom(source: any = {}) {
	        return new SprintDetail(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.boardId = source["boardId"];
	        this.name = source["name"];
	        this.state = source["state"];
	        this.startDate = source["startDate"];
	        this.endDate = source["endDate"];
	        this.goal = source["goal"];
	        this.completeDate = source["completeDate"];
	        this.draft = source["draft"];
	        this.issues = this.convertValues(source["issues"], backend.Issue);
	        this.total = source["total"];
	        this.done = source["done"];
	        this.points = source["points"];
	        this.donePoints = source["donePoints"];
	        this.membershipCached = source["membershipCached"];
	        this.notSynced = source["notSynced"];
	        this.truncated = source["truncated"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace bulkissues {
	
	export class Item {
	    type: string;
	    summary: string;
	    parent: number;
	
	    static createFrom(source: any = {}) {
	        return new Item(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.type = source["type"];
	        this.summary = source["summary"];
	        this.parent = source["parent"];
	    }
	}
	export class Batch {
	    epic: string;
	    priority: string;
	    labels: string[];
	    sprintId: string;
	    sprintName: string;
	    items: Item[];
	
	    static createFrom(source: any = {}) {
	        return new Batch(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.epic = source["epic"];
	        this.priority = source["priority"];
	        this.labels = source["labels"];
	        this.sprintId = source["sprintId"];
	        this.sprintName = source["sprintName"];
	        this.items = this.convertValues(source["items"], Item);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace committer {
	
	export class Attached {
	    key: string;
	    name: string;
	
	    static createFrom(source: any = {}) {
	        return new Attached(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.name = source["name"];
	    }
	}
	export class FieldConflict {
	    field: string;
	    base: string;
	    mine: string;
	    remote: string;
	
	    static createFrom(source: any = {}) {
	        return new FieldConflict(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.field = source["field"];
	        this.base = source["base"];
	        this.mine = source["mine"];
	        this.remote = source["remote"];
	    }
	}
	export class Conflict {
	    key: string;
	    summary: string;
	    remoteVersion: string;
	    fields: FieldConflict[];
	
	    static createFrom(source: any = {}) {
	        return new Conflict(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.remoteVersion = source["remoteVersion"];
	        this.fields = this.convertValues(source["fields"], FieldConflict);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Created {
	    tempKey: string;
	    key: string;
	    leftOut: string[];
	
	    static createFrom(source: any = {}) {
	        return new Created(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.tempKey = source["tempKey"];
	        this.key = source["key"];
	        this.leftOut = source["leftOut"];
	    }
	}
	export class CreatedSprint {
	    draftId: number;
	    id: number;
	    name: string;
	
	    static createFrom(source: any = {}) {
	        return new CreatedSprint(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.draftId = source["draftId"];
	        this.id = source["id"];
	        this.name = source["name"];
	    }
	}
	export class Failure {
	    key: string;
	    entityType: string;
	    rowId: number;
	    error: string;
	    retryable: boolean;
	    reachable: string[];
	
	    static createFrom(source: any = {}) {
	        return new Failure(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.entityType = source["entityType"];
	        this.rowId = source["rowId"];
	        this.error = source["error"];
	        this.retryable = source["retryable"];
	        this.reachable = source["reachable"];
	    }
	}
	
	export class Held {
	    key: string;
	    entityType: string;
	    rowId: number;
	    waitsFor: string;
	    reason: string;
	
	    static createFrom(source: any = {}) {
	        return new Held(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.entityType = source["entityType"];
	        this.rowId = source["rowId"];
	        this.waitsFor = source["waitsFor"];
	        this.reason = source["reason"];
	    }
	}
	export class Linked {
	    key: string;
	    toKey: string;
	    type: string;
	    removed: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Linked(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.toKey = source["toKey"];
	        this.type = source["type"];
	        this.removed = source["removed"];
	    }
	}
	export class Logged {
	    key: string;
	    timeSpent: string;
	    change: string;
	
	    static createFrom(source: any = {}) {
	        return new Logged(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.timeSpent = source["timeSpent"];
	        this.change = source["change"];
	    }
	}
	export class Moved {
	    key: string;
	    entityType: string;
	    target: string;
	    side: string;
	    satisfied: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Moved(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.entityType = source["entityType"];
	        this.target = source["target"];
	        this.side = source["side"];
	        this.satisfied = source["satisfied"];
	    }
	}
	export class Result {
	    committed: string[];
	    created: Created[];
	    createdSprints: CreatedSprint[];
	    sprintsChanged: string[];
	    versionsChanged: string[];
	    componentsChanged: string[];
	    linked: Linked[];
	    logged: Logged[];
	    attached: Attached[];
	    moved: Moved[];
	    conflicts: Conflict[];
	    failures: Failure[];
	    held: Held[];
	    remaining: number;
	
	    static createFrom(source: any = {}) {
	        return new Result(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.committed = source["committed"];
	        this.created = this.convertValues(source["created"], Created);
	        this.createdSprints = this.convertValues(source["createdSprints"], CreatedSprint);
	        this.sprintsChanged = source["sprintsChanged"];
	        this.versionsChanged = source["versionsChanged"];
	        this.componentsChanged = source["componentsChanged"];
	        this.linked = this.convertValues(source["linked"], Linked);
	        this.logged = this.convertValues(source["logged"], Logged);
	        this.attached = this.convertValues(source["attached"], Attached);
	        this.moved = this.convertValues(source["moved"], Moved);
	        this.conflicts = this.convertValues(source["conflicts"], Conflict);
	        this.failures = this.convertValues(source["failures"], Failure);
	        this.held = this.convertValues(source["held"], Held);
	        this.remaining = source["remaining"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace dashboardrepo {
	
	export class Bucket {
	    name: string;
	    count: number;
	
	    static createFrom(source: any = {}) {
	        return new Bucket(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.count = source["count"];
	    }
	}
	export class Snapshot {
	    total: number;
	    points: number;
	    estimateSeconds: number;
	    spentSeconds: number;
	    byStatus: Bucket[];
	    byType: Bucket[];
	    byAssignee: Bucket[];
	    capped: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Snapshot(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.total = source["total"];
	        this.points = source["points"];
	        this.estimateSeconds = source["estimateSeconds"];
	        this.spentSeconds = source["spentSeconds"];
	        this.byStatus = this.convertValues(source["byStatus"], Bucket);
	        this.byType = this.convertValues(source["byType"], Bucket);
	        this.byAssignee = this.convertValues(source["byAssignee"], Bucket);
	        this.capped = source["capped"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Dashboard {
	    id: string;
	    name: string;
	    filterId: string;
	    jql: string;
	    refreshedAt: string;
	    snapshot: Snapshot;
	
	    static createFrom(source: any = {}) {
	        return new Dashboard(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.filterId = source["filterId"];
	        this.jql = source["jql"];
	        this.refreshedAt = source["refreshedAt"];
	        this.snapshot = this.convertValues(source["snapshot"], Snapshot);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace importer {
	
	export class Mapping {
	    key: string;
	    type: string;
	    summary: string;
	    description: string;
	    priority: string;
	    labels: string;
	    assignee: string;
	    storyPoints: string;
	    parentKey: string;
	    sprint: string;
	
	    static createFrom(source: any = {}) {
	        return new Mapping(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.type = source["type"];
	        this.summary = source["summary"];
	        this.description = source["description"];
	        this.priority = source["priority"];
	        this.labels = source["labels"];
	        this.assignee = source["assignee"];
	        this.storyPoints = source["storyPoints"];
	        this.parentKey = source["parentKey"];
	        this.sprint = source["sprint"];
	    }
	}
	export class RowError {
	    row: number;
	    message: string;
	
	    static createFrom(source: any = {}) {
	        return new RowError(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.row = source["row"];
	        this.message = source["message"];
	    }
	}
	export class Result {
	    rows: number;
	    created: string[];
	    updated: string[];
	    errors: RowError[];
	    sprintCellsIgnored: number;
	
	    static createFrom(source: any = {}) {
	        return new Result(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.rows = source["rows"];
	        this.created = source["created"];
	        this.updated = source["updated"];
	        this.errors = this.convertValues(source["errors"], RowError);
	        this.sprintCellsIgnored = source["sprintCellsIgnored"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace importfile {
	
	export class Preview {
	    headers: string[];
	    rowCount: number;
	    sample: string[];
	
	    static createFrom(source: any = {}) {
	        return new Preview(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.headers = source["headers"];
	        this.rowCount = source["rowCount"];
	        this.sample = source["sample"];
	    }
	}

}

export namespace issueexport {
	
	export class DependencyScope {
	    focus: string;
	    keys: string[];
	    types: string[];
	
	    static createFrom(source: any = {}) {
	        return new DependencyScope(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.focus = source["focus"];
	        this.keys = source["keys"];
	        this.types = source["types"];
	    }
	}

}

export namespace issuerepo {
	
	export class CatalogSetResult {
	    changed: string[];
	    skipped: string[];
	
	    static createFrom(source: any = {}) {
	        return new CatalogSetResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.changed = source["changed"];
	        this.skipped = source["skipped"];
	    }
	}
	export class DependencyLink {
	    id: string;
	    type: string;
	    outward: string;
	    inward: string;
	    owner: string;
	    direction: string;
	    pending: boolean;
	    pendingId: number;
	    removal: boolean;
	
	    static createFrom(source: any = {}) {
	        return new DependencyLink(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.type = source["type"];
	        this.outward = source["outward"];
	        this.inward = source["inward"];
	        this.owner = source["owner"];
	        this.direction = source["direction"];
	        this.pending = source["pending"];
	        this.pendingId = source["pendingId"];
	        this.removal = source["removal"];
	    }
	}
	export class ExternalIssue {
	    key: string;
	    project: string;
	    summary: string;
	    issueType: string;
	    status: string;
	    statusCategory: string;
	
	    static createFrom(source: any = {}) {
	        return new ExternalIssue(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.project = source["project"];
	        this.summary = source["summary"];
	        this.issueType = source["issueType"];
	        this.status = source["status"];
	        this.statusCategory = source["statusCategory"];
	    }
	}
	export class DependencyGraph {
	    issues: backend.Issue[];
	    external: ExternalIssue[];
	    links: DependencyLink[];
	
	    static createFrom(source: any = {}) {
	        return new DependencyGraph(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.issues = this.convertValues(source["issues"], backend.Issue);
	        this.external = this.convertValues(source["external"], ExternalIssue);
	        this.links = this.convertValues(source["links"], DependencyLink);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class EpicNode {
	    issue: backend.Issue;
	    children: backend.Issue[];
	    total: number;
	    done: number;
	    points: number;
	    donePoints: number;
	
	    static createFrom(source: any = {}) {
	        return new EpicNode(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.issue = this.convertValues(source["issue"], backend.Issue);
	        this.children = this.convertValues(source["children"], backend.Issue);
	        this.total = source["total"];
	        this.done = source["done"];
	        this.points = source["points"];
	        this.donePoints = source["donePoints"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class FilterOptions {
	    statuses: string[];
	    assignees: string[];
	
	    static createFrom(source: any = {}) {
	        return new FilterOptions(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.statuses = source["statuses"];
	        this.assignees = source["assignees"];
	    }
	}
	export class IssuePage {
	    issues: backend.Issue[];
	    total: number;
	
	    static createFrom(source: any = {}) {
	        return new IssuePage(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.issues = this.convertValues(source["issues"], backend.Issue);
	        this.total = source["total"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class IssueQuery {
	    text: string;
	    types: string[];
	    sprintId: string;
	    statuses: string[];
	    assignees: string[];
	    projects: string[];
	    noEpic: boolean;
	    offset: number;
	    limit: number;
	    groupSubtasks: boolean;
	    sort: string;
	    desc: boolean;
	    assigneeName: string;
	    assigneeDisplayName: string;
	
	    static createFrom(source: any = {}) {
	        return new IssueQuery(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.text = source["text"];
	        this.types = source["types"];
	        this.sprintId = source["sprintId"];
	        this.statuses = source["statuses"];
	        this.assignees = source["assignees"];
	        this.projects = source["projects"];
	        this.noEpic = source["noEpic"];
	        this.offset = source["offset"];
	        this.limit = source["limit"];
	        this.groupSubtasks = source["groupSubtasks"];
	        this.sort = source["sort"];
	        this.desc = source["desc"];
	        this.assigneeName = source["assigneeName"];
	        this.assigneeDisplayName = source["assigneeDisplayName"];
	    }
	}
	export class LinkedTest {
	    key: string;
	    summary: string;
	    linkType: string;
	
	    static createFrom(source: any = {}) {
	        return new LinkedTest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.linkType = source["linkType"];
	    }
	}
	export class ReleaseMove {
	    key: string;
	    to: number;
	
	    static createFrom(source: any = {}) {
	        return new ReleaseMove(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.to = source["to"];
	    }
	}
	export class SprintRef {
	    id: string;
	    name: string;
	
	    static createFrom(source: any = {}) {
	        return new SprintRef(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	    }
	}
	export class SyncState {
	    lastSynced: string;
	    lastFull: string;
	    lastError: string;
	    issueCount: number;
	    projectTotal: number;
	    projectTotals: Record<string, number>;
	
	    static createFrom(source: any = {}) {
	        return new SyncState(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.lastSynced = source["lastSynced"];
	        this.lastFull = source["lastFull"];
	        this.lastError = source["lastError"];
	        this.issueCount = source["issueCount"];
	        this.projectTotal = source["projectTotal"];
	        this.projectTotals = source["projectTotals"];
	    }
	}
	export class Tree {
	    epics: EpicNode[];
	    truncated: boolean;
	    issueTotal: number;
	    orphanTotal: number;
	
	    static createFrom(source: any = {}) {
	        return new Tree(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.epics = this.convertValues(source["epics"], EpicNode);
	        this.truncated = source["truncated"];
	        this.issueTotal = source["issueTotal"];
	        this.orphanTotal = source["orphanTotal"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class TreeQuery {
	    text: string;
	    sprintId: string;
	    showDone: boolean;
	    types: string[];
	    statuses: string[];
	    assignees: string[];
	    projects: string[];
	
	    static createFrom(source: any = {}) {
	        return new TreeQuery(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.text = source["text"];
	        this.sprintId = source["sprintId"];
	        this.showDone = source["showDone"];
	        this.types = source["types"];
	        this.statuses = source["statuses"];
	        this.assignees = source["assignees"];
	        this.projects = source["projects"];
	    }
	}
	export class UnpushableEdit {
	    id: number;
	    key: string;
	    field: string;
	
	    static createFrom(source: any = {}) {
	        return new UnpushableEdit(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.key = source["key"];
	        this.field = source["field"];
	    }
	}

}

export namespace journal {
	
	export class AuditEntry {
	    id: number;
	    occurredAt: string;
	    actor: string;
	    entityType: string;
	    entityKey: string;
	    action: string;
	    field: string;
	    beforeVal: string;
	    afterVal: string;
	    note: string;
	
	    static createFrom(source: any = {}) {
	        return new AuditEntry(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.occurredAt = source["occurredAt"];
	        this.actor = source["actor"];
	        this.entityType = source["entityType"];
	        this.entityKey = source["entityKey"];
	        this.action = source["action"];
	        this.field = source["field"];
	        this.beforeVal = source["beforeVal"];
	        this.afterVal = source["afterVal"];
	        this.note = source["note"];
	    }
	}
	export class PendingChange {
	    id: number;
	    entityType: string;
	    entityKey: string;
	    field: string;
	    beforeVal: string;
	    afterVal: string;
	    baseVersion: string;
	    createdAt: string;
	
	    static createFrom(source: any = {}) {
	        return new PendingChange(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.entityType = source["entityType"];
	        this.entityKey = source["entityKey"];
	        this.field = source["field"];
	        this.beforeVal = source["beforeVal"];
	        this.afterVal = source["afterVal"];
	        this.baseVersion = source["baseVersion"];
	        this.createdAt = source["createdAt"];
	    }
	}

}

export namespace main {
	
	export class ComponentForm {
	    name: string;
	    description: string;
	    leadName: string;
	    leadDisplayName: string;
	    assigneeType: string;
	
	    static createFrom(source: any = {}) {
	        return new ComponentForm(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.description = source["description"];
	        this.leadName = source["leadName"];
	        this.leadDisplayName = source["leadDisplayName"];
	        this.assigneeType = source["assigneeType"];
	    }
	}
	export class ComponentSummary {
	    id: number;
	    project: string;
	    name: string;
	    description: string;
	    leadName: string;
	    leadDisplayName: string;
	    assigneeType: string;
	    draft: boolean;
	    issues: number;
	
	    static createFrom(source: any = {}) {
	        return new ComponentSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.project = source["project"];
	        this.name = source["name"];
	        this.description = source["description"];
	        this.leadName = source["leadName"];
	        this.leadDisplayName = source["leadDisplayName"];
	        this.assigneeType = source["assigneeType"];
	        this.draft = source["draft"];
	        this.issues = source["issues"];
	    }
	}
	export class Diagnostics {
	    version: string;
	    dbPath: string;
	    sharedPath: string;
	    logPath: string;
	    os: string;
	    arch: string;
	    goVersion: string;
	    schemaVersion: number;
	    profileCount: number;
	    startupError: string;
	
	    static createFrom(source: any = {}) {
	        return new Diagnostics(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.version = source["version"];
	        this.dbPath = source["dbPath"];
	        this.sharedPath = source["sharedPath"];
	        this.logPath = source["logPath"];
	        this.os = source["os"];
	        this.arch = source["arch"];
	        this.goVersion = source["goVersion"];
	        this.schemaVersion = source["schemaVersion"];
	        this.profileCount = source["profileCount"];
	        this.startupError = source["startupError"];
	    }
	}
	export class HealthInfo {
	    ok: boolean;
	    error: string;
	    dbPath: string;
	    sharedPath: string;
	    logPath: string;
	
	    static createFrom(source: any = {}) {
	        return new HealthInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.ok = source["ok"];
	        this.error = source["error"];
	        this.dbPath = source["dbPath"];
	        this.sharedPath = source["sharedPath"];
	        this.logPath = source["logPath"];
	    }
	}
	export class PermissionView {
	    project: string;
	    byProject: Record<string, any>;
	    names: Record<string, string>;
	
	    static createFrom(source: any = {}) {
	        return new PermissionView(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.project = source["project"];
	        this.byProject = source["byProject"];
	        this.names = source["names"];
	    }
	}
	export class RitualMacroPreview {
	    supported: boolean;
	    jql: string;
	    issues: backend.Issue[];
	
	    static createFrom(source: any = {}) {
	        return new RitualMacroPreview(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.supported = source["supported"];
	        this.jql = source["jql"];
	        this.issues = this.convertValues(source["issues"], backend.Issue);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class RitualRootResult {
	    root: ritualsync.Root;
	    sync?: ritualsync.Result;
	    syncError: string;
	
	    static createFrom(source: any = {}) {
	        return new RitualRootResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.root = this.convertValues(source["root"], ritualsync.Root);
	        this.sync = this.convertValues(source["sync"], ritualsync.Result);
	        this.syncError = source["syncError"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class SprintCreated {
	    sprint: backend.Sprint;
	    note: string;
	
	    static createFrom(source: any = {}) {
	        return new SprintCreated(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.sprint = this.convertValues(source["sprint"], backend.Sprint);
	        this.note = source["note"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class VersionSummary {
	    id: number;
	    project: string;
	    name: string;
	    description: string;
	    startDate: string;
	    releaseDate: string;
	    released: boolean;
	    archived: boolean;
	    draft: boolean;
	    done: number;
	    total: number;
	
	    static createFrom(source: any = {}) {
	        return new VersionSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.project = source["project"];
	        this.name = source["name"];
	        this.description = source["description"];
	        this.startDate = source["startDate"];
	        this.releaseDate = source["releaseDate"];
	        this.released = source["released"];
	        this.archived = source["archived"];
	        this.draft = source["draft"];
	        this.done = source["done"];
	        this.total = source["total"];
	    }
	}

}

export namespace presets {
	
	export class Preset {
	    name: string;
	    text: string;
	
	    static createFrom(source: any = {}) {
	        return new Preset(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.text = source["text"];
	    }
	}

}

export namespace profile {
	
	export class ConfluenceConfig {
	    baseURL: string;
	    spaceKey: string;
	    rootPageID: string;
	    reportsSpaceKey: string;
	    reportsRootPageID: string;
	
	    static createFrom(source: any = {}) {
	        return new ConfluenceConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.baseURL = source["baseURL"];
	        this.spaceKey = source["spaceKey"];
	        this.rootPageID = source["rootPageID"];
	        this.reportsSpaceKey = source["reportsSpaceKey"];
	        this.reportsRootPageID = source["reportsRootPageID"];
	    }
	}
	export class Profile {
	    id: string;
	    name: string;
	    jiraUrl: string;
	    projectKey: string;
	    scopeJql: string;
	    crossProjectSources: string;
	    bugIssueType: string;
	    bugProjectMode: string;
	    bugProjectKey: string;
	    caCert: string;
	    allowUntrustedTls: boolean;
	    backend: string;
	    // Go type: time
	    createdAt: any;
	
	    static createFrom(source: any = {}) {
	        return new Profile(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.jiraUrl = source["jiraUrl"];
	        this.projectKey = source["projectKey"];
	        this.scopeJql = source["scopeJql"];
	        this.crossProjectSources = source["crossProjectSources"];
	        this.bugIssueType = source["bugIssueType"];
	        this.bugProjectMode = source["bugProjectMode"];
	        this.bugProjectKey = source["bugProjectKey"];
	        this.caCert = source["caCert"];
	        this.allowUntrustedTls = source["allowUntrustedTls"];
	        this.backend = source["backend"];
	        this.createdAt = this.convertValues(source["createdAt"], null);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace releaseexport {
	
	export class Issue {
	    key: string;
	    summary: string;
	
	    static createFrom(source: any = {}) {
	        return new Issue(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	    }
	}
	export class Group {
	    status: string;
	    issues: Issue[];
	
	    static createFrom(source: any = {}) {
	        return new Group(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.status = source["status"];
	        this.issues = this.convertValues(source["issues"], Issue);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class Release {
	    name: string;
	    state: string;
	    groups: Group[];
	
	    static createFrom(source: any = {}) {
	        return new Release(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.state = source["state"];
	        this.groups = this.convertValues(source["groups"], Group);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace reportout {
	
	export class Bar {
	    done: number;
	    target: number;
	
	    static createFrom(source: any = {}) {
	        return new Bar(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.done = source["done"];
	        this.target = source["target"];
	    }
	}
	export class Image {
	    name: string;
	    alt: string;
	    data: string;
	
	    static createFrom(source: any = {}) {
	        return new Image(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.alt = source["alt"];
	        this.data = source["data"];
	    }
	}
	export class Table {
	    columns: string[];
	    rows: string[][];
	    barHeading?: string;
	    bars?: Bar[];
	
	    static createFrom(source: any = {}) {
	        return new Table(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.columns = source["columns"];
	        this.rows = source["rows"];
	        this.barHeading = source["barHeading"];
	        this.bars = this.convertValues(source["bars"], Bar);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Section {
	    heading: string;
	    lines: string[];
	    table: Table;
	    notes: string[];
	    images: Image[];
	
	    static createFrom(source: any = {}) {
	        return new Section(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.heading = source["heading"];
	        this.lines = source["lines"];
	        this.table = this.convertValues(source["table"], Table);
	        this.notes = source["notes"];
	        this.images = this.convertValues(source["images"], Image);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Document {
	    title: string;
	    sections: Section[];
	
	    static createFrom(source: any = {}) {
	        return new Document(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.title = source["title"];
	        this.sections = this.convertValues(source["sections"], Section);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class Published {
	    title: string;
	    pageId: string;
	    warning: string;
	
	    static createFrom(source: any = {}) {
	        return new Published(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.title = source["title"];
	        this.pageId = source["pageId"];
	        this.warning = source["warning"];
	    }
	}
	

}

export namespace reports {
	
	export class Day {
	    date: string;
	    scope: number;
	    completed: number;
	    remaining: number;
	    ideal: number;
	
	    static createFrom(source: any = {}) {
	        return new Day(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.date = source["date"];
	        this.scope = source["scope"];
	        this.completed = source["completed"];
	        this.remaining = source["remaining"];
	        this.ideal = source["ideal"];
	    }
	}
	export class PersonCard {
	    key: string;
	    summary: string;
	    status: string;
	    statusCategory: string;
	    points?: number;
	    estimateSeconds: number;
	    remainingSeconds: number;
	    spentSeconds: number;
	    loggedSeconds: number;
	    inProgressSeconds: number;
	
	    static createFrom(source: any = {}) {
	        return new PersonCard(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.statusCategory = source["statusCategory"];
	        this.points = source["points"];
	        this.estimateSeconds = source["estimateSeconds"];
	        this.remainingSeconds = source["remainingSeconds"];
	        this.spentSeconds = source["spentSeconds"];
	        this.loggedSeconds = source["loggedSeconds"];
	        this.inProgressSeconds = source["inProgressSeconds"];
	    }
	}
	export class Person {
	    name: string;
	    username: string;
	    email: string;
	    cards: number;
	    points: number;
	    estimateSeconds: number;
	    remainingSeconds: number;
	    loggedSeconds: number;
	    inProgressSeconds: number;
	    spentSeconds: number;
	    issues: PersonCard[];
	
	    static createFrom(source: any = {}) {
	        return new Person(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.username = source["username"];
	        this.email = source["email"];
	        this.cards = source["cards"];
	        this.points = source["points"];
	        this.estimateSeconds = source["estimateSeconds"];
	        this.remainingSeconds = source["remainingSeconds"];
	        this.loggedSeconds = source["loggedSeconds"];
	        this.inProgressSeconds = source["inProgressSeconds"];
	        this.spentSeconds = source["spentSeconds"];
	        this.issues = this.convertValues(source["issues"], PersonCard);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class Series {
	    sprintId: number;
	    sprintName: string;
	    unit: string;
	    unitReason: string;
	    committed: number;
	    added: number;
	    removed: number;
	    completed: number;
	    carriedOver: number;
	    timeDays: Day[];
	    days: Day[];
	    truncated: string[];
	    issues: string[];
	    people?: Person[];
	
	    static createFrom(source: any = {}) {
	        return new Series(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.sprintId = source["sprintId"];
	        this.sprintName = source["sprintName"];
	        this.unit = source["unit"];
	        this.unitReason = source["unitReason"];
	        this.committed = source["committed"];
	        this.added = source["added"];
	        this.removed = source["removed"];
	        this.completed = source["completed"];
	        this.carriedOver = source["carriedOver"];
	        this.timeDays = this.convertValues(source["timeDays"], Day);
	        this.days = this.convertValues(source["days"], Day);
	        this.truncated = source["truncated"];
	        this.issues = source["issues"];
	        this.people = this.convertValues(source["people"], Person);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class VelocityRow {
	    sprintId: number;
	    sprintName: string;
	    unit: string;
	    unitReason: string;
	    committed: number;
	    completed: number;
	    truncated: boolean;
	
	    static createFrom(source: any = {}) {
	        return new VelocityRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.sprintId = source["sprintId"];
	        this.sprintName = source["sprintName"];
	        this.unit = source["unit"];
	        this.unitReason = source["unitReason"];
	        this.committed = source["committed"];
	        this.completed = source["completed"];
	        this.truncated = source["truncated"];
	    }
	}

}

export namespace ritualrepo {
	
	export class Document {
	    profileId: string;
	    boardId: number;
	    sprintId: number;
	    ritualType: string;
	    title: string;
	    body: string;
	    baseBody: string;
	    pageId: string;
	    version: number;
	    conflictBody: string;
	    conflictVersion: number;
	    status: string;
	    updatedAt: string;
	    syncedAt: string;
	
	    static createFrom(source: any = {}) {
	        return new Document(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.profileId = source["profileId"];
	        this.boardId = source["boardId"];
	        this.sprintId = source["sprintId"];
	        this.ritualType = source["ritualType"];
	        this.title = source["title"];
	        this.body = source["body"];
	        this.baseBody = source["baseBody"];
	        this.pageId = source["pageId"];
	        this.version = source["version"];
	        this.conflictBody = source["conflictBody"];
	        this.conflictVersion = source["conflictVersion"];
	        this.status = source["status"];
	        this.updatedAt = source["updatedAt"];
	        this.syncedAt = source["syncedAt"];
	    }
	}

}

export namespace ritualsync {
	
	export class PageFailure {
	    sprintName: string;
	    title: string;
	    reason: string;
	
	    static createFrom(source: any = {}) {
	        return new PageFailure(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.sprintName = source["sprintName"];
	        this.title = source["title"];
	        this.reason = source["reason"];
	    }
	}
	export class RootMissing {
	    pageId: string;
	    spaceKey: string;
	    canCreate: boolean;
	    suggestedTitle: string;
	
	    static createFrom(source: any = {}) {
	        return new RootMissing(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.pageId = source["pageId"];
	        this.spaceKey = source["spaceKey"];
	        this.canCreate = source["canCreate"];
	        this.suggestedTitle = source["suggestedTitle"];
	    }
	}
	export class Result {
	    created: number;
	    pulled: number;
	    pushed: number;
	    conflicts: number;
	    gone: number;
	    failed: PageFailure[];
	    syncedAt: string;
	    rootMissing?: RootMissing;
	
	    static createFrom(source: any = {}) {
	        return new Result(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.created = source["created"];
	        this.pulled = source["pulled"];
	        this.pushed = source["pushed"];
	        this.conflicts = source["conflicts"];
	        this.gone = source["gone"];
	        this.failed = this.convertValues(source["failed"], PageFailure);
	        this.syncedAt = source["syncedAt"];
	        this.rootMissing = this.convertValues(source["rootMissing"], RootMissing);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Root {
	    outcome: string;
	    pageId: string;
	    title: string;
	    spaceKey: string;
	    topLevel: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Root(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.outcome = source["outcome"];
	        this.pageId = source["pageId"];
	        this.title = source["title"];
	        this.spaceKey = source["spaceKey"];
	        this.topLevel = source["topLevel"];
	    }
	}

}

export namespace settings {
	
	export class Settings {
	    defaultProfileId: string;
	    theme: string;
	    requirementLinkType: string;
	    showCoverage: boolean;
	    tourSeenVersion: number;
	    showNavRail: boolean;
	    reportExportDir: string;
	    checkProjectKeyPattern: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Settings(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.defaultProfileId = source["defaultProfileId"];
	        this.theme = source["theme"];
	        this.requirementLinkType = source["requirementLinkType"];
	        this.showCoverage = source["showCoverage"];
	        this.tourSeenVersion = source["tourSeenVersion"];
	        this.showNavRail = source["showNavRail"];
	        this.reportExportDir = source["reportExportDir"];
	        this.checkProjectKeyPattern = source["checkProjectKeyPattern"];
	    }
	}

}

export namespace sprintreport {
	
	export class Report {
	    series: reports.Series;
	    velocity: reports.VelocityRow[];
	    builtAt: string;
	    capacity: boardrepo.ColumnView[];
	    unavailable: string;
	
	    static createFrom(source: any = {}) {
	        return new Report(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.series = this.convertValues(source["series"], reports.Series);
	        this.velocity = this.convertValues(source["velocity"], reports.VelocityRow);
	        this.builtAt = source["builtAt"];
	        this.capacity = this.convertValues(source["capacity"], boardrepo.ColumnView);
	        this.unavailable = source["unavailable"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace sprints {
	
	export class Suggestion {
	    name: string;
	    start: string;
	    end: string;
	    length: number;
	    fromHistory: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Suggestion(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.start = source["start"];
	        this.end = source["end"];
	        this.length = source["length"];
	        this.fromHistory = source["fromHistory"];
	    }
	}

}

export namespace syncer {
	
	export class BoardSummary {
	    boards: number;
	    columns: number;
	    sprints: number;
	    cards: number;
	    dropped: string[];
	    foreign: number;
	    unavailable: boolean;
	    elapsed: string;
	
	    static createFrom(source: any = {}) {
	        return new BoardSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.boards = source["boards"];
	        this.columns = source["columns"];
	        this.sprints = source["sprints"];
	        this.cards = source["cards"];
	        this.dropped = source["dropped"];
	        this.foreign = source["foreign"];
	        this.unavailable = source["unavailable"];
	        this.elapsed = source["elapsed"];
	    }
	}
	export class Summary {
	    fetched: number;
	    upserted: number;
	    projectTotal: number;
	    full: boolean;
	    elapsed: string;
	    boards?: BoardSummary;
	
	    static createFrom(source: any = {}) {
	        return new Summary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.fetched = source["fetched"];
	        this.upserted = source["upserted"];
	        this.projectTotal = source["projectTotal"];
	        this.full = source["full"];
	        this.elapsed = source["elapsed"];
	        this.boards = this.convertValues(source["boards"], BoardSummary);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace worklogpage {
	
	export class Member {
	    user: string;
	    found: boolean;
	    problem: string;
	    entries: backend.LoggedWork[];
	
	    static createFrom(source: any = {}) {
	        return new Member(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.user = source["user"];
	        this.found = source["found"];
	        this.problem = source["problem"];
	        this.entries = this.convertValues(source["entries"], backend.LoggedWork);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Tally {
	    onPage: number;
	    inJira: number;
	    added: number;
	    failed: string[];
	    pageSeconds: number;
	    jiraSeconds: number;
	    missing: backend.LoggedWork[];
	
	    static createFrom(source: any = {}) {
	        return new Tally(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.onPage = source["onPage"];
	        this.inJira = source["inJira"];
	        this.added = source["added"];
	        this.failed = source["failed"];
	        this.pageSeconds = source["pageSeconds"];
	        this.jiraSeconds = source["jiraSeconds"];
	        this.missing = this.convertValues(source["missing"], backend.LoggedWork);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace worklogweek {
	
	export class Row {
	    issue: backend.Issue;
	    assigned: boolean;
	    cached: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Row(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.issue = this.convertValues(source["issue"], backend.Issue);
	        this.assigned = source["assigned"];
	        this.cached = source["cached"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class View {
	    rows: Row[];
	    entries: backend.LoggedWork[];
	    notSynced: boolean;
	    worklogsDisabled: boolean;
	
	    static createFrom(source: any = {}) {
	        return new View(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.rows = this.convertValues(source["rows"], Row);
	        this.entries = this.convertValues(source["entries"], backend.LoggedWork);
	        this.notSynced = source["notSynced"];
	        this.worklogsDisabled = source["worklogsDisabled"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

