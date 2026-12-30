import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { AuthProvider, useAuth } from "../lib/auth";
import AdminLayout from "./AdminLayout";
import { Spinner, ToastProvider } from "./ui";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Projects from "./pages/Projects";
import ProjectDetail from "./pages/ProjectDetail";
import MyTasks from "./pages/MyTasks";
import Leads from "./pages/Leads";
import { Applications, Clients } from "./pages/Crm";
import Subscriptions from "./pages/Subscriptions";
import Accounting from "./pages/Accounting";
import DocumentView from "./pages/DocumentView";
import InvoiceForm from "./pages/InvoiceForm";
import QuotationForm from "./pages/QuotationForm";
import { Invoices, Quotations } from "./pages/Documents";
import { CaseStudies, Industries, Jobs, Posts, Products, Services, Testimonials } from "./pages/Content";
import Team from "./pages/Team";
import Pages from "./pages/Pages";
import Settings from "./pages/Settings";
import Profile from "./pages/Profile";

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="grid min-h-screen place-items-center"><Spinner /></div>;
  if (!user) return <Navigate to="/admin/login" replace state={{ from: loc.pathname }} />;
  return children;
}

function Role({ need, children }) {
  const { user } = useAuth();
  const ok = need === "admin" ? user?.is_admin : user?.is_manager;
  return ok ? children : (
    <div className="card p-10 text-center">
      <h2 className="text-xl font-bold">No access</h2>
      <p className="mt-2 text-sm text-slate-400">Your role doesn't include this area. Ask an admin if you need it.</p>
    </div>
  );
}

export default function AdminApp() {
  return (
    <MotionConfig reducedMotion="user">
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route path="login" element={<Login />} />
          <Route element={<RequireAuth><AdminLayout /></RequireAuth>}>
            <Route index element={<Dashboard />} />
            <Route path="projects" element={<Projects />} />
            <Route path="projects/:id" element={<ProjectDetail />} />
            <Route path="tasks" element={<MyTasks />} />
            <Route path="leads" element={<Role need="manager"><Leads /></Role>} />
            <Route path="clients" element={<Role need="manager"><Clients /></Role>} />
            <Route path="applications" element={<Role need="manager"><Applications /></Role>} />
            <Route path="subscriptions" element={<Role need="manager"><Subscriptions /></Role>} />
            <Route path="subscribers" element={<Navigate to="/admin/subscriptions?tab=subscribers" replace />} />
            <Route path="accounting" element={<Role need="manager"><Accounting /></Role>} />
            <Route path="quotations" element={<Role need="manager"><Quotations /></Role>} />
            <Route path="quotations/new" element={<Role need="manager"><QuotationForm /></Role>} />
            <Route path="quotations/:id/edit" element={<Role need="manager"><QuotationForm /></Role>} />
            <Route path="quotations/:id" element={<Role need="manager"><DocumentView kind="quotations" /></Role>} />
            <Route path="invoices" element={<Role need="manager"><Invoices /></Role>} />
            <Route path="invoices/new" element={<Role need="manager"><InvoiceForm /></Role>} />
            <Route path="invoices/:id/edit" element={<Role need="manager"><InvoiceForm /></Role>} />
            <Route path="invoices/:id" element={<Role need="manager"><DocumentView kind="invoices" /></Role>} />
            <Route path="billing" element={<Navigate to="/admin/invoices" replace />} />
            <Route path="content/pages/:page?" element={<Role need="manager"><Pages /></Role>} />
            <Route path="content/services" element={<Role need="manager"><Services /></Role>} />
            <Route path="content/products" element={<Role need="manager"><Products /></Role>} />
            <Route path="content/client-work" element={<Role need="manager"><CaseStudies /></Role>} />
            <Route path="content/industries" element={<Role need="manager"><Industries /></Role>} />
            <Route path="content/posts" element={<Role need="manager"><Posts /></Role>} />
            <Route path="content/jobs" element={<Role need="manager"><Jobs /></Role>} />
            <Route path="content/testimonials" element={<Role need="manager"><Testimonials /></Role>} />
            <Route path="team" element={<Team />} />
            <Route path="settings" element={<Role need="admin"><Settings /></Role>} />
            <Route path="profile" element={<Profile />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </ToastProvider>
    </MotionConfig>
  );
}
