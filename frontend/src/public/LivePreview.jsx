import { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";
import { cn } from "../lib/utils";

const PAGE_WIDTH = 1280; // the website lays itself out for a laptop, then is scaled down to the card

/** A client's real website, shrunk to fit. It is only a picture to visitors: no clicks, focus or pop-ups. */
export default function LivePreview({ url, title }) {
  const box = useRef(null);
  const near = useInView(box, { once: true, margin: "300px" });
  const [size, setSize] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const scale = size ? size.w / PAGE_WIDTH : 0;
  return (
    <div ref={box} className="absolute inset-0 overflow-hidden">
      {near && scale > 0 && (
        <iframe src={url.replace(/^http:/i, "https:")} title={title} loading="lazy" tabIndex={-1} aria-hidden="true" inert
          sandbox="allow-scripts allow-same-origin" referrerPolicy="strict-origin-when-cross-origin" onLoad={() => setLoaded(true)}
          className={cn("pointer-events-none absolute left-0 top-0 origin-top-left border-0 bg-[#fff] transition-opacity duration-700", loaded ? "opacity-100" : "opacity-0")}
          style={{ width: PAGE_WIDTH, maxWidth: "none", height: size.h / scale, transform: `scale(${scale})`, colorScheme: "light" }} />
      )}
    </div>
  );
}
