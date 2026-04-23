import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/api";
import { getToken } from "@/api/client";
import { cn } from "@/lib/utils";

const STATUS_TABS = [
  { key: "pending", label: "待审核" },
  { key: "approved", label: "已通过" },
  { key: "rejected", label: "已拒绝" },
  { key: "", label: "全部" },
];

type AdminItem = {
  id: number;
  title: string;
  content: string;
  award: { id: number; code: string; name: string };
  nominator: { id: number; name: string };
  nominee: { name?: string; department_name?: string; avatar?: string | null } | null;
  project?: string | null;
  status: string;
  reject_reason?: string | null;
  like_count: number;
  comment_count: number;
  images: string[];
  created_at: string;
  reviewed_at?: string | null;
};

export default function AdminReview() {
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<AdminItem | null>(null);
  const size = 20;
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-list", status, page],
    queryFn: () => adminApi.list({ status: status || undefined, page, size }),
  });

  const approve = useMutation({
    mutationFn: (id: number) => adminApi.approve(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-list"] }),
  });
  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => adminApi.reject(id, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-list"] }),
  });

  const downloadXlsx = async () => {
    const token = getToken();
    const url = adminApi.exportUrl();
    const resp = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!resp.ok) return alert("导出失败");
    const blob = await resp.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "nominations.xlsx";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / size)) : 1;

  return (
    <div className="max-w-6xl mx-auto p-4">
      <div className="flex items-center mb-4">
        <h1 className="text-xl font-semibold">后台管理</h1>
        <div className="flex-1" />
        <button onClick={downloadXlsx} className="h-9 px-3 rounded-lg border bg-white text-sm">
          导出数据
        </button>
      </div>

      <div className="flex gap-1 mb-3 border-b">
        {STATUS_TABS.map((t) => (
          <button
            key={t.key || "all"}
            onClick={() => { setStatus(t.key); setPage(1); }}
            className={cn(
              "px-3 h-9 text-sm border-b-2 -mb-px",
              status === t.key ? "text-brand border-brand" : "text-neutral-500 border-transparent",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="overflow-auto bg-white border rounded-xl">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-neutral-600">
            <tr>
              <th className="p-2 text-left">标题</th>
              <th className="p-2 text-left">奖项</th>
              <th className="p-2 text-left">提名人</th>
              <th className="p-2 text-left">被提名人</th>
              <th className="p-2 text-left">部门</th>
              <th className="p-2 text-left">提交时间</th>
              <th className="p-2 text-left">状态</th>
              <th className="p-2 text-left">操作</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={8} className="p-4 text-center text-neutral-400">加载中…</td></tr>
            )}
            {data?.items.map((n) => (
              <tr
                key={n.id}
                className="border-t align-top cursor-pointer hover:bg-neutral-50"
                onClick={() => setDetail(n as AdminItem)}
              >
                <td className="p-2 max-w-xs">
                  <div className="font-medium truncate">{n.title}</div>
                  <div className="text-xs text-neutral-500 line-clamp-2">{n.content}</div>
                </td>
                <td className="p-2">{n.award.name}</td>
                <td className="p-2">{n.nominator.name}</td>
                <td className="p-2">{n.nominee?.name}</td>
                <td className="p-2 text-neutral-500">{n.nominee?.department_name || "—"}</td>
                <td className="p-2 text-neutral-500 whitespace-nowrap">
                  {new Date(n.created_at).toLocaleString()}
                </td>
                <td className="p-2">
                  <StatusBadge status={n.status} reason={n.reject_reason} />
                </td>
                <td className="p-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                  {n.status === "pending" ? (
                    <>
                      <button
                        className="text-neutral-500 mr-2 underline"
                        onClick={() => setDetail(n as AdminItem)}
                      >查看</button>
                      <button
                        className="text-brand mr-2"
                        onClick={() => {
                          if (!window.confirm(`确认通过《${n.title}》？`)) return;
                          approve.mutate(n.id);
                        }}
                      >通过</button>
                      <button
                        className="text-neutral-500"
                        onClick={() => {
                          const reason = window.prompt("请填写拒绝原因（留空取消操作）");
                          if (reason === null) return;
                          const trimmed = reason.trim();
                          if (!trimmed) return;
                          reject.mutate({ id: n.id, reason: trimmed });
                        }}
                      >拒绝</button>
                    </>
                  ) : (
                    <button
                      className="text-neutral-400 underline"
                      onClick={() => setDetail(n as AdminItem)}
                    >查看</button>
                  )}
                </td>
              </tr>
            ))}
            {data && data.items.length === 0 && !isLoading && (
              <tr><td colSpan={8} className="p-4 text-center text-neutral-400">暂无数据</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {data && data.total > size && (
        <div className="flex items-center justify-center gap-1 mt-4 flex-wrap">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              onClick={() => setPage(p)}
              className={cn(
                "w-8 h-8 rounded text-sm",
                p === page ? "bg-brand text-white" : "bg-white border",
              )}
            >{p}</button>
          ))}
        </div>
      )}

      {detail && (
        <DetailModal
          item={detail}
          onClose={() => setDetail(null)}
          onApprove={() => {
            if (!window.confirm(`确认通过《${detail.title}》？`)) return;
            approve.mutate(detail.id);
            setDetail(null);
          }}
          onReject={() => {
            const reason = window.prompt("请填写拒绝原因（留空取消操作）");
            if (reason === null) return;
            const trimmed = reason.trim();
            if (!trimmed) return;
            reject.mutate({ id: detail.id, reason: trimmed });
            setDetail(null);
          }}
        />
      )}
    </div>
  );
}

