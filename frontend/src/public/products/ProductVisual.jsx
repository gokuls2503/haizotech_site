import { cn } from "../../lib/utils";
import EjectSiteScene from "./EjectSiteScene";
import FlokWaveScene from "./FlokWaveScene";

const SCENES = { flokwave: FlokWaveScene, ejectsite: EjectSiteScene };

/**
 * A product's picture: its animated scene if it has one (and it's switched on), otherwise the image set in the admin,
 * otherwise its name. Pass `interactive={false}` inside links, where controls can't nest.
 */
export default function ProductVisual({ product: p, interactive = true, className }) {
  const Scene = SCENES[p.slug];
  if (Scene && p.use_animation !== false) return <div className={cn("relative isolate overflow-hidden", className)}><Scene interactive={interactive} /></div>;
  if (p.image) return <img src={p.image} alt={p.name} loading="lazy" className={cn("relative object-cover", className)} />;
  return (
    <div className={cn("relative grid place-items-center bg-ink-2 font-display text-5xl font-bold", className)} style={{ color: p.accent }}>{p.name}</div>
  );
}
