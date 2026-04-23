import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigationType, useSearchParams } from "react-router-dom";
import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { awardApi, nominationApi, type SortKey } from "@/api";
import { Heart, MessageCircle, Share2, Keyboard, Wrench, BookOpen, Search, PenSquare, ArrowUp, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import PosterCover from "@/components/PosterCover";

const TABS: { key: SortKey; label: string }[] = [
  { key: "default", label: "综合排序" },
  { key: "hot", label: "最热" },
  { key: "new", label: "最新" },
  { key: "3m", label: "最近三个月" },
];

const SORT_KEYS: SortKey[] = ["default", "hot", "new", "3m"];
const SCROLL_KEY = "home:scroll";

export default function Home() {
  const [params, setParams] = useSearchParams();
  const navType = useNavigationType();
  const location = useLocation();

  const sort: SortKey = (SORT_KEYS as string[]).includes(params.get("sort") ?? "")
    ? (params.get("sort") as SortKey)
    : "default";
  const q = params.get("q") ?? "";
  const awardIdRaw = params.get("award_id");
  const awardId = awardIdRaw ? Number(awardIdRaw) : undefined;

  const updateParams = (patch: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === "" || v === null) next.delete(k);
      else next.set(k, String(v));
    }
    setParams(next, { replace: true });
  };

  const searchRef = useRef<HTMLInputElement>(null);
  const contentTopRef = useRef<HTMLDivElement>(null);
  const size = 20;

  const { data: awards } = useQuery({
    queryKey: ["awards"],
    queryFn: awardApi.list,
    staleTime: 5 * 60 * 1000,
  });

  const {
    data,
    isLoading,
    isFetching,
    isFetchingNextPage,
    fetchNextPage,
    hasNextPage,
  } = useInfiniteQuery({
    queryKey: ["nominations", sort, q, awardId],
    queryFn: ({ pageParam }) =>
      nominationApi.list({ sort, page: pageParam as number, size, q: q || undefined, award_id: awardId }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0);
      return loaded < lastPage.total ? pages.length + 1 : undefined;
    },
    // 切筛选/排序时保留旧内容，避免页面抖动；由顶部加载胶囊提示正在刷新
    placeholderData: (prev) => prev,
  });

  const items = data?.pages.flatMap((p) => p.items) ?? [];
  const total = data?.pages[0]?.total ?? 0;

  const goldKeyboard = awards?.find((a) => a.code === "gold_keyboard");
  const goldWrench = awards?.find((a) => a.code === "gold_wrench");

  const toggleAward = (id?: number) => {
    const next = awardId === id ? undefined : id;
    updateParams({ award_id: next });
  };

  // 滚动位置保存/恢复：滚动时持续写 sessionStorage，POP 返回时等数据加载到足够高度再还原
  const scrollKey = `${SCROLL_KEY}:${params.toString()}`;
  const pendingRestoreRef = useRef<number | null>(null);
  const initRef = useRef(false);
  if (!initRef.current) {
    initRef.current = true;
    if (navType === "POP") {
      const saved = sessionStorage.getItem(scrollKey);
      if (saved !== null) pendingRestoreRef.current = Number(saved);
    }
  }

  // 切换筛选/排序时不滚动，原地刷新；POP 还原交给下面的 effect
  // （先前切换筛选会回到顶部，现在改为保持位置 + 顶部加载胶囊）

  // POP 还原：内容高度够了再滚，不够就继续拉下一页
  useEffect(() => {
    if (pendingRestoreRef.current == null || !data) return;
    const y = pendingRestoreRef.current;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (y <= maxScroll + 2) {
      pendingRestoreRef.current = null;
      requestAnimationFrame(() => window.scrollTo(0, y));
      return;
    }
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    } else {
      pendingRestoreRef.current = null;
      requestAnimationFrame(() => window.scrollTo(0, Math.max(0, maxScroll)));
    }
  }, [data, hasNextPage, isFetchingNextPage, fetchNextPage]);

  // 持续保存滚动位置
  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      if (window.location.pathname !== "/") return;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (window.location.pathname !== "/") return;
        sessionStorage.setItem(scrollKey, String(window.scrollY));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [scrollKey]);

  // 触底哨兵 + IntersectionObserver 自动加载下一页
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-4">
      {/* banner */}
      <div className="relative aspect-video w-full rounded-2xl bg-gradient-to-br from-brand-50 via-white to-accent-50 mb-3 overflow-hidden ring-1 ring-brand-100/60">
        <div aria-hidden className="absolute -top-16 -left-10 w-64 h-64 rounded-full bg-brand-200/40 blur-3xl" />
        <div aria-hidden className="absolute -bottom-20 -right-10 w-72 h-72 rounded-full bg-accent-100/60 blur-3xl" />
        <div className="absolute inset-0 flex items-center px-6 md:px-10">
          <div>
            <h1 className="text-2xl md:text-4xl font-bold text-neutral-800">看见身边的闪光</h1>
            <p className="text-sm md:text-base text-neutral-500 mt-1">金键盘 · 金扳手,把掌声献给值得被看见的人</p>
          </div>
        </div>
      </div>

      {/* 快捷入口:三个 + 立即提名 */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        <QuickButton
          icon={<Keyboard size={16} />}
          label="金键盘"
          active={awardId === goldKeyboard?.id}
          onClick={() => goldKeyboard && toggleAward(goldKeyboard.id)}
        />
        <QuickButton
          icon={<Wrench size={16} />}
          label="金扳手"
          active={awardId === goldWrench?.id}
          onClick={() => goldWrench && toggleAward(goldWrench.id)}
        />
        <Link
          to="/awards"
          className="h-11 rounded-full bg-white border flex items-center justify-center gap-1.5 text-sm text-neutral-700 hover:border-neutral-300"
        >
          <BookOpen size={16} />
          <span>奖项解读</span>
        </Link>
        <Link
          to="/nominate"
          className="h-11 rounded-full bg-brand text-white font-medium flex items-center justify-center gap-1.5 text-sm shadow-sm hover:bg-brand/90"
        >
          立即提名
        </Link>
      </div>

      {/* search + sort */}
      <div className="flex items-center gap-2 mb-3">
        <input
          ref={searchRef}
          value={q}
          onChange={(e) => updateParams({ q: e.target.value })}
          placeholder="搜索关键字"
          className="h-9 px-3 rounded-full border bg-white text-sm flex-1"
        />
      </div>
      <div ref={contentTopRef} className="scroll-mt-16 flex gap-1 mb-4 border-b overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => updateParams({ sort: t.key === "default" ? undefined : t.key })}
            className={cn(
              "px-3 h-9 text-sm whitespace-nowrap border-b-2 -mb-px",
              sort === t.key ? "text-brand border-brand font-medium" : "text-neutral-500 border-transparent",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {(isLoading || (isFetching && !isFetchingNextPage)) && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 bg-white/90 border rounded-full px-3 py-1 shadow-sm text-xs text-neutral-500 flex items-center gap-2">
          <span className="inline-block w-3 h-3 border-2 border-neutral-300 border-t-brand rounded-full animate-spin" />
          加载中
        </div>
      )}

      <div className={cn("grid grid-cols-2 md:grid-cols-4 gap-3 transition-opacity", isFetching && !isLoading && !isFetchingNextPage ? "opacity-60" : "")}>
        {items.map((it) => (
          <Link key={it.id} to={`/n/${it.id}`} state={{ backgroundLocation: location }} className="rounded-xl bg-white border overflow-hidden hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
            <div className="aspect-[3/4] bg-neutral-100">
              {it.cover_url ? (
                <img src={it.cover_url} alt="" className="w-full h-full object-cover" />
              ) : (
                <PosterCover title={it.title} awardCode={it.award.code} variant="card" />
              )}
            </div>
            <div className="p-2">
              <div className="flex items-center gap-1 text-xs text-neutral-500 mb-1">
                <span className="px-1.5 py-0.5 rounded bg-accent-50 text-accent-600">{it.award.name}</span>
              </div>
              <div className="font-medium text-sm line-clamp-2 text-neutral-800">{it.title}</div>
              <div className="text-xs text-neutral-500 mt-1 truncate">
                {it.nominee_snapshot?.name}
                {it.nominee_snapshot?.department_name ? ` · ${it.nominee_snapshot.department_name}` : ""}
              </div>
              <div className="flex items-center justify-between mt-2 text-xs text-neutral-500">
                <span className="inline-flex items-center gap-1"><Heart size={12} />{it.like_count}</span>
                <span className="inline-flex items-center gap-1"><MessageCircle size={12} />{it.comment_count}</span>
                <button
                  className="inline-flex items-center gap-1 hover:text-brand"
                  onClick={(e) => {
                    e.preventDefault();
                    const url = `${window.location.origin}/n/${it.id}`;
                    navigator.clipboard?.writeText(url);
                  }}
                >
                  <Share2 size={12} />分享
                </button>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* 触底加载 */}
      <div ref={sentinelRef} aria-hidden className="h-1" />
      <div className="mt-6 mb-2 flex items-center justify-center text-xs text-neutral-400">
        {isFetchingNextPage ? (
          <span className="inline-flex items-center gap-2">
            <span className="inline-block w-3 h-3 border-2 border-neutral-300 border-t-brand rounded-full animate-spin" />
            加载中
          </span>
        ) : !hasNextPage && total > 0 ? (
          <span>已经到底了</span>
        ) : null}
      </div>

      {/* 右下角工具按钮:回到顶部 / 刷新 */}
      {createPortal(
        <div className="fixed right-4 bottom-4 z-40 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              contentTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            title="回到顶部"
            aria-label="回到顶部"
            className="w-10 h-10 rounded-full bg-white border border-neutral-200 shadow-md flex items-center justify-center text-neutral-600 hover:text-brand hover:border-neutral-300"
          >
            <ArrowUp size={18} />
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            title="刷新"
            aria-label="刷新"
            className="w-10 h-10 rounded-full bg-white border border-neutral-200 shadow-md flex items-center justify-center text-neutral-600 hover:text-brand hover:border-neutral-300"
          >
            <RefreshCw size={18} />
          </button>
        </div>,
        document.body,
      )}

      {/* 右侧 Float Menu - portal 到 body 避免被 motion.div 的 transform 吞掉 fixed */}
      {createPortal(
        <div className="flex flex-col items-end gap-2 fixed right-0 top-1/2 -translate-y-1/2 z-40">
          <FloatItem
            to="/nominate"
            icon={<PenSquare size={18} />}
            label="立即提名"
            primary
          />
          <FloatItem
            to="/awards"
            icon={<BookOpen size={18} />}
            label="奖项解读"
          />
          <FloatItem
            icon={<Search size={18} />}
            label="搜索"
            onClick={() => {
              window.scrollTo({ top: 0, behavior: "smooth" });
              setTimeout(() => searchRef.current?.focus(), 300);
            }}
          />
        </div>,
        document.body,
      )}
    </div>
  );
}

function QuickButton({
  icon, label, active, onClick,
}: {
  icon: ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "h-11 rounded-full border flex items-center justify-center gap-1.5 text-sm transition",
        active
          ? "bg-accent-50 border-accent/60 text-accent-600"
          : "bg-white text-neutral-700 hover:border-neutral-300",
      )}
    >
      <span className="text-accent">{icon}</span>
      <span>{label}</span>
    </button>
  );
}

