import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { awardApi, nominationApi } from "@/api";
import { useAuth } from "@/hooks/useAuth";
import type { FeishuUser } from "@/api/types";
import FeishuPeoplePicker from "@/components/FeishuPeoplePicker";
import ImageUploader from "@/components/ImageUploader";

export default function Nominate() {
  const nav = useNavigate();
  const me = useAuth((s) => s.user);

  const { data: awards } = useQuery({ queryKey: ["awards"], queryFn: awardApi.list });

  const [nominee, setNominee] = useState<FeishuUser | null>(null);
  const [awardId, setAwardId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [project, setProject] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () =>
      nominationApi.create({
        title: title.trim(),
        content: content.trim(),
        award_id: awardId!,
        nominee: {
          open_id: nominee!.open_id,
          name: nominee!.name,
          avatar: nominee!.avatar,
          department_id: nominee!.department_id,
          department_name: nominee!.department_name,
        },
        project: project.trim() || null,
        image_urls: images,
      }),
    onSuccess: () => {
      alert("提交成功！等待管理员审核通过后即可展示。");
      nav("/");
    },
    onError: (e: unknown) => setErr(String((e as { message?: string })?.message || e)),
  });

  const disabled = !title.trim() || !content.trim() || !awardId || !nominee;

  return (
    <div className="max-w-2xl mx-auto p-4 pb-24">
      <h1 className="text-xl font-semibold mb-4">立即提名</h1>
      <div className="text-xs text-neutral-500 mb-4">
        提交后进入审核，审核通过会展示在主页。发出此页面的链接也可以直接进入提名流程。
      </div>

      <div className="space-y-5 bg-white p-4 rounded-xl border">
        <Field label="提名人（自动获取）">
          <div className="text-sm text-neutral-700">
            {me?.name}
            {me?.department_name ? <span className="text-neutral-400"> · {me.department_name}</span> : null}
          </div>
        </Field>

        <Field label="被提名人" required>
          <FeishuPeoplePicker value={nominee} onChange={setNominee} />
        </Field>

        <Field label="提名奖项" required>
          <div className="flex gap-2 flex-wrap">
            {awards?.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAwardId(a.id)}
                className={
                  "px-3 h-9 rounded-full text-sm border " +
                  (awardId === a.id
                    ? "bg-brand text-white border-brand"
                    : "bg-white text-neutral-700 border-neutral-200")
                }
              >
                {a.name}
              </button>
            ))}
          </div>
        </Field>

        <Field label="标题" required>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            placeholder="一句话说明为什么提名 TA"
            className="h-10 w-full px-3 rounded-lg border text-sm"
          />
        </Field>

        <Field label="详细内容" required>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={6}
            placeholder="讲讲具体事件、带来的价值、你为什么想推荐 TA"
            className="w-full p-3 rounded-lg border text-sm"
          />
        </Field>

        <Field label="相关项目（可选）">
          <input
            value={project}
            onChange={(e) => setProject(e.target.value)}
            maxLength={100}
            placeholder="例如：星图 2.0 春季迭代"
            className="h-10 w-full px-3 rounded-lg border text-sm"
          />
        </Field>

        <Field label="图片（可选，最多 9 张）">
          <ImageUploader value={images} onChange={setImages} />
        </Field>

        {err && <div className="text-sm text-red-500">{err}</div>}

        <button
          disabled={disabled || submit.isPending}
          onClick={() => submit.mutate()}
          className="w-full h-11 rounded-full bg-brand text-white font-medium disabled:opacity-40"
        >
          {submit.isPending ? "提交中…" : "提交"}
        </button>
      </div>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-sm text-neutral-600 mb-1.5">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </div>
      {children}
    </label>
  );
}
