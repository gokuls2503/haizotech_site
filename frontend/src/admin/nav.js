import {
  Award, Boxes, Briefcase, Building2, ChartColumn, CheckSquare, CreditCard, Factory, FilePen, FileText, FolderKanban, HandCoins, LayoutDashboard, LayoutTemplate,
  MessageSquareQuote, Newspaper, ReceiptIndianRupee, Settings, Target, UserCircle, Users, Wrench,
} from "lucide-react";

/** Every admin page: the menu, the search box and the page banners all read from here. `badge` is a count in useBadges. */
export const NAV = [
  { group: "Work", items: [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true, color: "#1e82e8" },
    { to: "/admin/projects", label: "Projects", icon: FolderKanban, color: "#6366f1", scene: "board", words: "client work products" },
    { to: "/admin/tasks", label: "My tasks", icon: CheckSquare, color: "#10b981", scene: "checklist", badge: "overdue" },
  ] },
  { group: "Business", role: "manager", items: [
    { to: "/admin/leads", label: "Leads", icon: Target, color: "#02a1f2", scene: "funnel", badge: "leads" },
    { to: "/admin/clients", label: "Clients", icon: Building2, color: "#0ea5a4", scene: "people" },
    { to: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard, color: "#8b5cf6", scene: "renew", badge: "renewals", words: "ai domain hosting renewals subscribers email" },
    { to: "/admin/applications", label: "Applications", icon: FileText, color: "#f59e0b", scene: "resume", badge: "applications", words: "candidates hiring" },
  ] },
  { group: "Accounting", role: "manager", items: [
    { to: "/admin/accounting", label: "Accounting", icon: ChartColumn, color: "#059669", scene: "money", words: "sales dashboard income expenses profit daily weekly monthly" },
    { to: "/admin/quotations", label: "Quotations", icon: FilePen, color: "#6366f1", scene: "write", words: "quotes estimates" },
    { to: "/admin/invoices", label: "Invoices", icon: ReceiptIndianRupee, color: "#1e82e8", scene: "bill", words: "bills gst" },
    { to: "/admin/billing", label: "Billing", icon: HandCoins, color: "#f59e0b", scene: "money", words: "payments received receipts bank details gst" },
  ] },
  { group: "Website", role: "manager", items: [
    { to: "/admin/content/pages", label: "Pages", icon: LayoutTemplate, color: "#1e82e8", scene: "page", words: "text sections edit" },
    { to: "/admin/content/services", label: "Services", icon: Wrench, color: "#6366f1", scene: "gears" },
    { to: "/admin/content/products", label: "Products", icon: Boxes, color: "#02a1f2", scene: "boxes" },
    { to: "/admin/content/client-work", label: "Client work", icon: Award, color: "#f59e0b", scene: "trophy", words: "case studies" },
    { to: "/admin/content/industries", label: "Industries", icon: Factory, color: "#0ea5a4", scene: "boxes" },
    { to: "/admin/content/posts", label: "Blog", icon: Newspaper, color: "#ec4899", scene: "write", words: "posts articles" },
    { to: "/admin/content/jobs", label: "Careers", icon: Briefcase, color: "#8b5cf6", scene: "resume", words: "jobs openings" },
    { to: "/admin/content/testimonials", label: "Testimonials", icon: MessageSquareQuote, color: "#10b981", scene: "chat", words: "quotes reviews" },
  ] },
  { group: "Organisation", items: [
    { to: "/admin/team", label: "Team", icon: Users, color: "#02a1f2", scene: "people", words: "users accounts" },
    { to: "/admin/settings", label: "Site settings", icon: Settings, role: "admin", color: "#64748b", scene: "gears", words: "company address phone" },
  ] },
];

export const PROFILE = { to: "/admin/profile", label: "Your profile", icon: UserCircle, color: "#6366f1", scene: "people", words: "password" };

export const allowed = (user, role) => !role || (role === "admin" ? user.is_admin : user.is_manager);

/** The menu entry a path belongs to: the longest match wins. */
export const entryFor = (path) =>
  [...NAV.flatMap((g) => g.items), PROFILE].filter((i) => (i.end ? path === i.to : path.startsWith(i.to))).sort((a, b) => b.to.length - a.to.length)[0];

/** Jobs that open a blank form straight away. */
export const ACTIONS = [
  { to: "/admin/projects?new=1", label: "New project", role: "manager", like: "/admin/projects" },
  { to: "/admin/invoices?new=1", label: "New invoice", role: "manager", like: "/admin/invoices" },
  { to: "/admin/quotations?new=1", label: "New quotation", role: "manager", like: "/admin/quotations" },
  { to: "/admin/billing?new=1", label: "Record a payment", role: "manager", like: "/admin/billing" },
  { to: "/admin/subscriptions?new=1", label: "Add a subscription", role: "manager", like: "/admin/subscriptions" },
  { to: "/admin/clients?new=1", label: "Add a client", role: "manager", like: "/admin/clients" },
  { to: "/admin/content/posts?new=1", label: "Write a blog post", role: "manager", like: "/admin/content/posts" },
];
