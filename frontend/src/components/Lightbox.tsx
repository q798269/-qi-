import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { NominationImage } from "@/api/types";
import { cn } from "@/lib/utils";
import { lockBodyScroll } from "@/lib/bodyScrollLock";

export default function Lightbox({
  images,
  index,
  onIndexChange,
  onClose,
}: {
  images: NominationImage[];
  index: number;
  onIndexChange: (i: number) => void;
  onClose: () => void;
}) {
  const [zoomed, setZoomed] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const n = images.length;

  // 切换图片时同步重置放大状态 + overflow 容器滚动位置，避免残留上一张的状态
  useLayoutEffect(() => {
    setZoomed(false);
    scrollRef.current?.scrollTo(0, 0);
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // 阻止外层 Modal 的 ESC 监听器被触发——让"第一下 ESC 只关 Lightbox"
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      } else if (e.key === "ArrowLeft" && index > 0) onIndexChange(index - 1);
      else if (e.key === "ArrowRight" && index < n - 1) onIndexChange(index + 1);
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [index, n, onClose, onIndexChange]);

  useEffect(() => lockBodyScroll(), []);

  const img = images[index];
  if (!img) return null;

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
        aria-label="关闭"
      >
        <X size={20} />
      </button>
      {n > 1 && index > 0 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onIndexChange(index - 1);
          }}
          className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
          aria-label="上一张"
        >
          <ChevronLeft size={22} />
        </button>
      )}
      {n > 1 && index < n - 1 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onIndexChange(index + 1);
          }}
          className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
          aria-label="下一张"
        >
          <ChevronRight size={22} />
        </button>
      )}
      <div
        ref={scrollRef}
        className={cn(
          "overflow-auto max-w-[95vw] max-h-[95vh] scrollbar-none",
          zoomed ? "cursor-zoom-out" : "cursor-zoom-in",
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.img
            key={img.id}
            src={img.url}
            alt=""
            draggable={false}
            onClick={() => setZoomed((v) => !v)}
            className={cn(
              "select-none block touch-manipulation",
              zoomed ? "max-w-none max-h-none" : "max-w-[95vw] max-h-[95vh] object-contain",
            )}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
          />
        </AnimatePresence>
      </div>
      {n > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white/80 text-xs">
          {index + 1} / {n}
        </div>
      )}
    </motion.div>,
    document.body,
  );
}
