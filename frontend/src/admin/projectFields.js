export const PROJECT_STATUS = [["planning", "Planning"], ["active", "Active"], ["on_hold", "On hold"], ["completed", "Completed"], ["cancelled", "Cancelled"]];
export const TASK_STATUS = [["todo", "To do"], ["in_progress", "In progress"], ["review", "In review"], ["done", "Done"]];
export const PRIORITIES = [[1, "Low"], [2, "Medium"], [3, "High"], [4, "Urgent"]];

export const PROJECT_KIND = [["client", "Client project"], ["product", "Our product"]];

export const PROJECT_FIELDS = [
  { name: "kind", label: "Type", type: "select", options: PROJECT_KIND, required: true, span: 2 },
  { name: "name", label: "Project name", required: true, span: 2 },
  { name: "client", label: "Client", type: "client", required: true, hidden: (v) => v.kind === "product" },
  { name: "manager", label: "Project manager", type: "user", required: true },
  { name: "status", label: "Status", type: "select", options: PROJECT_STATUS, required: true },
  { name: "priority", label: "Priority", type: "select", options: PRIORITIES, numeric: true, required: true },
  { name: "start_date", label: "Start date", type: "date" },
  { name: "due_date", label: "Due date", type: "date" },
  { name: "budget", label: "Budget (₹)", type: "number", help: "For a client project, this is listed under Accounting → Outstanding" },
  { name: "payment_due_on", label: "Payment due", type: "date", help: "Empty means the due date of the project" },
  { name: "color", label: "Colour", type: "color" },
  { name: "members", label: "Team members", type: "users", span: 2 },
  { name: "repo_url", label: "Repository URL", type: "url" },
  { name: "staging_url", label: "Staging URL", type: "url" },
  { name: "description", label: "Description", type: "textarea", span: 2, rows: 4 },
];