function StatusBadge({ status, reason }: { status: string; reason?: string | null }) {
  const map: Record<string, { cls: string; text: string }> = {
    pending: { cls: "bg-accent-50 text-accent-600", text: "待审核" },
    approved: { cls: "bg-green-50 text-green-700", text: "已通过" },
    rejected: { cls: "bg-red-50 text-red-700", text: "已拒绝" },
  };
  const c = map[status] || { cls: "bg-neutral-100 text-neutral-600", text: status };
  return (
    <div>
      <span className={cn("px-1.5 py-0.5 rounded text-xs", c.cls)}>{c.text}</span>
      {reason && <div className="text-xs text-red-500 mt-1 max-w-[12rem]">{reason}</div>}
    </div>
  );
}

function DetailModal({
  item,
  onClose,
  onApprove,
  onReject,
}: {
  item: AdminItem;
  onClose: () => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  const [lightbox, setLightbox] = useState<string | null>(null);
  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 p-4 border-b sticky top-0 bg-white">
          <h2 className="text-lg font-semibold flex-1">{item.title}</h2>
          <StatusBadge status={item.status} reason={item.reject_reason} />
          <button onClick={onClose} className="text-neutral-400 text-xl leading-none px-2">×</button>
        </div>
        <div className="p-4 space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3 text-neutral-600">
            <div><span className="text-neutral-400">奖项：</span>{item.award.name}</div>
            <div><span className="text-neutral-400">提名人：</span>{item.nominator.name}</div>
            <div><span className="text-neutral-400">被提名人：</span>{item.nominee?.name || "—"}</div>
            <div><span className="text-neutral-400">部门：</span>{item.nominee?.department_name || "—"}</div>
            {item.project && (
              <div className="col-span-2"><span className="text-neutral-400">项目：</span>{item.project}</div>
            )}
            <div><span className="text-neutral-400">提交时间：</span>{new Date(item.created_at).toLocaleString()}</div>
            {item.reviewed_at && (
              <div><span className="text-neutral-400">审核时间：</span>{new Date(item.reviewed_at).toLocaleString()}</div>
            )}
          </div>
          <div>
            <div className="text-neutral-400 mb-1">提名理由</div>
            <div className="whitespace-pre-wrap text-neutral-800">{item.content}</div>
          </div>
          {item.images.length > 0 && (
            <div>
              <div className="text-neutral-400 mb-2">图片（点击放大）</div>
              <div className="grid grid-cols-3 gap-2">
                {item.images.map((url) => (
                  <img
                    key={url}
                    src={url}
                    className="w-full aspect-square object-cover rounded border cursor-zoom-in hover:opacity-90"
                    onClick={() => setLightbox(url)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
        {item.status === "pending" && (
          <div className="p-4 border-t sticky bottom-0 bg-white flex gap-2 justify-end">
            <button onClick={onReject} className="h-9 px-4 rounded border text-sm">拒绝</button>
            <button onClick={onApprove} className="h-9 px-4 rounded bg-brand text-white text-sm">通过</button>
          </div>
        )}
      </div>
      {lightbox && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4 cursor-zoom-out"
          onClick={(e) => { e.stopPropagation(); setLightbox(null); }}
        >
          <img src={lightbox} className="max-w-full max-h-full object-contain" />
        </div>
      )}
    </div>
  );
}
