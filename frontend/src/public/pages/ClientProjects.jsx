import { Link, Navigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { WorkGrid, WorkLoading, WorkTotals } from "../ClientWork";
import { PageCTA, PageHeader } from "../components";
import WorkshopScene from "../products/WorkshopScene";
import { usePages, useSection } from "../../lib/content";
import { useCaseStudies } from "../../lib/usePublic";

/** Every client project. The Our work page shows the first three and links here. */
export default function ClientProjects() {
  const c = useSection("products", "all_work");
  const { sections } = usePages().products;
  const { data = [], isLoading } = useCaseStudies();
  if (!sections.work.visible || (!isLoading && !data.length)) return <Navigate to="/our-work" replace />;
  return (
    <>
      <PageHeader eyebrow={c.eyebrow} title={c.title} highlight={c.highlight} aside={<WorkshopScene />}>
        {c.body}
        <Link to="/our-work#client-work" className="group mt-6 flex w-fit items-center gap-2 text-sm font-medium text-cyan"><ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" /> {c.back || "Our work"}</Link>
      </PageHeader>
      <section aria-label={c.eyebrow || "Client work"} className="container-x">
        <WorkTotals data={data} />
        {isLoading ? <WorkLoading /> : <WorkGrid projects={data} />}
      </section>
      {sections.cta?.visible && <div className="mt-24"><PageCTA page="products" /></div>}
    </>
  );
}
