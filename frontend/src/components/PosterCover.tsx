import { cn } from "@/lib/utils";

type Variant = "card" | "hero";

export default function PosterCover({
  title,
  awardCode,
  variant = "card",
}: {
  title: string;
  awardCode?: string;
  variant?: Variant;
}) {
  const bg = awardCode === "gold_wrench"
    ? "from-accent-50 via-white to-brand-50"
    : "from-brand-50 via-white to-accent-50";
  const size = variant === "card"
    ? "h-full w-full text-base md:text-lg p-4"
    : "aspect-video text-xl md:text-3xl p-6 md:p-10";
  return (
    <div
      className={cn(
        "relative flex items-center justify-center rounded-lg bg-gradient-to-br text-brand-700 font-semibold text-center leading-snug ring-1 ring-brand-100/60 overflow-hidden",
        bg,
        size,
      )}
    >
      <div aria-hidden className="absolute -top-10 -left-10 w-40 h-40 rounded-full bg-brand-200/40 blur-2xl" />
      <div aria-hidden className="absolute -bottom-12 -right-8 w-44 h-44 rounded-full bg-accent-100/50 blur-2xl" />
      <span className="relative line-clamp-6">{title}</span>
    </div>
  );
}
