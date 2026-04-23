import { cn } from "@/lib/utils";

type Variant = "card" | "hero";

export default function PosterCover({
  title,
  awardCode,
  variant = "card",
  className,
}: {
  title: string;
  awardCode?: string;
  variant?: Variant;
  className?: string;
}) {
  const bg = awardCode === "gold_wrench" ? "bg-accent-50" : "bg-brand-50";
  const fg = awardCode === "gold_wrench" ? "text-accent-700" : "text-brand-700";
  const sizeCls = variant === "card"
    ? "h-full w-full text-base md:text-lg p-4"
    : "aspect-video text-2xl md:text-4xl p-6 md:p-10";
  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-lg font-bold text-center leading-snug",
        bg,
        fg,
        sizeCls,
        className,
      )}
    >
      <span className="line-clamp-6">{title}</span>
    </div>
  );
}
