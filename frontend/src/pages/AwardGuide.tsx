import { useQuery } from "@tanstack/react-query";
import { awardApi } from "@/api";
import { Keyboard, Wrench } from "lucide-react";
import type { ReactNode } from "react";

const ICONS: Record<string, ReactNode> = {
  gold_keyboard: <Keyboard size={22} />,
  gold_wrench: <Wrench size={22} />,
};

export default function AwardGuide() {
  const { data: awards } = useQuery({ queryKey: ["awards"], queryFn: awardApi.list });
  return (
    <div className="max-w-3xl mx-auto p-4 space-y-4">
      <h1 className="text-xl font-semibold">奖项解读</h1>
      {awards?.map((a) => (
        <section key={a.id} className="bg-white border rounded-xl p-4">
          <div className="flex items-center gap-3 mb-2">
            {a.icon_url ? (
              <img src={a.icon_url} alt="" className="w-10 h-10" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-accent-50 text-accent-600 flex items-center justify-center">
                {ICONS[a.code] ?? a.name.slice(0, 1)}
              </div>
            )}
            <div className="font-medium text-neutral-800">{a.name}</div>
          </div>
          <div className="text-sm text-neutral-600 whitespace-pre-wrap">{a.description}</div>
        </section>
      ))}
    </div>
  );
}