function FloatItem({
  to, icon, label, primary, onClick,
}: {
  to?: string;
  icon: ReactNode;
  label: string;
  primary?: boolean;
  onClick?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!expanded) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setExpanded(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [expanded]);

  const handleClick = (e: ReactMouseEvent<HTMLElement>) => {
    if (expanded) {
      setExpanded(false);
      onClick?.();
      return;
    }
    e.preventDefault();
    setExpanded(true);
  };
  const handlePointerEnter = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse") setExpanded(true);
  };
  const handlePointerLeave = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse") setExpanded(false);
  };

  const cls = cn(
    "h-12 flex items-center overflow-hidden rounded-l-full shadow-md transition-[width] duration-300 ease-out",
    expanded ? "w-[7rem]" : "w-12",
    primary ? "bg-brand text-white"
            : "bg-white text-neutral-700 border border-r-0 border-neutral-200",
  );
  const inner = (
    <>
      <span className="w-12 h-12 shrink-0 flex items-center justify-center">{icon}</span>
      <span className="text-sm whitespace-nowrap pr-3">{label}</span>
    </>
  );
  return to ? (
    <Link
      to={to}
      title={label}
      ref={ref as RefObject<HTMLAnchorElement>}
      className={cls}
      onClick={handleClick}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      {inner}
    </Link>
  ) : (
    <button
      title={label}
      ref={ref as RefObject<HTMLButtonElement>}
      className={cls}
      onClick={handleClick}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      {inner}
    </button>
  );
}
