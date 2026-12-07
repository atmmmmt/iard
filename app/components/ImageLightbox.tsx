"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/** Full-screen image viewer rendered on <body> so no header or stacking context can cover it. */
export function ImageLightbox({ src, alt, caption, closeLabel, onClose }: { src: string; alt: string; caption?: string; closeLabel: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = previous; };
  }, [onClose]);
  return createPortal(<div className="lightbox" role="dialog" aria-modal="true" aria-label={alt} onClick={onClose}>
    <button type="button" className="lightbox-close" onClick={onClose} aria-label={closeLabel}><X /></button>
    <figure onClick={e => e.stopPropagation()}>
      <img src={src} alt={alt} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  </div>, document.body);
}
