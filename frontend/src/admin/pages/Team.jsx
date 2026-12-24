import { useAuth } from "../../lib/auth";
import { formatDate, timeAgo } from "../../lib/utils";
import ResourcePage from "../ResourcePage";
import { Avatar, Badge } from "../ui";

const ROLES = [["admin", "Admin"], ["manager", "Manager"], ["member", "Member"]];
const ROLE_TONE = { admin: "red", manager: "violet", member: "gray" };

export default function Team() {
  const { user } = useAuth();
  return (
    <ResourcePage
      title="Team"
      subtitle={user.is_admin ? "Admins: everything · Managers: projects, CRM, website · Members: their projects and tasks" : "People you work with"}
      endpoint="users"
      canCreate={user.is_admin}
      canEdit={user.is_admin}
      canDelete={user.is_admin}
      rowTitle={(r) => r.name}
      defaults={{ role: "member", is_active: true, avatar_color: "#1E82E8" }}
      filters={[{ name: "role", label: "Role", options: ROLES }, { name: "is_active", label: "Status", options: [["true", "Active"], ["false", "Deactivated"]] }]}
      toPayload={(v, editing) => {
        const out = { ...v };
        if (editing?.id && !out.password) delete out.password;
        return out;
      }}
      fields={[
        { name: "first_name", label: "First name", required: true },
        { name: "last_name", label: "Last name" },
        { name: "email", label: "Email", type: "email", required: true },
        { name: "username", label: "Username", help: "Defaults to the part before @" },
        { name: "title", label: "Job title" },
        { name: "phone", label: "Phone" },
        { name: "role", label: "Role", type: "select", options: ROLES },
        { name: "avatar_color", label: "Avatar colour", type: "color" },
        { name: "password", label: "Password", type: "password", help: "Not needed for people who sign in with Google. Leave blank to keep the current one" },
        { name: "is_active", label: "Can sign in", type: "bool", on: "Active", off: "Deactivated" },
      ]}
      columns={[
        { key: "name", label: "Person", render: (r) => <div className="flex items-center gap-3"><Avatar user={r} size={32} /><div><div className="font-medium text-white">{r.name}</div><div className="text-xs text-slate-500">{r.email}</div></div></div> },
        { key: "title", label: "Title" },
        { key: "role", label: "Role", render: (r) => <Badge tone={ROLE_TONE[r.role]}>{r.role}</Badge> },
        { key: "last_login", label: "Last seen", render: (r) => <span className="text-slate-400">{r.last_login ? timeAgo(r.last_login) : "Never"}</span> },
        { key: "date_joined", label: "Joined", render: (r) => formatDate(r.date_joined) },
        { key: "is_active", label: "Status", render: (r) => <Badge tone={r.is_active ? "green" : "gray"}>{r.is_active ? "Active" : "Deactivated"}</Badge> },
      ]}
    />
  );
}
