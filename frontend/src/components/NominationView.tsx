import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence } from "framer-motion";
import { nominationApi } from "@/api";
import type { CommentItem } from "@/api/types";
import { useAuth } from "@/hooks/useAuth";
import { ChevronLeft, Heart, X } from "lucide-react";
import { cn, relTime } from "@/lib/utils";
import PosterCover from "@/components/PosterCover";
import ImageCarousel from "@/components/ImageCarousel";
import Lightbox from "@/components/Lightbox";

type Variant = "page" | "modal";

export default function NominationView({
  nid,
  variant,
}: {
  nid: number;
  variant: Variant;
}) {
  const nav = useNavigate();
  const loc = useLocation();
  const qc = useQueryClient();
  const user = useAuth((s) => s.user);

  const { data: n } = useQuery({
    queryKey: ["nomination", nid],
    queryFn: () => nominationApi.get(nid),
    enabled: Number.isFinite(nid),
  });
  const { data: comments } = useQuery({
    queryKey: ["comments", nid],
    queryFn: () => nominationApi.comments(nid),
    enabled: Number.isFinite(nid),
  });

  const like = useMutation({
    mutationFn: () => (n?.liked_by_me ? nominationApi.unlike(nid) : nominationApi.like(nid)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["nomination", nid] }),
  });

  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<CommentItem | null>(null);
  const postComment = useMutation({
    mutationFn: () => nominationApi.addComment(nid, draft.trim(), replyTo?.id),
    onSuccess: () => {
      setDraft("");
      setReplyTo(null);
      qc.invalidateQueries({ queryKey: ["comments", nid] });
      qc.invalidateQueries({ queryKey: ["nomination", nid] });
    },
  });

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const { tops, repliesByTop, pinnedIds } = useMemo(() => {
    const list = comments ?? [];
    const allTops = list.filter((c) => c.parent_id == null);
    const repliesByTop = new Map<number, CommentItem[]>();
    for (const c of list) {
      if (c.parent_id != null) {
        const arr = repliesByTop.get(c.parent_id) ?? [];
        arr.push(c);
        repliesByTop.set(c.parent_id, arr);
      }
    }
    const liked = allTops
      .filter((c) => c.like_count > 0)
      .sort(
        (a, b) =>
          b.like_count - a.like_count || +new Date(b.created_at) - +new Date(a.created_at),
      );
    const pinned = liked.slice(0, 3);
    const pinnedIds = new Set(pinned.map((c) => c.id));
    const rest = allTops
      .filter((c) => !pinnedIds.has(c.id))
      .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
    return { tops: [...pinned, ...rest], repliesByTop, pinnedIds };
  }, [comments]);

  const requireLogin = () => {
    if (!user) {
      nav(`/login?redirect=/n/${nid}`);
      return true;
    }
    return false;
  };

  const likeCommentMut = useMutation({
    mutationFn: ({ cid, liked }: { cid: number; liked: boolean }) =>
      liked ? nominationApi.unlikeComment(nid, cid) : nominationApi.likeComment(nid, cid),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comments", nid] }),
  });

  const clickLikeComment = (c: CommentItem) => {
    if (requireLogin()) return;
    likeCommentMut.mutate({ cid: c.id, liked: c.liked_by_me });
  };

  const clickReply = (c: CommentItem) => {
    if (requireLogin()) return;
    setReplyTo(c);
  };

  if (!n) {
    return (
      <div
        className={cn(
          "text-neutral-400 text-sm p-6 text-center",
          variant === "modal" && "h-full flex items-center justify-center",
        )}
      >
        加载中…
      </div>
    );
  }

  const hasImages = n.images.length > 0;

  const galleryNode = hasImages ? (
    <ImageCarousel
      images={n.images}
      onImageClick={(i) => setLightboxIndex(i)}
      fit={variant === "modal" ? "contain" : "cover"}
      className={variant === "modal" ? "h-full rounded-none" : "aspect-[4/3] rounded-lg"}
    />
  ) : (
    <PosterCover
      title={n.title}
      awardCode={n.award.code}
      variant="hero"
      className={variant === "modal" ? "!aspect-auto h-full w-full rounded-none" : undefined}
    />
  );

  const articleNode = (
    <article className="px-4 py-4 space-y-3">
      <h1 className="text-lg font-semibold">{n.title}</h1>
      <div className="text-sm text-neutral-500">
        提名人：<span className="text-neutral-700">{n.nominator.name}</span>
        {n.project ? <span className="ml-3">项目：{n.project}</span> : null}
        <span className="ml-3">{relTime(n.created_at)}</span>
      </div>
      <div className="whitespace-pre-wrap text-neutral-800 leading-relaxed text-sm">
        {n.content}
      </div>
    </article>
  );

  const commentsNode = (
    <section className="px-4 py-4 border-t">
      <h2 className="text-sm text-neutral-500 mb-3">评论 · {n.comment_count}</h2>
      <div className="space-y-4">
        {tops.map((t) => (
          <div key={t.id} className="flex gap-2">
            <Avatar user={t.user} />
            <div className="flex-1 min-w-0">
              <div className="text-sm">
                <span className="font-medium">{t.user.name}</span>
                {pinnedIds.has(t.id) && (
                  <span className="ml-2 px-1.5 py-0.5 rounded bg-accent-50 text-accent-600 text-[10px]">
                    热评
                  </span>
                )}
                <span className="text-xs text-neutral-400 ml-2">{relTime(t.created_at)}</span>
              </div>
              <div className="text-sm text-neutral-700">{t.content}</div>
              <div className="flex items-center gap-3 mt-1 text-xs text-neutral-400">
                <button
                  onClick={() => clickLikeComment(t)}
                  className={cn(
                    "inline-flex items-center gap-1",
                    t.liked_by_me ? "text-accent" : "hover:text-neutral-600",
                  )}
                >
                  <Heart size={12} fill={t.liked_by_me ? "currentColor" : "none"} />
                  {t.like_count > 0 ? t.like_count : ""}
                </button>
                <button className="hover:text-neutral-600" onClick={() => clickReply(t)}>
                  回复
                </button>
              </div>
              {(repliesByTop.get(t.id) ?? []).length > 0 && (
                <div className="mt-2 space-y-2 border-l border-neutral-100 pl-3">
                  {(repliesByTop.get(t.id) ?? []).map((r) => (
                    <div key={r.id} className="flex gap-2">
                      <Avatar user={r.user} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm">
                          <span className="font-medium">{r.user.name}</span>
                          {r.reply_to_user && r.reply_to_user.id !== t.user.id && (
                            <span className="text-neutral-400">
                              {" "}
                              回复 <span className="text-neutral-600">@{r.reply_to_user.name}</span>
                            </span>
                          )}
                          <span className="text-xs text-neutral-400 ml-2">
                            {relTime(r.created_at)}
                          </span>
                        </div>
                        <div className="text-sm text-neutral-700">{r.content}</div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-neutral-400">
                          <button
                            onClick={() => clickLikeComment(r)}
                            className={cn(
                              "inline-flex items-center gap-1",
                              r.liked_by_me ? "text-accent" : "hover:text-neutral-600",
                            )}
                          >
                            <Heart size={12} fill={r.liked_by_me ? "currentColor" : "none"} />
                            {r.like_count > 0 ? r.like_count : ""}
                          </button>
                          <button className="hover:text-neutral-600" onClick={() => clickReply(r)}>
                            回复
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {comments && comments.length === 0 && (
          <div className="text-sm text-neutral-400">还没有评论，来写第一条</div>
        )}
      </div>
    </section>
  );

  const inputNode = (
    <div className={cn("bg-white border-t", variant === "page" && "sticky bottom-0 z-10")}>
      {replyTo && (
        <div className="flex items-center justify-between px-3 pt-2 text-xs text-neutral-500">
          <span className="truncate">
            回复 <span className="text-neutral-700">@{replyTo.user.name}</span>
          </span>
          <button
            onClick={() => setReplyTo(null)}
            className="shrink-0 ml-2 p-1 text-neutral-400 hover:text-neutral-600"
            aria-label="取消回复"
          >
            <X size={14} />
          </button>
        </div>
      )}
      <div className="px-3 py-2 flex items-center gap-2">
        <button
          onClick={() => {
            if (!requireLogin()) like.mutate();
          }}
          className={cn(
            "w-9 h-9 shrink-0 rounded-full flex items-center justify-center",
            n.liked_by_me ? "text-accent" : "text-neutral-500",
          )}
        >
          <Heart size={20} fill={n.liked_by_me ? "currentColor" : "none"} />
        </button>
        <span className="text-xs text-neutral-500 w-6 shrink-0">{n.like_count}</span>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={() => requireLogin()}
          placeholder={replyTo ? `回复 @${replyTo.user.name}` : "写点什么…"}
          className="flex-1 min-w-0 h-9 rounded-full bg-neutral-100 px-3 text-base"
        />
        <button
          disabled={!draft.trim() || postComment.isPending}
          onClick={() => {
            if (!requireLogin()) postComment.mutate();
          }}
          className="shrink-0 inline-flex items-center px-3 h-9 rounded-full bg-brand text-white text-sm disabled:opacity-40"
        >
          发送
        </button>
      </div>
    </div>
  );

  const lightboxNode = (
    <AnimatePresence>
      {lightboxIndex !== null && hasImages && (
        <Lightbox
          key="lightbox"
          images={n.images}
          index={lightboxIndex}
          onIndexChange={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </AnimatePresence>
  );

  if (variant === "modal") {
    return (
      <div className="flex flex-col md:flex-row h-full bg-white overflow-hidden">
        <div className={cn("md:flex-1 h-[40vh] md:h-full min-h-0", hasImages && "bg-black")}>{galleryNode}</div>
        <div className="md:w-[420px] flex flex-col min-h-0 md:border-l flex-1">
          <div className="px-4 py-3 border-b shrink-0 text-sm">
            <span className="font-medium">{n.nominee_snapshot?.name}</span>
            <span className="ml-2 px-1.5 py-0.5 rounded bg-accent-50 text-accent-600 text-xs">
              {n.award.name}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto">
            {articleNode}
            {commentsNode}
          </div>
          {inputNode}
        </div>
        {lightboxNode}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="sticky top-14 bg-white border-b px-4 h-12 flex items-center gap-2 z-10">
        <button
          onClick={() => (loc.key === "default" ? nav("/") : nav(-1))}
          className="p-1 -ml-1"
          aria-label="返回"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="text-sm">
          <span className="font-medium">{n.nominee_snapshot?.name}</span>
          <span className="ml-2 px-1.5 py-0.5 rounded bg-accent-50 text-accent-600 text-xs">
            {n.award.name}
          </span>
        </div>
      </div>
      <div className="px-4 pt-4">{galleryNode}</div>
      {articleNode}
      {commentsNode}
      {inputNode}
      {lightboxNode}
    </div>
  );
}

function Avatar({ user, size = "md" }: { user: CommentItem["user"]; size?: "sm" | "md" }) {
  const cls = size === "sm" ? "w-7 h-7 text-xs" : "w-8 h-8 text-xs";
  return user.avatar ? (
    <img src={user.avatar} className={cn(cls, "rounded-full shrink-0")} alt="" />
  ) : (
    <div
      className={cn(
        cls,
        "rounded-full bg-neutral-200 flex items-center justify-center shrink-0",
      )}
    >
      {user.name.slice(0, 1)}
    </div>
  );
}
