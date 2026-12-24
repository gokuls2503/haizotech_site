import { useQuery } from "@tanstack/react-query";
import { publicApi } from "./api";

// Coming back to the tab re-checks, so edits made in the admin show up without a reload.
const opts = { staleTime: 5 * 60 * 1000, refetchOnWindowFocus: "always" };

export const useSettings = () => useQuery({ queryKey: ["public", "settings"], queryFn: () => publicApi("/settings/"), ...opts });
export const usePageContent = () => useQuery({ queryKey: ["public", "content"], queryFn: () => publicApi("/content/"), ...opts });
export const useServices = () => useQuery({ queryKey: ["public", "services"], queryFn: () => publicApi("/services/"), ...opts });
export const useProducts = () => useQuery({ queryKey: ["public", "products"], queryFn: () => publicApi("/products/"), ...opts });
export const useIndustries = () => useQuery({ queryKey: ["public", "industries"], queryFn: () => publicApi("/industries/"), ...opts });
export const useTestimonials = () => useQuery({ queryKey: ["public", "testimonials"], queryFn: () => publicApi("/testimonials/"), ...opts });
export const useCaseStudies = () => useQuery({ queryKey: ["public", "case-studies"], queryFn: () => publicApi("/case-studies/"), ...opts });
export const usePosts =() => useQuery({ queryKey: ["public", "posts"], queryFn: () => publicApi("/posts/"), ...opts });
export const useJobs = () => useQuery({ queryKey: ["public", "jobs"], queryFn: () => publicApi("/jobs/"), ...opts });
export const useDetail = (kind, slug) =>
  useQuery({ queryKey: ["public", kind, slug], queryFn: () => publicApi(`/${kind}/${slug}/`), enabled: !!slug, retry: false, ...opts });
