export namespace backend {
	
	export class Capabilities {
	    name: string;
	    idStyle: string;
	    supportsJqlScope: boolean;
	    stepModel: string;
	    supportsStepWrites: boolean;
	    supportsTestTypes: boolean;
	    supportsFolders: boolean;
	    supportsFolderWrites: boolean;
	    supportsPreconditionObjects: boolean;
	    supportsRequirementObjects: boolean;
	    supportsIssueLinkTypes: boolean;
	    supportsEnvironments: boolean;
	    supportsContainers: boolean;
	    containerKinds: string[];
	    supportsTestRuns: boolean;
	    runStatuses: string[];
	    statusModel: string;
	    supportsWorkflowTransitions: boolean;
	    supportsBugCreation: boolean;
	    supportsBugLinks: boolean;
	    supportsBugRouting: boolean;
	    supportsTags: boolean;
	    supportsDatasets: boolean;
	    supportsDatasetWrites: boolean;
	    supportsRunStepResults: boolean;
	    supportsParameterizedRunDetail: boolean;
	    supportsParameterizedRunWrites: boolean;
	    supportsParameterizedRunStepWrites: boolean;
	    supportsComponentAdmin: boolean;
	    supportsExecChildren: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Capabilities(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.idStyle = source["idStyle"];
	        this.supportsJqlScope = source["supportsJqlScope"];
	        this.stepModel = source["stepModel"];
	        this.supportsStepWrites = source["supportsStepWrites"];
	        this.supportsTestTypes = source["supportsTestTypes"];
	        this.supportsFolders = source["supportsFolders"];
	        this.supportsFolderWrites = source["supportsFolderWrites"];
	        this.supportsPreconditionObjects = source["supportsPreconditionObjects"];
	        this.supportsRequirementObjects = source["supportsRequirementObjects"];
	        this.supportsIssueLinkTypes = source["supportsIssueLinkTypes"];
	        this.supportsEnvironments = source["supportsEnvironments"];
	        this.supportsContainers = source["supportsContainers"];
	        this.containerKinds = source["containerKinds"];
	        this.supportsTestRuns = source["supportsTestRuns"];
	        this.runStatuses = source["runStatuses"];
	        this.statusModel = source["statusModel"];
	        this.supportsWorkflowTransitions = source["supportsWorkflowTransitions"];
	        this.supportsBugCreation = source["supportsBugCreation"];
	        this.supportsBugLinks = source["supportsBugLinks"];
	        this.supportsBugRouting = source["supportsBugRouting"];
	        this.supportsTags = source["supportsTags"];
	        this.supportsDatasets = source["supportsDatasets"];
	        this.supportsDatasetWrites = source["supportsDatasetWrites"];
	        this.supportsRunStepResults = source["supportsRunStepResults"];
	        this.supportsParameterizedRunDetail = source["supportsParameterizedRunDetail"];
	        this.supportsParameterizedRunWrites = source["supportsParameterizedRunWrites"];
	        this.supportsParameterizedRunStepWrites = source["supportsParameterizedRunStepWrites"];
	        this.supportsComponentAdmin = source["supportsComponentAdmin"];
	        this.supportsExecChildren = source["supportsExecChildren"];
	    }
	}
	export class Component {
	    id: string;
	    name: string;
	    description: string;
	    leadName: string;
	    leadDisplayName: string;
	    assigneeType: string;
	
	    static createFrom(source: any = {}) {
	        return new Component(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.description = source["description"];
	        this.leadName = source["leadName"];
	        this.leadDisplayName = source["leadDisplayName"];
	        this.assigneeType = source["assigneeType"];
	    }
	}
	export class ComponentInput {
	    name: string;
	    description: string;
	    leadUserName: string;
	    assigneeType: string;
	
	    static createFrom(source: any = {}) {
	        return new ComponentInput(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.description = source["description"];
	        this.leadUserName = source["leadUserName"];
	        this.assigneeType = source["assigneeType"];
	    }
	}
	export class IssueLinkType {
	    name: string;
	    inward: string;
	    outward: string;
	
	    static createFrom(source: any = {}) {
	        return new IssueLinkType(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.inward = source["inward"];
	        this.outward = source["outward"];
	    }
	}
	export class IterationParameter {
	    name: string;
	    value: string;
	
	    static createFrom(source: any = {}) {
	        return new IterationParameter(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.value = source["value"];
	    }
	}
	export class IterationStep {
	    id: string;
	    definitionId: string;
	    rank: number;
	    status: string;
	    action: string;
	    data: string;
	    expected: string;
	    uncommitted: boolean;
	
	    static createFrom(source: any = {}) {
	        return new IterationStep(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.definitionId = source["definitionId"];
	        this.rank = source["rank"];
	        this.status = source["status"];
	        this.action = source["action"];
	        this.data = source["data"];
	        this.expected = source["expected"];
	        this.uncommitted = source["uncommitted"];
	    }
	}
	export class RunIteration {
	    id: string;
	    rank: number;
	    status: string;
	    parameters: IterationParameter[];
	    steps: IterationStep[];
	    uncommitted: boolean;
	
