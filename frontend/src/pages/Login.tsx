import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { authApi } from "@/api";
import { useAuth } from "@/hooks/useAuth";

const FEISHU_APP_ID = import.meta.env.VITE_FEISHU_APP_ID as string;
const FEISHU_REDIRECT_URI = import.meta.env.VITE_FEISHU_REDIRECT_URI as string;

export default function Login() {
  const [sp] = useSearchParams();
  const redirect = sp.get("redirect") || "/";
  const nav = useNavigate();
  const setSession = useAuth((s) => s.setSession);

  const [devOpenId, setDevOpenId] = useState("dev_u_001");
  const [devName, setDevName] = useState("开发测试");
  const [devDept, setDevDept] = useState("工程中心");
  const [err, setErr] = useState<string | null>(null);

  const goFeishu = () => {
    if (!FEISHU_APP_ID) {
      setErr("尚未配置飞书 App ID，请使用开发登录或联系管理员。");
      return;
    }
    const state = encodeURIComponent(redirect);
    const scope = encodeURIComponent(
      "contact:user.base:readonly contact:user.basic_profile:readonly contact:user:search contact:user.employee_id:readonly"
    );
    const url =
      `https://accounts.feishu.cn/open-apis/authen/v1/authorize` +
      `?client_id=${FEISHU_APP_ID}` +
      `&redirect_uri=${encodeURIComponent(FEISHU_REDIRECT_URI)}` +
      `&response_type=code` +
      `&scope=${scope}` +
      `&state=${state}`;
    window.location.href = url;
  };

  const devLogin = async () => {
    setErr(null);
    try {
      const { access_token, user } = await authApi.devLogin({
        open_id: devOpenId,
        name: devName,
        department_name: devDept || undefined,
      });
      setSession(access_token, user);
      nav(redirect, { replace: true });
    } catch (e) {
      setErr(String((e as { message?: string })?.message || e));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm bg-white rounded-xl shadow-sm p-6 space-y-5">
        <div className="text-center">
          <div className="text-2xl font-bold text-brand">提名墙</div>
          <div className="text-sm text-neutral-500 mt-1">使用飞书账号登录</div>
        </div>
        <button onClick={goFeishu} className="w-full h-11 rounded-lg bg-brand text-white font-medium">
          飞书登录
        </button>

        <details className="text-xs text-neutral-500">
          <summary className="cursor-pointer">开发/调试登录</summary>
          <div className="mt-2 space-y-2">
            <input value={devOpenId} onChange={(e) => setDevOpenId(e.target.value)}
              placeholder="open_id" className="h-9 w-full px-2 border rounded text-sm" />
            <input value={devName} onChange={(e) => setDevName(e.target.value)}
              placeholder="姓名" className="h-9 w-full px-2 border rounded text-sm" />
            <input value={devDept} onChange={(e) => setDevDept(e.target.value)}
              placeholder="部门（可选）" className="h-9 w-full px-2 border rounded text-sm" />
            <button onClick={devLogin} className="w-full h-9 rounded border text-sm">
              开发登录
            </button>
            <div className="text-[11px] text-neutral-400">
              仅当后端 DEV_FAKE_LOGIN=true 时生效，上线前请关闭。
            </div>
          </div>
        </details>

        {err && <div className="text-sm text-red-500">{err}</div>}
        <div className="text-center">
          <Link to="/" className="text-xs text-neutral-400">返回首页</Link>
        </div>
      </div>
    </div>
  );
}
