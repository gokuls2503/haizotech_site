import Approach from "../home/Approach";
import Hero from "../home/Hero";
import ServicesStrip from "../home/ServicesStrip";
import {
  IndustriesExplorer, ProductShowcase, StatsBand, TagRibbon, Testimonials,
} from "../home/sections";
import { Sections } from "../../lib/content";
import { PageCTA } from "../components";

export default function Home() {
  return (
    <>
      <Hero />
      <Sections page="home" flush={["ribbon"]} map={{
        ribbon: <TagRibbon />,
        stats: <StatsBand />,
        services: <ServicesStrip />,
        industries: <IndustriesExplorer />,
        products: <ProductShowcase />,
        approach: <Approach />,
        testimonials: <Testimonials />,
        cta: <PageCTA page="home" />,
      }} />
    </>
  );
}