	    static createFrom(source: any = {}) {
	        return new RunIteration(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.rank = source["rank"];
	        this.status = source["status"];
	        this.parameters = this.convertValues(source["parameters"], IterationParameter);
	        this.steps = this.convertValues(source["steps"], IterationStep);
	        this.uncommitted = source["uncommitted"];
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
	export class ParameterizedRun {
	    id: string;
	    executionKey: string;
	    testKey: string;
	    datasetSourceKind: string;
	    datasetSourceKey: string;
	    status: string;
	    pendingStatus?: string;
	    iterations: RunIteration[];
	
	    static createFrom(source: any = {}) {
	        return new ParameterizedRun(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.executionKey = source["executionKey"];
	        this.testKey = source["testKey"];
	        this.datasetSourceKind = source["datasetSourceKind"];
	        this.datasetSourceKey = source["datasetSourceKey"];
	        this.status = source["status"];
	        this.pendingStatus = source["pendingStatus"];
	        this.iterations = this.convertValues(source["iterations"], RunIteration);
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
	
	export class RunStepResult {
	    id: string;
	    definitionId: string;
	    rank: number;
	    status: string;
	    action: string;
	    data: string;
	    expected: string;
	    comment: string;
	    uncommitted: boolean;
	
	    static createFrom(source: any = {}) {
	        return new RunStepResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.definitionId = source["definitionId"];
	        this.rank = source["rank"];
	        this.status = source["status"];
	        this.action = source["action"];
	        this.data = source["data"];
	        this.expected = source["expected"];
	        this.comment = source["comment"];
	        this.uncommitted = source["uncommitted"];
	    }
	}
	export class User {
	    name: string;
	    displayName: string;
	    emailAddress: string;
	
	    static createFrom(source: any = {}) {
	        return new User(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.displayName = source["displayName"];
	        this.emailAddress = source["emailAddress"];
	    }
	}

}

export namespace bridge {
	
	export class Gap {
	    feature: string;
	    severity: string;
	    message: string;
	
	    static createFrom(source: any = {}) {
	        return new Gap(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.feature = source["feature"];
	        this.severity = source["severity"];
	        this.message = source["message"];
	    }
	}
	export class Mapping {
	    statusMap: Record<string, string>;
	    stepMode: string;
	    fieldMap: Record<string, string>;
	    unmappedPolicy: string;
	
	    static createFrom(source: any = {}) {
	        return new Mapping(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.statusMap = source["statusMap"];
	        this.stepMode = source["stepMode"];
	        this.fieldMap = source["fieldMap"];
	        this.unmappedPolicy = source["unmappedPolicy"];
	    }
	}
	export class PublishFailure {
	    localKey: string;
	    error: string;
	    targetKey?: string;
	
	    static createFrom(source: any = {}) {
	        return new PublishFailure(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.localKey = source["localKey"];
	        this.error = source["error"];
	        this.targetKey = source["targetKey"];
	    }
	}
	export class PublishedTest {
	    localKey: string;
	    targetKey: string;
	
	    static createFrom(source: any = {}) {
	        return new PublishedTest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.localKey = source["localKey"];
	        this.targetKey = source["targetKey"];
	    }
	}
	export class PublishResult {
	    created: PublishedTest[];
	    alreadyPublished: string[];
	    failed: PublishFailure[];
	
	    static createFrom(source: any = {}) {
	        return new PublishResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.created = this.convertValues(source["created"], PublishedTest);
	        this.alreadyPublished = source["alreadyPublished"];
	        this.failed = this.convertValues(source["failed"], PublishFailure);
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

export namespace componentadmin {
	
	export class BatchFailure {
	    row: number;
	    name: string;
	    error: string;
	
	    static createFrom(source: any = {}) {
	        return new BatchFailure(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.row = source["row"];
	        this.name = source["name"];
	        this.error = source["error"];
	    }
	}
	export class BatchResult {
	    created: backend.Component[];
	    failed: BatchFailure[];
	
	    static createFrom(source: any = {}) {
	        return new BatchResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.created = this.convertValues(source["created"], backend.Component);
	        this.failed = this.convertValues(source["failed"], BatchFailure);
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
	export class BatchRow {
	    input: backend.ComponentInput;
	    problem: string;
	
	    static createFrom(source: any = {}) {
	        return new BatchRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.input = this.convertValues(source["input"], backend.ComponentInput);
	        this.problem = source["problem"];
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

export namespace confluence {
	
	export class Outcome {
	    title: string;
	    pageId: string;
	    ask: string;
	
	    static createFrom(source: any = {}) {
	        return new Outcome(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.title = source["title"];
	        this.pageId = source["pageId"];
	        this.ask = source["ask"];
	    }
	}

}

export namespace connection {
	
	export class Connection {
	    id: string;
	    workspaceId: string;
	    name: string;
	    backend: string;
	    url: string;
	    projectKey: string;
	    scopeJql: string;
	    bugIssueType: string;
	    bugProjectMode: string;
	    bugProjectKey: string;
	    caCert: string;
	    allowUntrustedTls: boolean;
	    role: string;
	    // Go type: time
	    createdAt: any;
	
	    static createFrom(source: any = {}) {
	        return new Connection(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.workspaceId = source["workspaceId"];
	        this.name = source["name"];
	        this.backend = source["backend"];
	        this.url = source["url"];
	        this.projectKey = source["projectKey"];
	        this.scopeJql = source["scopeJql"];
	        this.bugIssueType = source["bugIssueType"];
	        this.bugProjectMode = source["bugProjectMode"];
	        this.bugProjectKey = source["bugProjectKey"];
	        this.caCert = source["caCert"];
	        this.allowUntrustedTls = source["allowUntrustedTls"];
	        this.role = source["role"];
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

export namespace coverage {
	
	export class CRDecision {
	    requirementKey: string;
	    projectKey: string;
	    decision: string;
	    note: string;
	
	    static createFrom(source: any = {}) {
	        return new CRDecision(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.requirementKey = source["requirementKey"];
	        this.projectKey = source["projectKey"];
	        this.decision = source["decision"];
	        this.note = source["note"];
	    }
	}
	export class ChangeRequest {
	    id: string;
	    crKey: string;
	    title: string;
	    status: string;
	    targetVersionId: string;
	    risk: string;
	    description: string;
	    createdAt: string;
	    updatedAt: string;
	
	    static createFrom(source: any = {}) {
	        return new ChangeRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.crKey = source["crKey"];
	        this.title = source["title"];
	        this.status = source["status"];
	        this.targetVersionId = source["targetVersionId"];
	        this.risk = source["risk"];
	        this.description = source["description"];
	        this.createdAt = source["createdAt"];
	        this.updatedAt = source["updatedAt"];
	    }
	}
	export class CRImpactResult {
	    cr: ChangeRequest;
	    decisions: CRDecision[];
	    canAccept: number;
	    cannotAccept: number;
	    pending: number;
	
	    static createFrom(source: any = {}) {
	        return new CRImpactResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.cr = this.convertValues(source["cr"], ChangeRequest);
	        this.decisions = this.convertValues(source["decisions"], CRDecision);
	        this.canAccept = source["canAccept"];
	        this.cannotAccept = source["cannotAccept"];
	        this.pending = source["pending"];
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
	export class CRShare {
	    crId: string;
	    title: string;
	    status: string;
	    canAccept: number;
	    cannotAccept: number;
	    pending: number;
	
	    static createFrom(source: any = {}) {
	        return new CRShare(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.crId = source["crId"];
	        this.title = source["title"];
	        this.status = source["status"];
	        this.canAccept = source["canAccept"];
	        this.cannotAccept = source["cannotAccept"];
	        this.pending = source["pending"];
	    }
	}
	export class CandidateTest {
	    testKey: string;
	    summary: string;
	    status: string;
	
	    static createFrom(source: any = {}) {
	        return new CandidateTest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	    }
	}
	export class CanonicalRequirement {
	    id: string;
	    name: string;
	    category: string;
	    description: string;
	    createdAt: string;
	    updatedAt: string;
	    memberCount: number;
	
	    static createFrom(source: any = {}) {
	        return new CanonicalRequirement(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.category = source["category"];
	        this.description = source["description"];
	        this.createdAt = source["createdAt"];
	        this.updatedAt = source["updatedAt"];
	        this.memberCount = source["memberCount"];
	    }
	}
	
	export class ValueCoverage {
	    valueId: string;
	    testKeys: string[];
	    tested: boolean;
	    runStatus: string;
	    isRequired: boolean;
	
	    static createFrom(source: any = {}) {
	        return new ValueCoverage(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.valueId = source["valueId"];
	        this.testKeys = source["testKeys"];
	        this.tested = source["tested"];
	        this.runStatus = source["runStatus"];
	        this.isRequired = source["isRequired"];
	    }
	}
	export class GroupCoverage {
	    groupId: string;
	    name: string;
	    total: number;
	    tested: number;
	    percent: number;
	
	    static createFrom(source: any = {}) {
	        return new GroupCoverage(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.groupId = source["groupId"];
	        this.name = source["name"];
	        this.total = source["total"];
	        this.tested = source["tested"];
	        this.percent = source["percent"];
	    }
	}
	export class CoverageReport {
	    versionId: string;
	    totalValues: number;
	    testedValues: number;
	    percent: number;
	    groups: GroupCoverage[];
	    values: Record<string, ValueCoverage>;
	
	    static createFrom(source: any = {}) {
	        return new CoverageReport(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.versionId = source["versionId"];
	        this.totalValues = source["totalValues"];
	        this.testedValues = source["testedValues"];
	        this.percent = source["percent"];
	        this.groups = this.convertValues(source["groups"], GroupCoverage);
	        this.values = this.convertValues(source["values"], ValueCoverage, true);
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
	export class EUICCSeedSummary {
	    features: number;
	    requirements: number;
	    tests: number;
	    versions: number;
	    changeRequests: number;
	    mappings: number;
	
	    static createFrom(source: any = {}) {
	        return new EUICCSeedSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.features = source["features"];
	        this.requirements = source["requirements"];
	        this.tests = source["tests"];
	        this.versions = source["versions"];
	        this.changeRequests = source["changeRequests"];
	        this.mappings = source["mappings"];
	    }
	}
	export class Gap {
	    groupName: string;
	    paramName: string;
	    valueId: string;
	    valueLabel: string;
	    valueKind: string;
	    errorCode: string;
	
	    static createFrom(source: any = {}) {
	        return new Gap(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.groupName = source["groupName"];
	        this.paramName = source["paramName"];
	        this.valueId = source["valueId"];
	        this.valueLabel = source["valueLabel"];
	        this.valueKind = source["valueKind"];
	        this.errorCode = source["errorCode"];
	    }
	}
	
	export class ImportSummary {
	    groups: number;
	    parameters: number;
	    values: number;
	    mappedTests: number;
	    skipped: number;
	    warnings: string[];
	
	    static createFrom(source: any = {}) {
	        return new ImportSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.groups = source["groups"];
	        this.parameters = source["parameters"];
	        this.values = source["values"];
	        this.mappedTests = source["mappedTests"];
	        this.skipped = source["skipped"];
	        this.warnings = source["warnings"];
	    }
	}
	export class NodeEdit {
	    kind: string;
	    canonicalId: string;
	    versionId: string;
	    groupId: string;
	    parameterId: string;
	    id: string;
	    name: string;
	    paramKind: string;
	    valueKind: string;
	    errorCode: string;
	    isRequired: boolean;
	    notes: string;
	    sortOrder: number;
	
	    static createFrom(source: any = {}) {
	        return new NodeEdit(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.kind = source["kind"];
	        this.canonicalId = source["canonicalId"];
	        this.versionId = source["versionId"];
	        this.groupId = source["groupId"];
	        this.parameterId = source["parameterId"];
	        this.id = source["id"];
	        this.name = source["name"];
	        this.paramKind = source["paramKind"];
	        this.valueKind = source["valueKind"];
	        this.errorCode = source["errorCode"];
	        this.isRequired = source["isRequired"];
	        this.notes = source["notes"];
	        this.sortOrder = source["sortOrder"];
	    }
	}
	export class PKCSSeedSummary {
	    features: number;
	    requirements: number;
	    tests: number;
	    versions: number;
	    changeRequests: number;
	    mappings: number;
	
	    static createFrom(source: any = {}) {
	        return new PKCSSeedSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.features = source["features"];
	        this.requirements = source["requirements"];
	        this.tests = source["tests"];
	        this.versions = source["versions"];
	        this.changeRequests = source["changeRequests"];
	        this.mappings = source["mappings"];
	    }
	}
	export class ParamValue {
	    id: string;
	    valueLabel: string;
	    valueKind: string;
	    errorCode: string;
	    isRequired: boolean;
	    notes: string;
	    sortOrder: number;
	
	    static createFrom(source: any = {}) {
	        return new ParamValue(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.valueLabel = source["valueLabel"];
	        this.valueKind = source["valueKind"];
	        this.errorCode = source["errorCode"];
	        this.isRequired = source["isRequired"];
	        this.notes = source["notes"];
	        this.sortOrder = source["sortOrder"];
	    }
	}
	export class Parameter {
	    id: string;
	    name: string;
	    kind: string;
	    description: string;
	    sortOrder: number;
	    values: ParamValue[];
	
	    static createFrom(source: any = {}) {
	        return new Parameter(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.kind = source["kind"];
	        this.description = source["description"];
	        this.sortOrder = source["sortOrder"];
	        this.values = this.convertValues(source["values"], ParamValue);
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
	export class ParamGroup {
	    id: string;
	    name: string;
	    sortOrder: number;
	    parameters: Parameter[];
	
	    static createFrom(source: any = {}) {
	        return new ParamGroup(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.sortOrder = source["sortOrder"];
	        this.parameters = this.convertValues(source["parameters"], Parameter);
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
	export class ParamModel {
	    versionId: string;
	    groups: ParamGroup[];
	
	    static createFrom(source: any = {}) {
	        return new ParamModel(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.versionId = source["versionId"];
	        this.groups = this.convertValues(source["groups"], ParamGroup);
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
	
	
	export class ProjectConfig {
	    projectKey: string;
	    role: string;
	    label: string;
	    sortOrder: number;
	
	    static createFrom(source: any = {}) {
	        return new ProjectConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.projectKey = source["projectKey"];
	        this.role = source["role"];
	        this.label = source["label"];
	        this.sortOrder = source["sortOrder"];
	    }
	}
	export class ProjectCoverageRow {
	    projectKey: string;
	    role: string;
	    label: string;
	    requirementCount: number;
	    functionsReused: number;
	    coveredValues: number;
	    totalValues: number;
	    percent: number;
	
	    static createFrom(source: any = {}) {
	        return new ProjectCoverageRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.projectKey = source["projectKey"];
	        this.role = source["role"];
	        this.label = source["label"];
	        this.requirementCount = source["requirementCount"];
	        this.functionsReused = source["functionsReused"];
	        this.coveredValues = source["coveredValues"];
	        this.totalValues = source["totalValues"];
	        this.percent = source["percent"];
	    }
	}
	export class ReuseRow {
	    canonicalId: string;
	    requirementKey: string;
	    projectKey: string;
	    summary: string;
	    status: string;
	    acceptedVersionId: string;
	
	    static createFrom(source: any = {}) {
	        return new ReuseRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.canonicalId = source["canonicalId"];
	        this.requirementKey = source["requirementKey"];
	        this.projectKey = source["projectKey"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.acceptedVersionId = source["acceptedVersionId"];
	    }
	}
	export class StaleMapping {
	    valueId: string;
	    valueLabel: string;
	    testKey: string;
	
	    static createFrom(source: any = {}) {
	        return new StaleMapping(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.valueId = source["valueId"];
	        this.valueLabel = source["valueLabel"];
	        this.testKey = source["testKey"];
	    }
	}
	
	export class Version {
	    id: string;
	    name: string;
	    status: string;
	    notes: string;
	    sortOrder: number;
	    createdAt: string;
	
	    static createFrom(source: any = {}) {
	        return new Version(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.status = source["status"];
	        this.notes = source["notes"];
	        this.sortOrder = source["sortOrder"];
	        this.createdAt = source["createdAt"];
	    }
	}
	export class VersionShare {
	    versionId: string;
	    versionName: string;
	    status: string;
	    memberCount: number;
	
	    static createFrom(source: any = {}) {
	        return new VersionShare(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.versionId = source["versionId"];
	        this.versionName = source["versionName"];
	        this.status = source["status"];
	        this.memberCount = source["memberCount"];
	    }
	}

}

export namespace coveragepublish {
	
	export class GroupResult {
	    groupId: string;
	    groupName: string;
	    containerKey: string;
	    created: boolean;
	    added: string[];
	    removed: string[];
	    error?: string;
	
	    static createFrom(source: any = {}) {
	        return new GroupResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.groupId = source["groupId"];
	        this.groupName = source["groupName"];
	        this.containerKey = source["containerKey"];
	        this.created = source["created"];
	        this.added = source["added"];
	        this.removed = source["removed"];
	        this.error = source["error"];
	    }
	}
	export class GroupStatus {
	    groupId: string;
	    groupName: string;
	    containerKey: string;
	    state: string;
	    localAdded: string[];
	    localRemoved: string[];
	    remoteAdded: string[];
	    remoteRemoved: string[];
	
	    static createFrom(source: any = {}) {
	        return new GroupStatus(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.groupId = source["groupId"];
	        this.groupName = source["groupName"];
	        this.containerKey = source["containerKey"];
	        this.state = source["state"];
	        this.localAdded = source["localAdded"];
	        this.localRemoved = source["localRemoved"];
	        this.remoteAdded = source["remoteAdded"];
	        this.remoteRemoved = source["remoteRemoved"];
	    }
	}
	export class Result {
	    created: number;
	    updated: number;
	    failed: number;
	    groups: GroupResult[];
	
	    static createFrom(source: any = {}) {
	        return new Result(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.created = source["created"];
	        this.updated = source["updated"];
	        this.failed = source["failed"];
	        this.groups = this.convertValues(source["groups"], GroupResult);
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

export namespace jira {
	
	export class BugDetail {
	    description: string;
	    defectOrigin: string;
	    defectAnalysis: string;
	    correctionDetails: string;
	    reporter: string;
	    severity: string;
	
	    static createFrom(source: any = {}) {
	        return new BugDetail(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.description = source["description"];
	        this.defectOrigin = source["defectOrigin"];
	        this.defectAnalysis = source["defectAnalysis"];
	        this.correctionDetails = source["correctionDetails"];
	        this.reporter = source["reporter"];
	        this.severity = source["severity"];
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
	export class FieldDef {
	    id: string;
	    name: string;
	    required: boolean;
	    type: string;
	    allowedValues: FieldOption[];
	
	    static createFrom(source: any = {}) {
	        return new FieldDef(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.required = source["required"];
	        this.type = source["type"];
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
	
	export class TestMeta {
	    created: string;
	    creator: string;
	    updated: string;
	    updatedBy: string;
	
	    static createFrom(source: any = {}) {
	        return new TestMeta(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.created = source["created"];
	        this.creator = source["creator"];
	        this.updated = source["updated"];
	        this.updatedBy = source["updatedBy"];
	    }
	}
	export class Transition {
	    id: string;
	    name: string;
	    to: string;
	    fields: FieldDef[];
	
	    static createFrom(source: any = {}) {
	        return new Transition(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.to = source["to"];
	        this.fields = this.convertValues(source["fields"], FieldDef);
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

export namespace main {
	
	export class BulkTransitionOptions {
	    currentStatusCounts: Record<string, number>;
	    reachableTargets: string[];
	
	    static createFrom(source: any = {}) {
	        return new BulkTransitionOptions(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.currentStatusCounts = source["currentStatusCounts"];
	        this.reachableTargets = source["reachableTargets"];
	    }
	}
	export class BulkTransitionSkip {
	    testKey: string;
	    reason: string;
	
	    static createFrom(source: any = {}) {
	        return new BulkTransitionSkip(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.reason = source["reason"];
	    }
	}
	export class BulkTransitionResult {
	    succeeded: string[];
	    skipped: BulkTransitionSkip[];
	    failed: testrepo.BulkFailure[];
	
	    static createFrom(source: any = {}) {
	        return new BulkTransitionResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.succeeded = source["succeeded"];
	        this.skipped = this.convertValues(source["skipped"], BulkTransitionSkip);
	        this.failed = this.convertValues(source["failed"], testrepo.BulkFailure);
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
	
	export class CrossProjectPreconditionPage {
	    preconditions: testrepo.Precondition[];
	    total: number;
	
	    static createFrom(source: any = {}) {
	        return new CrossProjectPreconditionPage(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.preconditions = this.convertValues(source["preconditions"], testrepo.Precondition);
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
	export class CrossProjectTest {
	    key: string;
	    summary: string;
	    status: string;
	    projectKey: string;
	
	    static createFrom(source: any = {}) {
	        return new CrossProjectTest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.projectKey = source["projectKey"];
	    }
	}
	export class CrossProjectTestPage {
	    tests: CrossProjectTest[];
	    total: number;
	
	    static createFrom(source: any = {}) {
	        return new CrossProjectTestPage(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.tests = this.convertValues(source["tests"], CrossProjectTest);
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
	export class Diagnostics {
	    version: string;
	    dbPath: string;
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
	        this.logPath = source["logPath"];
	        this.os = source["os"];
	        this.arch = source["arch"];
	        this.goVersion = source["goVersion"];
	        this.schemaVersion = source["schemaVersion"];
	        this.profileCount = source["profileCount"];
	        this.startupError = source["startupError"];
	    }
	}
	export class ExecutionExport {
	    path: string;
	    missing: string[];
	
	    static createFrom(source: any = {}) {
	        return new ExecutionExport(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.path = source["path"];
	        this.missing = source["missing"];
	    }
	}
	export class HealthInfo {
	    ok: boolean;
	    error: string;
	    dbPath: string;
	    logPath: string;
	
	    static createFrom(source: any = {}) {
	        return new HealthInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.ok = source["ok"];
	        this.error = source["error"];
	        this.dbPath = source["dbPath"];
	        this.logPath = source["logPath"];
	    }
	}
	export class JiraStepInfo {
	    count: number;
	    allBlank: boolean;
	
	    static createFrom(source: any = {}) {
	        return new JiraStepInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.count = source["count"];
	        this.allBlank = source["allBlank"];
	    }
	}
	export class SeriesStart {
	    session: reviewsession.Session;
	    refused: reviewsession.Refusal[];
	
	    static createFrom(source: any = {}) {
	        return new SeriesStart(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.session = this.convertValues(source["session"], reviewsession.Session);
	        this.refused = this.convertValues(source["refused"], reviewsession.Refusal);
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

export namespace reviewsession {
	
	export class Refusal {
	    key: string;
	    reason: string;
	
	    static createFrom(source: any = {}) {
	        return new Refusal(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.reason = source["reason"];
	    }
	}
	export class AddResult {
	    added: string[];
	    refused: Refusal[];
	
	    static createFrom(source: any = {}) {
	        return new AddResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.added = source["added"];
	        this.refused = this.convertValues(source["refused"], Refusal);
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
	export class CloseResult {
	    applied: string[];
	    skipped: Refusal[];
	
	    static createFrom(source: any = {}) {
	        return new CloseResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.applied = source["applied"];
	        this.skipped = this.convertValues(source["skipped"], Refusal);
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
	export class Decision {
	    decision: string;
	    targetStatus: string;
	    labels: string[];
	    fixVersions: string[];
	    remarks: string;
	
	    static createFrom(source: any = {}) {
	        return new Decision(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.decision = source["decision"];
	        this.targetStatus = source["targetStatus"];
	        this.labels = source["labels"];
	        this.fixVersions = source["fixVersions"];
	        this.remarks = source["remarks"];
	    }
	}
	export class Item {
	    testKey: string;
	    rank: number;
	    summary: string;
	    status: string;
	    decision: string;
	    targetStatus: string;
	    labels: string[];
	    fixVersions: string[];
	    remarks: string;
	    decidedAt: string;
	    appliedAt: string;
	    applyError: string;
	
	    static createFrom(source: any = {}) {
	        return new Item(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.rank = source["rank"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.decision = source["decision"];
	        this.targetStatus = source["targetStatus"];
	        this.labels = source["labels"];
	        this.fixVersions = source["fixVersions"];
	        this.remarks = source["remarks"];
	        this.decidedAt = source["decidedAt"];
	        this.appliedAt = source["appliedAt"];
	        this.applyError = source["applyError"];
	    }
	}
	
	export class SeriesSession {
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
	
	    static createFrom(source: any = {}) {
	        return new SeriesSession(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.title = source["title"];
	        this.state = source["state"];
	        this.createdAt = source["createdAt"];
	        this.closedAt = source["closedAt"];
	        this.items = source["items"];
	        this.approved = source["approved"];
	        this.rework = source["rework"];
	        this.deferred = source["deferred"];
	        this.undecided = source["undecided"];
	    }
	}
	export class Series {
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
	
	    static createFrom(source: any = {}) {
	        return new Series(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.title = source["title"];
	        this.cadence = source["cadence"];
	        this.filter = source["filter"];
	        this.facilitator = source["facilitator"];
	        this.participants = source["participants"];
	        this.eligibleStatuses = source["eligibleStatuses"];
	        this.targetPlan = source["targetPlan"];
	        this.approveStatus = source["approveStatus"];
	        this.approveLabels = source["approveLabels"];
	        this.approveFixVersions = source["approveFixVersions"];
	        this.reworkStatus = source["reworkStatus"];
	        this.reworkLabel = source["reworkLabel"];
	        this.createdAt = source["createdAt"];
	        this.updatedAt = source["updatedAt"];
	        this.sessionCount = source["sessionCount"];
	        this.sessions = this.convertValues(source["sessions"], SeriesSession);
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
	
	export class Session {
	    id: string;
	    title: string;
	    state: string;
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
	    confluencePageId: string;
	    seriesId: string;
	    itemCount: number;
	    decidedCount: number;
	    items: Item[];
	
	    static createFrom(source: any = {}) {
	        return new Session(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.title = source["title"];
	        this.state = source["state"];
	        this.facilitator = source["facilitator"];
	        this.participants = source["participants"];
	        this.eligibleStatuses = source["eligibleStatuses"];
	        this.targetPlan = source["targetPlan"];
	        this.approveStatus = source["approveStatus"];
	        this.approveLabels = source["approveLabels"];
	        this.approveFixVersions = source["approveFixVersions"];
	        this.reworkStatus = source["reworkStatus"];
	        this.reworkLabel = source["reworkLabel"];
	        this.notes = source["notes"];
	        this.createdAt = source["createdAt"];
	        this.updatedAt = source["updatedAt"];
	        this.closedAt = source["closedAt"];
	        this.confluencePageId = source["confluencePageId"];
	        this.seriesId = source["seriesId"];
	        this.itemCount = source["itemCount"];
	        this.decidedCount = source["decidedCount"];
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

export namespace spellcheck {
	
	export class Finding {
	    testKey: string;
	    field: string;
	    word: string;
	    snippet: string;
	    offset: number;
	    length: number;
	    suggestions: string[];
	
	    static createFrom(source: any = {}) {
	        return new Finding(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.field = source["field"];
	        this.word = source["word"];
	        this.snippet = source["snippet"];
	        this.offset = source["offset"];
	        this.length = source["length"];
	        this.suggestions = source["suggestions"];
	    }
	}

}

export namespace syncer {
	
	export class CommitCount {
	    kind: string;
	    count: number;
	
	    static createFrom(source: any = {}) {
	        return new CommitCount(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.kind = source["kind"];
	        this.count = source["count"];
	    }
	}
	export class SkippedCommit {
	    entityKey: string;
	    entityType: string;
	    reason: string;
	
	    static createFrom(source: any = {}) {
	        return new SkippedCommit(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.entityKey = source["entityKey"];
	        this.entityType = source["entityType"];
	        this.reason = source["reason"];
	    }
	}
	export class CreatedTest {
	    tempKey: string;
	    key: string;
	
	    static createFrom(source: any = {}) {
	        return new CreatedTest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.tempKey = source["tempKey"];
	        this.key = source["key"];
	    }
	}
	export class FailedCommit {
	    testKey: string;
	    error: string;
	
	    static createFrom(source: any = {}) {
	        return new FailedCommit(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.error = source["error"];
	    }
	}
	export class ConflictField {
	    pendingId: number;
	    entityType: string;
	    entityKey: string;
	    field: string;
	    label: string;
	    base: string;
	    remote: string;
	    mine: string;
	
	    static createFrom(source: any = {}) {
	        return new ConflictField(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.pendingId = source["pendingId"];
	        this.entityType = source["entityType"];
	        this.entityKey = source["entityKey"];
	        this.field = source["field"];
	        this.label = source["label"];
	        this.base = source["base"];
	        this.remote = source["remote"];
	        this.mine = source["mine"];
	    }
	}
	export class Conflict {
	    testKey: string;
	    testSummary: string;
	    baseVersion: string;
	    remoteVersion: string;
	    remoteDeleted: boolean;
	    fields: ConflictField[];
	
	    static createFrom(source: any = {}) {
	        return new Conflict(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.testSummary = source["testSummary"];
	        this.baseVersion = source["baseVersion"];
	        this.remoteVersion = source["remoteVersion"];
	        this.remoteDeleted = source["remoteDeleted"];
	        this.fields = this.convertValues(source["fields"], ConflictField);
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
	export class CommitResult {
	    succeeded: string[];
	    conflicted: Conflict[];
	    failed: FailedCommit[];
	    created: CreatedTest[];
	    skipped: SkippedCommit[];
	    counts: CommitCount[];
	
	    static createFrom(source: any = {}) {
	        return new CommitResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.succeeded = source["succeeded"];
	        this.conflicted = this.convertValues(source["conflicted"], Conflict);
	        this.failed = this.convertValues(source["failed"], FailedCommit);
	        this.created = this.convertValues(source["created"], CreatedTest);
	        this.skipped = this.convertValues(source["skipped"], SkippedCommit);
	        this.counts = this.convertValues(source["counts"], CommitCount);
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

export namespace testrepo {
	
	export class AllocateResult {
	    added: string[];
	    alreadyMembers: string[];
	
	    static createFrom(source: any = {}) {
	        return new AllocateResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.added = source["added"];
	        this.alreadyMembers = source["alreadyMembers"];
	    }
	}
	export class AllureExport {
	    path: string;
	    tests: number;
	    pending: number;
	    changed: number;
	    left: number;
	
	    static createFrom(source: any = {}) {
	        return new AllureExport(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.path = source["path"];
	        this.tests = source["tests"];
	        this.pending = source["pending"];
	        this.changed = source["changed"];
	        this.left = source["left"];
	    }
	}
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
	export class Bucket {
	    label: string;
	    count: number;
	
	    static createFrom(source: any = {}) {
	        return new Bucket(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.label = source["label"];
	        this.count = source["count"];
	    }
	}
	export class Bug {
	    key: string;
	    projectKey: string;
	    issueType: string;
	    summary: string;
	    status: string;
	    priority: string;
	    updated: string;
	
	    static createFrom(source: any = {}) {
	        return new Bug(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.projectKey = source["projectKey"];
	        this.issueType = source["issueType"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.priority = source["priority"];
	        this.updated = source["updated"];
	    }
	}
	export class BugTest {
	    key: string;
	    project: string;
	    summary: string;
	    status: string;
	    runStatus: string;
	
	    static createFrom(source: any = {}) {
	        return new BugTest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.project = source["project"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.runStatus = source["runStatus"];
	    }
	}
	export class BugWithTests {
	    key: string;
	    projectKey: string;
	    issueType: string;
	    summary: string;
	    status: string;
	    priority: string;
	    updated: string;
	    testKeys: string[];
	
	    static createFrom(source: any = {}) {
	        return new BugWithTests(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.projectKey = source["projectKey"];
	        this.issueType = source["issueType"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.priority = source["priority"];
	        this.updated = source["updated"];
	        this.testKeys = source["testKeys"];
	    }
	}
	export class BulkEdit {
	    operation: string;
	    field: string;
	    value: string;
	
	    static createFrom(source: any = {}) {
	        return new BulkEdit(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.operation = source["operation"];
	        this.field = source["field"];
	        this.value = source["value"];
	    }
	}
	export class BulkFailure {
	    testKey: string;
	    error: string;
	
	    static createFrom(source: any = {}) {
	        return new BulkFailure(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.error = source["error"];
	    }
	}
	export class BulkEditResult {
	    succeeded: string[];
	    failed: BulkFailure[];
	
	    static createFrom(source: any = {}) {
	        return new BulkEditResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.succeeded = source["succeeded"];
	        this.failed = this.convertValues(source["failed"], BulkFailure);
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
	
	export class ChildExecRun {
	    testKey: string;
	    summary: string;
	    status: string;
	    runStatus: string;
	    startedAt: string;
	    finishedAt: string;
	    executedBy: string;
	    environment: string;
	    fixVersions: string[];
	    defects: string[];
	    comment: string;
	    execKey: string;
	    execSummary: string;
	
	    static createFrom(source: any = {}) {
	        return new ChildExecRun(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.runStatus = source["runStatus"];
	        this.startedAt = source["startedAt"];
	        this.finishedAt = source["finishedAt"];
	        this.executedBy = source["executedBy"];
	        this.environment = source["environment"];
	        this.fixVersions = source["fixVersions"];
	        this.defects = source["defects"];
	        this.comment = source["comment"];
	        this.execKey = source["execKey"];
	        this.execSummary = source["execSummary"];
	    }
	}
	export class ConflictDecision {
	    pendingId: number;
	    entityType: string;
	    entityKey: string;
	    field: string;
	    choice: string;
	    remoteValue: string;
	
	    static createFrom(source: any = {}) {
	        return new ConflictDecision(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.pendingId = source["pendingId"];
	        this.entityType = source["entityType"];
	        this.entityKey = source["entityKey"];
	        this.field = source["field"];
	        this.choice = source["choice"];
	        this.remoteValue = source["remoteValue"];
	    }
	}
	export class Container {
	    key: string;
	    kind: string;
	    summary: string;
	    status: string;
	    parentKey: string;
	    parentSummary: string;
	    issueType: string;
	    labels: string[];
	    environments: string[];
	    fixVersions: string[];
	    created: string;
	    updated: string;
	    resolved: string;
	    description: string;
	
	    static createFrom(source: any = {}) {
	        return new Container(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.kind = source["kind"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.parentKey = source["parentKey"];
	        this.parentSummary = source["parentSummary"];
	        this.issueType = source["issueType"];
	        this.labels = source["labels"];
	        this.environments = source["environments"];
	        this.fixVersions = source["fixVersions"];
	        this.created = source["created"];
	        this.updated = source["updated"];
	        this.resolved = source["resolved"];
	        this.description = source["description"];
	    }
	}
	export class ContainerMembership {
	    key: string;
	    kind: string;
	    summary: string;
	    status: string;
	    runStatus: string;
	
	    static createFrom(source: any = {}) {
	        return new ContainerMembership(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.kind = source["kind"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.runStatus = source["runStatus"];
	    }
	}
	export class CreateContainerResult {
	    tempKey: string;
	    added: number;
	
	    static createFrom(source: any = {}) {
	        return new CreateContainerResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.tempKey = source["tempKey"];
	        this.added = source["added"];
	    }
	}
	export class CustomFieldValue {
	    fieldId: string;
	    name: string;
	    type: string;
	    value: string;
	    scope: string;
	
	    static createFrom(source: any = {}) {
	        return new CustomFieldValue(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.fieldId = source["fieldId"];
	        this.name = source["name"];
	        this.type = source["type"];
	        this.value = source["value"];
	        this.scope = source["scope"];
	    }
	}
	export class DatasetParameter {
	    name: string;
	    combinatorial: boolean;
	    id?: number;
	    type?: string;
	    options?: string[];
	    listScope?: string;
	    listId?: number;
	
	    static createFrom(source: any = {}) {
	        return new DatasetParameter(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.combinatorial = source["combinatorial"];
	        this.id = source["id"];
	        this.type = source["type"];
	        this.options = source["options"];
	        this.listScope = source["listScope"];
	        this.listId = source["listId"];
	    }
	}
	export class Dataset {
	    parameters: DatasetParameter[];
	    rows: string[][];
	
	    static createFrom(source: any = {}) {
	        return new Dataset(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.parameters = this.convertValues(source["parameters"], DatasetParameter);
	        this.rows = source["rows"];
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
	export class DatasetCatalogDefinition {
	    testKey: string;
	    scopeKind: string;
	    contextKey: string;
	    contextSummary: string;
	    parameters: DatasetParameter[];
	    rows: string[][];
	    metadataComplete: boolean;
	
	    static createFrom(source: any = {}) {
	        return new DatasetCatalogDefinition(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.scopeKind = source["scopeKind"];
	        this.contextKey = source["contextKey"];
	        this.contextSummary = source["contextSummary"];
	        this.parameters = this.convertValues(source["parameters"], DatasetParameter);
	        this.rows = source["rows"];
	        this.metadataComplete = source["metadataComplete"];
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
	export class DatasetCatalogExecPlan {
	    execKey: string;
	    planKey: string;
	
	    static createFrom(source: any = {}) {
	        return new DatasetCatalogExecPlan(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.execKey = source["execKey"];
	        this.planKey = source["planKey"];
	    }
	}
	export class DatasetCatalogUsage {
	    testKey: string;
	    containerKind: string;
	    containerKey: string;
	    containerSummary: string;
	
	    static createFrom(source: any = {}) {
	        return new DatasetCatalogUsage(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.containerKind = source["containerKind"];
	        this.containerKey = source["containerKey"];
	        this.containerSummary = source["containerSummary"];
	    }
	}
	export class DatasetCatalogTestSummary {
	    testKey: string;
	    summary: string;
	    projectKey: string;
	    external: boolean;
	    internalOpenable: boolean;
	    defaultParameterCount: number;
	    defaultRowCount: number;
	    planCount: number;
	    executionCount: number;
	    overrideCount: number;
	
	    static createFrom(source: any = {}) {
	        return new DatasetCatalogTestSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.summary = source["summary"];
	        this.projectKey = source["projectKey"];
	        this.external = source["external"];
	        this.internalOpenable = source["internalOpenable"];
	        this.defaultParameterCount = source["defaultParameterCount"];
	        this.defaultRowCount = source["defaultRowCount"];
	        this.planCount = source["planCount"];
	        this.executionCount = source["executionCount"];
	        this.overrideCount = source["overrideCount"];
	    }
	}
	export class DatasetCatalogDetail {
	    test: DatasetCatalogTestSummary;
	    definitions: DatasetCatalogDefinition[];
	    usages: DatasetCatalogUsage[];
	    execPlans: DatasetCatalogExecPlan[];
	
	    static createFrom(source: any = {}) {
	        return new DatasetCatalogDetail(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.test = this.convertValues(source["test"], DatasetCatalogTestSummary);
	        this.definitions = this.convertValues(source["definitions"], DatasetCatalogDefinition);
	        this.usages = this.convertValues(source["usages"], DatasetCatalogUsage);
	        this.execPlans = this.convertValues(source["execPlans"], DatasetCatalogExecPlan);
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
	
	export class DatasetCatalogState {
	    activeGeneration: number;
	    lastSyncedAt: string;
	    ownedTestCount: number;
	    externalTestCount: number;
	    relationshipCount: number;
	    testGroupCount: number;
	    definitionCount: number;
	
	    static createFrom(source: any = {}) {
	        return new DatasetCatalogState(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.activeGeneration = source["activeGeneration"];
	        this.lastSyncedAt = source["lastSyncedAt"];
	        this.ownedTestCount = source["ownedTestCount"];
	        this.externalTestCount = source["externalTestCount"];
	        this.relationshipCount = source["relationshipCount"];
	        this.testGroupCount = source["testGroupCount"];
	        this.definitionCount = source["definitionCount"];
	    }
	}
	export class DatasetCatalogPage {
	    state?: DatasetCatalogState;
	    tests: DatasetCatalogTestSummary[];
	    total: number;
	
	    static createFrom(source: any = {}) {
	        return new DatasetCatalogPage(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.state = this.convertValues(source["state"], DatasetCatalogState);
	        this.tests = this.convertValues(source["tests"], DatasetCatalogTestSummary);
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
	export class DatasetCatalogQuery {
	    search: string;
	    scope: string;
	    ownership: string;
	    limit: number;
	    offset: number;
	
	    static createFrom(source: any = {}) {
	        return new DatasetCatalogQuery(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.search = source["search"];
	        this.scope = source["scope"];
	        this.ownership = source["ownership"];
	        this.limit = source["limit"];
	        this.offset = source["offset"];
	    }
	}
	
	
	
	
	export class DeallocateResult {
	    removed: string[];
	    notMembers: string[];
	
	    static createFrom(source: any = {}) {
	        return new DeallocateResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.removed = source["removed"];
	        this.notMembers = source["notMembers"];
	    }
	}
	export class DuplicateMember {
	    key: string;
	    summary: string;
	    description: string;
	    status: string;
	    folderId: string;
	
	    static createFrom(source: any = {}) {
	        return new DuplicateMember(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.description = source["description"];
	        this.status = source["status"];
	        this.folderId = source["folderId"];
	    }
	}
	export class DuplicateGroup {
	    normalizedSummary: string;
	    displaySummary: string;
	    stepsVerdict: string;
	    members: DuplicateMember[];
	
	    static createFrom(source: any = {}) {
	        return new DuplicateGroup(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.normalizedSummary = source["normalizedSummary"];
	        this.displaySummary = source["displaySummary"];
	        this.stepsVerdict = source["stepsVerdict"];
	        this.members = this.convertValues(source["members"], DuplicateMember);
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
	
	export class DuplicateReport {
	    groups: DuplicateGroup[];
	    groupCount: number;
	    testCount: number;
	    stepsIdentical: number;
	    stepsDiffer: number;
	    stepsUnscanned: number;
	    excluded: number;
	    scannedAt: string;
	
	    static createFrom(source: any = {}) {
	        return new DuplicateReport(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.groups = this.convertValues(source["groups"], DuplicateGroup);
	        this.groupCount = source["groupCount"];
	        this.testCount = source["testCount"];
	        this.stepsIdentical = source["stepsIdentical"];
	        this.stepsDiffer = source["stepsDiffer"];
	        this.stepsUnscanned = source["stepsUnscanned"];
	        this.excluded = source["excluded"];
	        this.scannedAt = source["scannedAt"];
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
	export class RunRollup {
	    passed: number;
	    failed: number;
	    notRun: number;
	    executing: number;
	    aborted: number;
	    blocked: number;
	    total: number;
	    execCount: number;
	
	    static createFrom(source: any = {}) {
	        return new RunRollup(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.passed = source["passed"];
	        this.failed = source["failed"];
	        this.notRun = source["notRun"];
	        this.executing = source["executing"];
	        this.aborted = source["aborted"];
	        this.blocked = source["blocked"];
	        this.total = source["total"];
	        this.execCount = source["execCount"];
	    }
	}
	export class ExecChild {
	    key: string;
	    summary: string;
	    status: string;
	    rollup: RunRollup;
	
	    static createFrom(source: any = {}) {
	        return new ExecChild(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.rollup = this.convertValues(source["rollup"], RunRollup);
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
	export class ExecChildRefusal {
	    key: string;
	    reason: string;
	
	    static createFrom(source: any = {}) {
	        return new ExecChildRefusal(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.reason = source["reason"];
	    }
	}
	export class ExecChildResult {
	    changed: string[];
	    skipped: string[];
	    refused: ExecChildRefusal[];
	
	    static createFrom(source: any = {}) {
	        return new ExecChildResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.changed = source["changed"];
	        this.skipped = source["skipped"];
	        this.refused = this.convertValues(source["refused"], ExecChildRefusal);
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
	export class ExecMemberRun {
	    testKey: string;
	    summary: string;
	    status: string;
	    runStatus: string;
	    startedAt: string;
	    finishedAt: string;
	    executedBy: string;
	    environment: string;
	    fixVersions: string[];
	    defects: string[];
	    comment: string;
	
	    static createFrom(source: any = {}) {
	        return new ExecMemberRun(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.runStatus = source["runStatus"];
	        this.startedAt = source["startedAt"];
	        this.finishedAt = source["finishedAt"];
	        this.executedBy = source["executedBy"];
	        this.environment = source["environment"];
	        this.fixVersions = source["fixVersions"];
	        this.defects = source["defects"];
	        this.comment = source["comment"];
	    }
	}
	export class Folder {
	    id: string;
	    parentId: string;
	    name: string;
	    xrayId: string;
	    testCount: number;
	    totalTestCount: number;
	
	    static createFrom(source: any = {}) {
	        return new Folder(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.parentId = source["parentId"];
	        this.name = source["name"];
	        this.xrayId = source["xrayId"];
	        this.testCount = source["testCount"];
	        this.totalTestCount = source["totalTestCount"];
	    }
	}
	export class FolderMismatch {
	    summary: string;
	    referenceFolder: string;
	    targetFolder: string;
	
	    static createFrom(source: any = {}) {
	        return new FolderMismatch(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.summary = source["summary"];
	        this.referenceFolder = source["referenceFolder"];
	        this.targetFolder = source["targetFolder"];
	    }
	}
	export class GapTest {
	    summary: string;
	    description: string;
	    priority: string;
	    labels: string[];
	    components: string[];
	    folder: string;
	
	    static createFrom(source: any = {}) {
	        return new GapTest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.summary = source["summary"];
	        this.description = source["description"];
	        this.priority = source["priority"];
	        this.labels = source["labels"];
	        this.components = source["components"];
	        this.folder = source["folder"];
	    }
	}
	export class GapResult {
	    referenceSource: string;
	    referenceCount: number;
	    targetCount: number;
	    matched: number;
	    missingFromReference: GapTest[];
	    missingFromTarget: GapTest[];
	    threeWay: boolean;
	    projectCount: number;
	    missingFromProject: GapTest[];
	    folderMismatches: FolderMismatch[];
	
	    static createFrom(source: any = {}) {
	        return new GapResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.referenceSource = source["referenceSource"];
	        this.referenceCount = source["referenceCount"];
	        this.targetCount = source["targetCount"];
	        this.matched = source["matched"];
	        this.missingFromReference = this.convertValues(source["missingFromReference"], GapTest);
	        this.missingFromTarget = this.convertValues(source["missingFromTarget"], GapTest);
	        this.threeWay = source["threeWay"];
	        this.projectCount = source["projectCount"];
	        this.missingFromProject = this.convertValues(source["missingFromProject"], GapTest);
	        this.folderMismatches = this.convertValues(source["folderMismatches"], FolderMismatch);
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
	
	export class ImportError {
	    row: number;
	    message: string;
	
	    static createFrom(source: any = {}) {
	        return new ImportError(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.row = source["row"];
	        this.message = source["message"];
	    }
	}
	export class ImportMapping {
	    key: string;
	    summary: string;
	    description: string;
	    priority: string;
	    labels: string;
	    components: string;
	    folder: string;
	    action: string;
	    data: string;
	    expected: string;
	    testType: string;
	    cucumberScenario: string;
	    cucumberType: string;
	    genericDefinition: string;
	    requirements: string;
	    existing: string;
	
	    static createFrom(source: any = {}) {
	        return new ImportMapping(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.description = source["description"];
	        this.priority = source["priority"];
	        this.labels = source["labels"];
	        this.components = source["components"];
	        this.folder = source["folder"];
	        this.action = source["action"];
	        this.data = source["data"];
	        this.expected = source["expected"];
	        this.testType = source["testType"];
	        this.cucumberScenario = source["cucumberScenario"];
	        this.cucumberType = source["cucumberType"];
	        this.genericDefinition = source["genericDefinition"];
	        this.requirements = source["requirements"];
	        this.existing = source["existing"];
	    }
	}
	export class UnknownComponent {
	    name: string;
	    suggestion: string;
	
	    static createFrom(source: any = {}) {
	        return new UnknownComponent(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.suggestion = source["suggestion"];
	    }
	}
	export class ImportRowPlan {
	    row: number;
	    key: string;
	    summary: string;
	    action: string;
	    fields: string[];
	    stepsAdded: number;
	    stepsChanged: number;
	    stepsRemoved: number;
	
	    static createFrom(source: any = {}) {
	        return new ImportRowPlan(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.row = source["row"];
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.action = source["action"];
	        this.fields = source["fields"];
	        this.stepsAdded = source["stepsAdded"];
	        this.stepsChanged = source["stepsChanged"];
	        this.stepsRemoved = source["stepsRemoved"];
	    }
	}
	export class ImportResult {
	    created: number;
	    updated: number;
	    unchanged: number;
	    skipped: number;
	    errors: ImportError[];
	    rows: ImportRowPlan[];
	    unknownComponents: UnknownComponent[];
	
	    static createFrom(source: any = {}) {
	        return new ImportResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.created = source["created"];
	        this.updated = source["updated"];
	        this.unchanged = source["unchanged"];
	        this.skipped = source["skipped"];
	        this.errors = this.convertValues(source["errors"], ImportError);
	        this.rows = this.convertValues(source["rows"], ImportRowPlan);
	        this.unknownComponents = this.convertValues(source["unknownComponents"], UnknownComponent);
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
	
	export class JUnitIterationCandidate {
	    iterationId: string;
	    parameters: backend.IterationParameter[];
	    currentRun: string;
	
	    static createFrom(source: any = {}) {
	        return new JUnitIterationCandidate(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.iterationId = source["iterationId"];
	        this.parameters = this.convertValues(source["parameters"], backend.IterationParameter);
	        this.currentRun = source["currentRun"];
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
	export class JUnitMapping {
	    testcase: string;
	    testKey: string;
	    summary: string;
	    result: string;
	    included: boolean;
	    reason: string;
	    datasetSourceKind: string;
	    datasetSourceKey: string;
	    candidateIterations: JUnitIterationCandidate[];
	    match?: JUnitMatch;
	
	    static createFrom(source: any = {}) {
	        return new JUnitMapping(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testcase = source["testcase"];
	        this.testKey = source["testKey"];
	        this.summary = source["summary"];
	        this.result = source["result"];
	        this.included = source["included"];
	        this.reason = source["reason"];
	        this.datasetSourceKind = source["datasetSourceKind"];
	        this.datasetSourceKey = source["datasetSourceKey"];
	        this.candidateIterations = this.convertValues(source["candidateIterations"], JUnitIterationCandidate);
	        this.match = this.convertValues(source["match"], JUnitMatch);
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
	export class JUnitSkip {
	    testcase: string;
	    reason: string;
	
	    static createFrom(source: any = {}) {
	        return new JUnitSkip(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testcase = source["testcase"];
	        this.reason = source["reason"];
	    }
	}
	export class JUnitMatch {
	    testcase: string;
	    testKey: string;
	    summary: string;
	    result: string;
	    currentRun: string;
	    targetKind: string;
	    iterationId: string;
	    parameters: backend.IterationParameter[];
	    datasetSourceKind: string;
	    datasetSourceKey: string;
	
	    static createFrom(source: any = {}) {
	        return new JUnitMatch(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testcase = source["testcase"];
	        this.testKey = source["testKey"];
	        this.summary = source["summary"];
	        this.result = source["result"];
	        this.currentRun = source["currentRun"];
	        this.targetKind = source["targetKind"];
	        this.iterationId = source["iterationId"];
	        this.parameters = this.convertValues(source["parameters"], backend.IterationParameter);
	        this.datasetSourceKind = source["datasetSourceKind"];
	        this.datasetSourceKey = source["datasetSourceKey"];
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
	export class JUnitImportPreview {
	    execKey: string;
	    total: number;
	    matched: JUnitMatch[];
	    skipped: JUnitSkip[];
	    mappings: JUnitMapping[];
	
	    static createFrom(source: any = {}) {
	        return new JUnitImportPreview(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.execKey = source["execKey"];
	        this.total = source["total"];
	        this.matched = this.convertValues(source["matched"], JUnitMatch);
	        this.skipped = this.convertValues(source["skipped"], JUnitSkip);
	        this.mappings = this.convertValues(source["mappings"], JUnitMapping);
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
	
	
	
	export class JUnitNewExecRow {
	    testcase: string;
	    testKey: string;
	    summary: string;
	    result: string;
	    create: boolean;
	    targetKind: string;
	    parameters: backend.IterationParameter[];
	    datasetSourceKind: string;
	    datasetSourceKey: string;
	    reason: string;
	    candidateIterations: JUnitIterationCandidate[];
	
	    static createFrom(source: any = {}) {
	        return new JUnitNewExecRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testcase = source["testcase"];
	        this.testKey = source["testKey"];
	        this.summary = source["summary"];
	        this.result = source["result"];
	        this.create = source["create"];
	        this.targetKind = source["targetKind"];
	        this.parameters = this.convertValues(source["parameters"], backend.IterationParameter);
	        this.datasetSourceKind = source["datasetSourceKind"];
	        this.datasetSourceKey = source["datasetSourceKey"];
	        this.reason = source["reason"];
	        this.candidateIterations = this.convertValues(source["candidateIterations"], JUnitIterationCandidate);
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
	export class JUnitNewExecPreview {
	    total: number;
	    rows: JUnitNewExecRow[];
	    skipped: JUnitSkip[];
	
	    static createFrom(source: any = {}) {
	        return new JUnitNewExecPreview(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.total = source["total"];
	        this.rows = this.convertValues(source["rows"], JUnitNewExecRow);
	        this.skipped = this.convertValues(source["skipped"], JUnitSkip);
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
	export class JUnitNewExecResult {
	    execKey: string;
	    created: number;
	    allocated: number;
	    resultsSet: number;
	    failed: string[];
	
	    static createFrom(source: any = {}) {
	        return new JUnitNewExecResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.execKey = source["execKey"];
	        this.created = source["created"];
	        this.allocated = source["allocated"];
	        this.resultsSet = source["resultsSet"];
	        this.failed = source["failed"];
	    }
	}
	
	
	export class TestCase {
	    key: string;
	    id: string;
	    summary: string;
	    description: string;
	    status: string;
	    priority: string;
	    labels: string[];
	    components: string[];
	    updated: string;
	    folderId: string;
	    execType: string;
	    fixVersions: string[];
	    cucumberScenario: string;
	    cucumberType: string;
	    genericDefinition: string;
	
	    static createFrom(source: any = {}) {
	        return new TestCase(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.id = source["id"];
	        this.summary = source["summary"];
	        this.description = source["description"];
	        this.status = source["status"];
	        this.priority = source["priority"];
	        this.labels = source["labels"];
	        this.components = source["components"];
	        this.updated = source["updated"];
	        this.folderId = source["folderId"];
	        this.execType = source["execType"];
	        this.fixVersions = source["fixVersions"];
	        this.cucumberScenario = source["cucumberScenario"];
	        this.cucumberType = source["cucumberType"];
	        this.genericDefinition = source["genericDefinition"];
	    }
	}
	export class Page {
	    tests: TestCase[];
	    total: number;
	
	    static createFrom(source: any = {}) {
	        return new Page(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.tests = this.convertValues(source["tests"], TestCase);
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
	export class PendingChange {
	    id: number;
	    entityType: string;
	    entityKey: string;
	    field: string;
	    beforeVal: string;
	    afterVal: string;
	    baseVersion: string;
	    createdAt: string;
	    transitionFields: string;
	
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
	        this.transitionFields = source["transitionFields"];
	    }
	}
	export class Precondition {
	    key: string;
	    summary: string;
	    type: string;
	    description: string;
	    condition: string;
	    status: string;
	
	    static createFrom(source: any = {}) {
	        return new Precondition(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.type = source["type"];
	        this.description = source["description"];
	        this.condition = source["condition"];
	        this.status = source["status"];
	    }
	}
	export class PreconditionDuplicateMember {
	    key: string;
	    summary: string;
	    type: string;
	    condition: string;
	    description: string;
	    testCount: number;
	
	    static createFrom(source: any = {}) {
	        return new PreconditionDuplicateMember(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.type = source["type"];
	        this.condition = source["condition"];
	        this.description = source["description"];
	        this.testCount = source["testCount"];
	    }
	}
	export class PreconditionDuplicateGroup {
	    normalizedSummary: string;
	    displaySummary: string;
	    definitionVerdict: string;
	    members: PreconditionDuplicateMember[];
	
	    static createFrom(source: any = {}) {
	        return new PreconditionDuplicateGroup(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.normalizedSummary = source["normalizedSummary"];
	        this.displaySummary = source["displaySummary"];
	        this.definitionVerdict = source["definitionVerdict"];
	        this.members = this.convertValues(source["members"], PreconditionDuplicateMember);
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
	
	export class PreconditionDuplicateReport {
	    groups: PreconditionDuplicateGroup[];
	    groupCount: number;
	    preconditionCount: number;
	    definitionIdentical: number;
	    definitionDiffer: number;
	    excluded: number;
	    scannedAt: string;
	
	    static createFrom(source: any = {}) {
	        return new PreconditionDuplicateReport(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.groups = this.convertValues(source["groups"], PreconditionDuplicateGroup);
	        this.groupCount = source["groupCount"];
	        this.preconditionCount = source["preconditionCount"];
	        this.definitionIdentical = source["definitionIdentical"];
	        this.definitionDiffer = source["definitionDiffer"];
	        this.excluded = source["excluded"];
	        this.scannedAt = source["scannedAt"];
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
	export class PreconditionImportMapping {
	    summary: string;
	    type: string;
	    condition: string;
	    description: string;
	    labels: string;
	
	    static createFrom(source: any = {}) {
	        return new PreconditionImportMapping(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.summary = source["summary"];
	        this.type = source["type"];
	        this.condition = source["condition"];
	        this.description = source["description"];
	        this.labels = source["labels"];
	    }
	}
	export class PreconditionImportRow {
	    row: number;
	    summary: string;
	    type: string;
	    status: string;
	
	    static createFrom(source: any = {}) {
	        return new PreconditionImportRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.row = source["row"];
	        this.summary = source["summary"];
	        this.type = source["type"];
	        this.status = source["status"];
	    }
	}
	export class PreconditionImportResult {
	    created: number;
	    newCount: number;
	    existingCount: number;
	    rows: PreconditionImportRow[];
	    errors: ImportError[];
	    unknownTypes: string[];
	
	    static createFrom(source: any = {}) {
	        return new PreconditionImportResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.created = source["created"];
	        this.newCount = source["newCount"];
	        this.existingCount = source["existingCount"];
	        this.rows = this.convertValues(source["rows"], PreconditionImportRow);
	        this.errors = this.convertValues(source["errors"], ImportError);
	        this.unknownTypes = source["unknownTypes"];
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
	
	export class PreconditionTest {
	    key: string;
	    summary: string;
	    status: string;
	
	    static createFrom(source: any = {}) {
	        return new PreconditionTest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	    }
	}
	export class PreconditionUsage {
	    key: string;
	    summary: string;
	    type: string;
	    description: string;
	    condition: string;
	    status: string;
	    testCount: number;
	
	    static createFrom(source: any = {}) {
	        return new PreconditionUsage(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.type = source["type"];
	        this.description = source["description"];
	        this.condition = source["condition"];
	        this.status = source["status"];
	        this.testCount = source["testCount"];
	    }
	}
	export class Query {
	    search: string;
	    status: string;
	    folderId: string;
	    containerKey: string;
	    component: string;
	    execType: string;
	    review: string;
	    sortBy: string;
	    desc: boolean;
	    limit: number;
	    offset: number;
	
	    static createFrom(source: any = {}) {
	        return new Query(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.search = source["search"];
	        this.status = source["status"];
	        this.folderId = source["folderId"];
	        this.containerKey = source["containerKey"];
	        this.component = source["component"];
	        this.execType = source["execType"];
	        this.review = source["review"];
	        this.sortBy = source["sortBy"];
	        this.desc = source["desc"];
	        this.limit = source["limit"];
	        this.offset = source["offset"];
	    }
	}
	export class ReqReqLink {
	    fromKey: string;
	    toKey: string;
	    linkType: string;
	    linkId: string;
	
	    static createFrom(source: any = {}) {
	        return new ReqReqLink(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.fromKey = source["fromKey"];
	        this.toKey = source["toKey"];
	        this.linkType = source["linkType"];
	        this.linkId = source["linkId"];
	    }
	}
	export class Requirement {
	    key: string;
	    projectKey: string;
	    issueType: string;
	    summary: string;
	    status: string;
	    updated: string;
	    priority: string;
	    components: string;
	    fixVersions: string;
	    sprint: string;
	    description: string;
	    epicKey: string;
	
	    static createFrom(source: any = {}) {
	        return new Requirement(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.projectKey = source["projectKey"];
	        this.issueType = source["issueType"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.updated = source["updated"];
	        this.priority = source["priority"];
	        this.components = source["components"];
	        this.fixVersions = source["fixVersions"];
	        this.sprint = source["sprint"];
	        this.description = source["description"];
	        this.epicKey = source["epicKey"];
	    }
	}
	export class RequirementCoverage {
	    key: string;
	    projectKey: string;
	    issueType: string;
	    summary: string;
	    status: string;
	    testCount: number;
	    coverage: string;
	    priority: string;
	    components: string;
	    fixVersions: string;
	    sprint: string;
	    description: string;
	    epicKey: string;
	
	    static createFrom(source: any = {}) {
	        return new RequirementCoverage(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.projectKey = source["projectKey"];
	        this.issueType = source["issueType"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.testCount = source["testCount"];
	        this.coverage = source["coverage"];
	        this.priority = source["priority"];
	        this.components = source["components"];
	        this.fixVersions = source["fixVersions"];
	        this.sprint = source["sprint"];
	        this.description = source["description"];
	        this.epicKey = source["epicKey"];
	    }
	}
	export class RequirementImportRow {
	    summary: string;
	    description: string;
	    priority: string;
	    components: string;
	    fixVersions: string;
	    status: string;
	
	    static createFrom(source: any = {}) {
	        return new RequirementImportRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.summary = source["summary"];
	        this.description = source["description"];
	        this.priority = source["priority"];
	        this.components = source["components"];
	        this.fixVersions = source["fixVersions"];
	        this.status = source["status"];
	    }
	}
	export class RequirementImportPreview {
	    rows: RequirementImportRow[];
	    newCount: number;
	    existingCount: number;
	
	    static createFrom(source: any = {}) {
	        return new RequirementImportPreview(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.rows = this.convertValues(source["rows"], RequirementImportRow);
	        this.newCount = source["newCount"];
	        this.existingCount = source["existingCount"];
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
	export class RequirementImportResult {
	    created: number;
	    skippedExisting: number;
	    errors: ImportError[];
	
	    static createFrom(source: any = {}) {
	        return new RequirementImportResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.created = source["created"];
	        this.skippedExisting = source["skippedExisting"];
	        this.errors = this.convertValues(source["errors"], ImportError);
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
	
	export class RequirementSource {
	    projectKey: string;
	    issueTypes: string;
	    scopeJql: string;
	
	    static createFrom(source: any = {}) {
	        return new RequirementSource(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.projectKey = source["projectKey"];
	        this.issueTypes = source["issueTypes"];
	        this.scopeJql = source["scopeJql"];
	    }
	}
	export class RequirementTest {
	    key: string;
	    summary: string;
	    status: string;
	    runStatus: string;
	
	    static createFrom(source: any = {}) {
	        return new RequirementTest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.runStatus = source["runStatus"];
	    }
	}
	export class Review {
	    verdict: string;
	    reviewer: string;
	    note: string;
	    reviewedAt: string;
	
	    static createFrom(source: any = {}) {
	        return new Review(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.verdict = source["verdict"];
	        this.reviewer = source["reviewer"];
	        this.note = source["note"];
	        this.reviewedAt = source["reviewedAt"];
	    }
	}
	export class RollupRun {
	    execKey: string;
	    execSummary: string;
	    status: string;
	
	    static createFrom(source: any = {}) {
	        return new RollupRun(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.execKey = source["execKey"];
	        this.execSummary = source["execSummary"];
	        this.status = source["status"];
	    }
	}
	export class RollupMember {
	    testKey: string;
	    summary: string;
	    consolidated: string;
	    runs: RollupRun[];
	
	    static createFrom(source: any = {}) {
	        return new RollupMember(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.summary = source["summary"];
	        this.consolidated = source["consolidated"];
	        this.runs = this.convertValues(source["runs"], RollupRun);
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
	
	
	export class SankeyLink {
	    source: string;
	    target: string;
	    value: number;
	
	    static createFrom(source: any = {}) {
	        return new SankeyLink(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.source = source["source"];
	        this.target = source["target"];
	        this.value = source["value"];
	    }
	}
	export class SankeyNode {
	    id: string;
	    label: string;
	    layer: number;
	    value: number;
	
	    static createFrom(source: any = {}) {
	        return new SankeyNode(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.label = source["label"];
	        this.layer = source["layer"];
	        this.value = source["value"];
	    }
	}
	export class Sankey {
	    nodes: SankeyNode[];
	    links: SankeyLink[];
	
	    static createFrom(source: any = {}) {
	        return new Sankey(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.nodes = this.convertValues(source["nodes"], SankeyNode);
	        this.links = this.convertValues(source["links"], SankeyLink);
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
	
	
	export class SavedView {
	    id: string;
	    name: string;
	    query: string;
	    createdAt: string;
	
	    static createFrom(source: any = {}) {
	        return new SavedView(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.query = source["query"];
	        this.createdAt = source["createdAt"];
	    }
	}
	export class SeedResult {
	    sets: number;
	    plans: number;
	    executions: number;
	    linked: number;
	
	    static createFrom(source: any = {}) {
	        return new SeedResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.sets = source["sets"];
	        this.plans = source["plans"];
	        this.executions = source["executions"];
	        this.linked = source["linked"];
	    }
	}
	export class StageFailure {
	    stage: string;
	    message: string;
	
	    static createFrom(source: any = {}) {
	        return new StageFailure(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.stage = source["stage"];
	        this.message = source["message"];
	    }
	}
	export class Statistics {
	    total: number;
	    pendingChanges: number;
	    executedTests: number;
	    testSets: number;
	    testPlans: number;
	    testExecutions: number;
	    testsInSet: number;
	    testsInPlan: number;
	    byStatus: Bucket[];
	    byPriority: Bucket[];
	    byLabel: Bucket[];
	    byFolder: Bucket[];
	    byComponent: Bucket[];
	    updatedTrend: Bucket[];
	    byRunStatus: Bucket[];
	    byCoverage: Bucket[];
	    byRequirement: Bucket[];
	
	    static createFrom(source: any = {}) {
	        return new Statistics(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.total = source["total"];
	        this.pendingChanges = source["pendingChanges"];
	        this.executedTests = source["executedTests"];
	        this.testSets = source["testSets"];
	        this.testPlans = source["testPlans"];
	        this.testExecutions = source["testExecutions"];
	        this.testsInSet = source["testsInSet"];
	        this.testsInPlan = source["testsInPlan"];
	        this.byStatus = this.convertValues(source["byStatus"], Bucket);
	        this.byPriority = this.convertValues(source["byPriority"], Bucket);
	        this.byLabel = this.convertValues(source["byLabel"], Bucket);
	        this.byFolder = this.convertValues(source["byFolder"], Bucket);
	        this.byComponent = this.convertValues(source["byComponent"], Bucket);
	        this.updatedTrend = this.convertValues(source["updatedTrend"], Bucket);
	        this.byRunStatus = this.convertValues(source["byRunStatus"], Bucket);
	        this.byCoverage = this.convertValues(source["byCoverage"], Bucket);
	        this.byRequirement = this.convertValues(source["byRequirement"], Bucket);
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
	export class Step {
	    xrayId: string;
	    index: number;
	    action: string;
	    data: string;
	    expected: string;
	    calledTestKey: string;
	
	    static createFrom(source: any = {}) {
	        return new Step(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.xrayId = source["xrayId"];
	        this.index = source["index"];
	        this.action = source["action"];
	        this.data = source["data"];
	        this.expected = source["expected"];
	        this.calledTestKey = source["calledTestKey"];
	    }
	}
	export class StepDraft {
	    action: string;
	    data: string;
	    expected: string;
	
	    static createFrom(source: any = {}) {
	        return new StepDraft(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.action = source["action"];
	        this.data = source["data"];
	        this.expected = source["expected"];
	    }
	}
	export class StepTextMatch {
	    testKey: string;
	    xrayId: string;
	    index: number;
	    field: string;
	    before: string;
	    after: string;
	    hits: number;
	
	    static createFrom(source: any = {}) {
	        return new StepTextMatch(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.xrayId = source["xrayId"];
	        this.index = source["index"];
	        this.field = source["field"];
	        this.before = source["before"];
	        this.after = source["after"];
	        this.hits = source["hits"];
	    }
	}
	export class StepTextQuery {
	    find: string;
	    replace: string;
	    fields: string[];
	    matchCase: boolean;
	    wholeWord: boolean;
	
	    static createFrom(source: any = {}) {
	        return new StepTextQuery(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.find = source["find"];
	        this.replace = source["replace"];
	        this.fields = source["fields"];
	        this.matchCase = source["matchCase"];
	        this.wholeWord = source["wholeWord"];
	    }
	}
	export class StepTextScan {
	    matches: StepTextMatch[];
	    skipped: string[];
	    failed: BulkFailure[];
	
	    static createFrom(source: any = {}) {
	        return new StepTextScan(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.matches = this.convertValues(source["matches"], StepTextMatch);
	        this.skipped = source["skipped"];
	        this.failed = this.convertValues(source["failed"], BulkFailure);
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
	export class StepTextTarget {
	    testKey: string;
	    xrayId: string;
	    field: string;
	
	    static createFrom(source: any = {}) {
	        return new StepTextTarget(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.xrayId = source["xrayId"];
	        this.field = source["field"];
	    }
	}
	export class SyncLogEntry {
	    id: number;
	    startedAt: string;
	    finishedAt: string;
	    outcome: string;
	    fetched: number;
	    error: string;
	    stageFailures: StageFailure[];
	
	    static createFrom(source: any = {}) {
	        return new SyncLogEntry(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.startedAt = source["startedAt"];
	        this.finishedAt = source["finishedAt"];
	        this.outcome = source["outcome"];
	        this.fetched = source["fetched"];
	        this.error = source["error"];
	        this.stageFailures = this.convertValues(source["stageFailures"], StageFailure);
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
	export class SyncState {
	    profileId: string;
	    lastSyncedAt: string;
	    testCount: number;
	    lastError: string;
	
	    static createFrom(source: any = {}) {
	        return new SyncState(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.profileId = source["profileId"];
	        this.lastSyncedAt = source["lastSyncedAt"];
	        this.testCount = source["testCount"];
	        this.lastError = source["lastError"];
	    }
	}
	export class TestBug {
	    key: string;
	    projectKey: string;
	    summary: string;
	    status: string;
	    priority: string;
	
	    static createFrom(source: any = {}) {
	        return new TestBug(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.projectKey = source["projectKey"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.priority = source["priority"];
	    }
	}
	export class TestCallLink {
	    callerKey: string;
	    callerSummary: string;
	    calledKey: string;
	    calledSummary: string;
	    calledExists: boolean;
	    stepIndex: number;
	
	    static createFrom(source: any = {}) {
	        return new TestCallLink(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.callerKey = source["callerKey"];
	        this.callerSummary = source["callerSummary"];
	        this.calledKey = source["calledKey"];
	        this.calledSummary = source["calledSummary"];
	        this.calledExists = source["calledExists"];
	        this.stepIndex = source["stepIndex"];
	    }
	}
	
	export class TestDraft {
	    summary: string;
	    description: string;
	    priority: string;
	    labels: string;
	    components: string;
	    execType: string;
	    cucumberScenario: string;
	    cucumberType: string;
	    genericDefinition: string;
	    folderId: string;
	    steps: StepDraft[];
	    precondKeys: string[];
	    fields?: Record<string, any>;
	
	    static createFrom(source: any = {}) {
	        return new TestDraft(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.summary = source["summary"];
	        this.description = source["description"];
	        this.priority = source["priority"];
	        this.labels = source["labels"];
	        this.components = source["components"];
	        this.execType = source["execType"];
	        this.cucumberScenario = source["cucumberScenario"];
	        this.cucumberType = source["cucumberType"];
	        this.genericDefinition = source["genericDefinition"];
	        this.folderId = source["folderId"];
	        this.steps = this.convertValues(source["steps"], StepDraft);
	        this.precondKeys = source["precondKeys"];
	        this.fields = source["fields"];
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
	export class TestPlanBoardRow {
	    testKey: string;
	    summary: string;
	    status: string;
	    runStatus: string;
	    isExternal: boolean;
	    labels: string[];
	
	    static createFrom(source: any = {}) {
	        return new TestPlanBoardRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.testKey = source["testKey"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.runStatus = source["runStatus"];
	        this.isExternal = source["isExternal"];
	        this.labels = source["labels"];
	    }
	}
	export class TestPlanBoard {
	    key: string;
	    summary: string;
	    description: string;
	    rows: TestPlanBoardRow[];
	    runCounts: Bucket[];
	
	    static createFrom(source: any = {}) {
	        return new TestPlanBoard(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.description = source["description"];
	        this.rows = this.convertValues(source["rows"], TestPlanBoardRow);
	        this.runCounts = this.convertValues(source["runCounts"], Bucket);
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
	
	export class TestRename {
	    key: string;
	    summary: string;
	    expectedBefore: string;
	
	    static createFrom(source: any = {}) {
	        return new TestRename(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.expectedBefore = source["expectedBefore"];
	    }
	}
	export class TestRunEntry {
	    execKey: string;
	    execSummary: string;
	    planKeys: string[];
	    environment: string;
	    fixVersions: string[];
	    runStatus: string;
	    startedAt: string;
	    finishedAt: string;
	    executedBy: string;
	    defects: string[];
	    createdAt: string;
	    updatedAt: string;
	    execIssueType: string;
	    execParentKey: string;
	    execParentSummary: string;
	    execCreated: string;
	    execUpdated: string;
	    execResolved: string;
	
	    static createFrom(source: any = {}) {
	        return new TestRunEntry(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.execKey = source["execKey"];
	        this.execSummary = source["execSummary"];
	        this.planKeys = source["planKeys"];
	        this.environment = source["environment"];
	        this.fixVersions = source["fixVersions"];
	        this.runStatus = source["runStatus"];
	        this.startedAt = source["startedAt"];
	        this.finishedAt = source["finishedAt"];
	        this.executedBy = source["executedBy"];
	        this.defects = source["defects"];
	        this.createdAt = source["createdAt"];
	        this.updatedAt = source["updatedAt"];
	        this.execIssueType = source["execIssueType"];
	        this.execParentKey = source["execParentKey"];
	        this.execParentSummary = source["execParentSummary"];
	        this.execCreated = source["execCreated"];
	        this.execUpdated = source["execUpdated"];
	        this.execResolved = source["execResolved"];
	    }
	}
	export class TestSummary {
	    key: string;
	    summary: string;
	
	    static createFrom(source: any = {}) {
	        return new TestSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.summary = source["summary"];
	    }
	}
	export class TraceEdge {
	    source: string;
	    target: string;
	    kind: string;
	    status: string;
	
	    static createFrom(source: any = {}) {
	        return new TraceEdge(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.source = source["source"];
	        this.target = source["target"];
	        this.kind = source["kind"];
	        this.status = source["status"];
	    }
	}
	export class TraceFilter {
	    requirements: string[];
	    plans: string[];
	    executions: string[];
	    parents: string[];
	    crossProjectOnly: boolean;
	    crossMembers: boolean;
	
	    static createFrom(source: any = {}) {
	        return new TraceFilter(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.requirements = source["requirements"];
	        this.plans = source["plans"];
	        this.executions = source["executions"];
	        this.parents = source["parents"];
	        this.crossProjectOnly = source["crossProjectOnly"];
	        this.crossMembers = source["crossMembers"];
	    }
	}
	export class TraceNode {
	    id: string;
	    kind: string;
	    key: string;
	    summary: string;
	    status: string;
	    epic: string;
	
	    static createFrom(source: any = {}) {
	        return new TraceNode(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.kind = source["kind"];
	        this.key = source["key"];
	        this.summary = source["summary"];
	        this.status = source["status"];
	        this.epic = source["epic"];
	    }
	}
	export class TraceGraph {
	    nodes: TraceNode[];
	    edges: TraceEdge[];
	
	    static createFrom(source: any = {}) {
	        return new TraceGraph(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.nodes = this.convertValues(source["nodes"], TraceNode);
	        this.edges = this.convertValues(source["edges"], TraceEdge);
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
	
	export class TypeConversion {
	    oldType: string;
	    newType: string;
	    prefilled: boolean;
	    canPrefill: boolean;
	
	    static createFrom(source: any = {}) {
	        return new TypeConversion(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.oldType = source["oldType"];
	        this.newType = source["newType"];
	        this.prefilled = source["prefilled"];
	        this.canPrefill = source["canPrefill"];
	    }
	}

}

