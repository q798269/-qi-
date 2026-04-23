import { useEffect, useRef, useState } from "react";
import { feishuApi } from "@/api";
import type { FeishuUser } from "@/api/types";
import { cn } from "@/lib/utils";

type Props = {
  value: FeishuUser | null;
  onChange: (u: FeishuUser | null) => void;
};

export default function FeishuPeoplePicker({ value, onChange }: Props) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<FeishuUser[]>([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (timer.current) window.clearTimeout(timer.current);
    if (!q.trim()) { setItems([]); return; }
    setLoading(true);
    timer.current = window.setTimeout(async () => {
      try {
        const res = await feishuApi.searchUser(q.trim());
        setItems(res);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => { if (timer.current) window.clearTimeout(timer.current); };
  }, [q]);

  if (value) {
    return (
      <div className="flex items-center gap-3 p-3 border rounded-lg bg-neutral-50">
        {value.avatar ? (
          <img src={value.avatar} alt="" className="w-10 h-10 rounded-full" />
        ) : (
          <div className="w-10 h-10 rounded-full bg-neutral-200 flex items-center justify-center">
            {value.name.slice(0, 1)}
          </div>
        )}
        <div className="flex-1">
          <div className="text-sm font-medium">{value.name}</div>
          <div className="text-xs text-neutral-500">{value.department_name || "—"}</div>
        </div>
        <button className="text-xs text-brand" onClick={() => onChange(null)}>更换</button>
      </div>
    );
  }

  return (
    <div className="relative">
      <input
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder="搜索飞书同事（姓名/部门/邮箱）"
        className="h-10 w-full px-3 rounded-lg border text-sm"
      />
      {open && q && (
        <div className="absolute z-10 top-11 left-0 right-0 bg-white border rounded-lg shadow max-h-72 overflow-auto">
          {loading && <div className="p-3 text-sm text-neutral-400">搜索中…</div>}
          {!loading && items.length === 0 && (
            <div className="p-3 text-sm text-neutral-400">未找到匹配的同事</div>
          )}
          {items.map((u) => (
            <button
              key={u.open_id}
              onClick={() => { onChange(u); setOpen(false); setQ(""); }}
              className={cn("w-full flex items-center gap-3 p-2 hover:bg-neutral-50")}
            >
              {u.avatar ? (
                <img src={u.avatar} alt="" className="w-8 h-8 rounded-full" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-neutral-200 flex items-center justify-center text-xs">
                  {u.name.slice(0, 1)}
                </div>
              )}
              <div className="text-left">
                <div className="text-sm">{u.name}</div>
                <div className="text-xs text-neutral-500">{u.department_name || u.email || ""}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
