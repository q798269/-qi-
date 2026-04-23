import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useOutlet } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";

const SCROLL_TOP_ROUTES = ["/nominate", "/awards", "/admin"];

export default function AppLayout() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const nav = useNavigate();
  const location = useLocation();
  const outlet = useOutlet();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    // 如果走的是 background location 模式(点首页卡片开 Modal),不要滚动背景页
    const state = location.state as { backgroundLocation?: unknown } | null;
    if (state?.backgroundLocation) return;
    if (SCROLL_TOP_ROUTES.includes(location.pathname) || location.pathname.startsWith("/n/")) {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, location.state]);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [menuOpen]);

  return (
    <div className="min-h-full flex flex-col">
      <header className="sticky top-0 z-20 bg-white border-b">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center gap-3">
          <Link to="/" className="font-bold text-brand text-lg">提名墙</Link>
          <Link to="/awards" className="text-sm text-neutral-600 hover:text-neutral-900">奖项解读</Link>
          <div className="flex-1" />
          {user ? (
            <>
              {user.role === "admin" && (
                <Link to="/admin" className="text-sm text-neutral-600">后台</Link>
              )}
              <div
                className="relative"
                ref={menuRef}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") {
                    if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null; }
                    setMenuOpen(true);
                  }
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === "mouse") {
                    if (closeTimer.current) clearTimeout(closeTimer.current);
                    closeTimer.current = window.setTimeout(() => setMenuOpen(false), 400);
                  }
                }}
              >
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  onFocus={() => setMenuOpen(true)}
                  className="flex items-center rounded-full focus:outline-none focus:ring-2 focus:ring-brand/40"
                  title={user.name}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                >
                  {user.avatar ? (
                    <img src={user.avatar} alt="" className="w-8 h-8 rounded-full" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-neutral-200 flex items-center justify-center text-xs">
                      {user.name.slice(0, 1)}
                    </div>
                  )}
                </button>
                <div
                  role="menu"
                  className={`absolute top-full left-0 mt-2 w-60 rounded-xl border bg-white shadow-lg overflow-hidden z-30 transition-opacity duration-500 ${
                    menuOpen ? "opacity-100" : "opacity-0 pointer-events-none"
                  }`}
                >
                  <div className="flex items-center gap-3 p-3 border-b bg-neutral-50">
                    {user.avatar ? (
                      <img src={user.avatar} alt="" className="w-10 h-10 rounded-full" />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-neutral-200 flex items-center justify-center text-sm">
                        {user.name.slice(0, 1)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{user.name}</div>
                      {user.department_name && (
                        <div className="text-xs text-neutral-500 truncate">{user.department_name}</div>
                      )}
                      <div className="text-xs text-neutral-400">
                        {user.role === "admin" ? "管理员" : "成员"}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => { setMenuOpen(false); logout(); nav("/"); }}
                    className="w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    注销账户
                  </button>
                </div>
              </div>
            </>
          ) : (
            <Link to="/login" className="text-sm text-brand">登录</Link>
          )}
        </div>
      </header>
      <main className="flex-1 relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
