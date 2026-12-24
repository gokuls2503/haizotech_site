export const PROJECT_STATUS = [["planning", "Planning"], ["active", "Active"], ["on_hold", "On hold"], ["completed", "Completed"], ["cancelled", "Cancelled"]];
export const TASK_STATUS = [["todo", "To do"], ["in_progress", "In progress"], ["review", "In review"], ["done", "Done"]];
export const PRIORITIES = [[1, "Low"], [2, "Medium"], [3, "High"], [4, "Urgent"]];

export const PROJECT_FIELDS = [
  { name: "name", label: "Project name", required: true, span: 2 },
  { name: "client", label: "Client", type: "client" },
  { name: "manager", label: "Project manager", type: "user" },
  { name: "status", label: "Status", type: "select", options: PROJECT_STATUS },
  { name: "priority", label: "Priority", type: "select", options: PRIORITIES, numeric: true },
  { name: "start_date", label: "Start date", type: "date" },
  { name: "due_date", label: "Due date", type: "date" },
  { name: "budget", label: "Budget (₹)", type: "number" },
  { name: "color", label: "Colour", type: "color" },
  { name: "members", label: "Team members", type: "users", span: 2 },
  { name: "repo_url", label: "Repository URL", type: "url" },
  { name: "staging_url", label: "Staging URL", type: "url" },
  { name: "description", label: "Description", type: "textarea", span: 2, rows: 4 },
];
