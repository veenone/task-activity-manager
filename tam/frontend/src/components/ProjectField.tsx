import { useProfileProjects } from "../queries/projects";

interface Props {
  profileId: string;
  id: string;
  // value is the chosen key; "" is the profile's own project.
  value: string;
  onChange: (project: string) => void;
}

// ProjectField asks which of the profile's Jira projects a new release,
// component or issue belongs to. A profile with one project is not asked, and
// the backend then uses that project (#699).
export function ProjectField({ profileId, id, value, onChange }: Props) {
  const projects = useProfileProjects(profileId).data ?? [];
  if (projects.length < 2) return null;
  return (
    <label className="edit-row" htmlFor={id}>
      <span className="muted small">Project</span>
      <select id={id} className="detail-input" value={value || projects[0]} onChange={(e) => onChange(e.target.value)}>
        {projects.map((k) => <option key={k} value={k}>{k}</option>)}
      </select>
    </label>
  );
}

// ProjectFilter narrows a list to one of the profile's projects. Like
// ProjectField it is absent for a profile with one project.
export function ProjectFilter({ profileId, value, onChange }: Omit<Props, "id">) {
  const projects = useProfileProjects(profileId).data ?? [];
  if (projects.length < 2) return null;
  return (
    <select className="detail-input filter-project" aria-label="Project" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">All projects</option>
      {projects.map((k) => <option key={k} value={k}>{k}</option>)}
    </select>
  );
}
