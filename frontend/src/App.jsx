import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import PublicLayout from "./public/PublicLayout";
import Home from "./public/pages/Home";
import Services from "./public/pages/Services";
import ServiceDetail from "./public/pages/ServiceDetail";
import Products from "./public/pages/Products";
import ClientProjects from "./public/pages/ClientProjects";
import ProductDetail from "./public/pages/ProductDetail";
import About from "./public/pages/About";
import Careers from "./public/pages/Careers";
import Blog from "./public/pages/Blog";
import BlogPost from "./public/pages/BlogPost";
import Contact from "./public/pages/Contact";
import Legal from "./public/pages/Legal";
import NotFound from "./public/pages/NotFound";

// The admin portal is a separate bundle: public visitors never download it.
const AdminApp = lazy(() => import("./admin/AdminApp"));

function Loader() {
  return (
    <div className="grid min-h-screen place-items-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
    </div>
  );
}

function OldProducts() {
  const { slug } = useParams();
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: slug ? `/our-work/${slug}` : "/our-work", search, hash }} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<Loader />}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="services" element={<Services />} />
        <Route path="services/:slug" element={<ServiceDetail />} />
        <Route path="our-work" element={<Products />} />
        <Route path="our-work/client-projects" element={<ClientProjects />} />
        <Route path="our-work/:slug" element={<ProductDetail />} />
        {/* this page used to be /products; keeps old links working */}
        <Route path="products/:slug?" element={<OldProducts />} />
        {/* merged into the services page; keeps old links working */}
        <Route path="solutions" element={<Navigate to="/services#solutions" replace />} />
        <Route path="about" element={<About />} />
        <Route path="careers" element={<Careers />} />
        <Route path="blog" element={<Blog />} />
        <Route path="blog/:slug" element={<BlogPost />} />
        <Route path="contact" element={<Contact />} />
        <Route path="privacy" element={<Legal kind="privacy" />} />
        <Route path="terms" element={<Legal kind="terms" />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
