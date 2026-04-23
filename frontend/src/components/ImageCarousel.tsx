import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { NominationImage } from "@/api/types";
import { cn } from "@/lib/utils";

export default function ImageCarousel({
  images,
  onImageClick,
  className,
  fit = "cover",
}: {
  images: NominationImage[];
  onImageClick?: (i: number) => void;
  className?: string;
  fit?: "cover" | "contain";
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const n = images.length;

  const scrollTo = (i: number) => {
    const c = containerRef.current;
    if (!c) return;
    const clamped = Math.max(0, Math.min(n - 1, i));
    c.scrollTo({ left: clamped * c.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const i = Math.round(c.scrollLeft / c.clientWidth);
        setIndex(i);
      });
    };
    c.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      c.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  if (n === 0) return null;

  return (
    <div className={cn("relative group w-full h-full bg-neutral-100 overflow-hidden", className)}>
      <div
        ref={containerRef}
        className="flex h-full w-full overflow-x-auto snap-x snap-mandatory scrollbar-none"
      >
        {images.map((img, i) => (
          <div
            key={img.id}
            className="h-full w-full shrink-0 snap-start flex items-center justify-center bg-black"
          >
            <img
              src={img.url}
              alt=""
              loading="lazy"
              draggable={false}
              onClick={() => onImageClick?.(i)}
              className={cn(
                "select-none cursor-zoom-in",
                fit === "contain" ? "max-h-full max-w-full object-contain" : "w-full h-full object-cover",
              )}
            />
          </div>
        ))}
      </div>
      {n > 1 && index > 0 && (
        <button
          type="button"
          onClick={() => scrollTo(index - 1)}
          className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition"
          aria-label="上一张"
        >
          <ChevronLeft size={18} />
        </button>
      )}
      {n > 1 && index < n - 1 && (
        <button
          type="button"
          onClick={() => scrollTo(index + 1)}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition"
          aria-label="下一张"
        >
          <ChevronRight size={18} />
        </button>
      )}
      {n > 1 && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
          {images.map((_, k) => (
            <button
              key={k}
              type="button"
              onClick={() => scrollTo(k)}
              className={cn(
                "h-1.5 rounded-full transition-all",
                k === index ? "bg-white w-4" : "bg-white/60 w-1.5",
              )}
              aria-label={`第 ${k + 1} 张`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
