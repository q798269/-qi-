import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { authApi } from "@/api";
import { useAuth } from "@/hooks/useAuth";

export default function LoginCallback() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const setSession = useAuth((s) => s.setSession);
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const code = sp.get("code");
    const state = sp.get("state") || "/";
    if (!code) {
      nav("/login", { replace: true });
      return;
    }
    void (async () => {
      try {
        const { access_token, user } = await authApi.feishuCallback(code);
        setSession(access_token, user);
        nav(decodeURIComponent(state), { replace: true });
      } catch {
        nav("/login?error=feishu_failed", { replace: true });
      }
    })();
  }, [sp, nav, setSession]);

  return <div className="p-10 text-center text-neutral-400">飞书登录中…</div>;
}
