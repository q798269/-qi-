import { useEffect } from "react";
import { Route, Routes, Navigate, useLocation, useNavigate, type Location } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { useAuth } from "./hooks/useAuth";
import { getToken } from "./api/client";
import Home from "./pages/Home";
import Detail from "./pages/Detail";
import Nominate from "./pages/Nominate";
import AwardGuide from "./pages/AwardGuide";
import Login from "./pages/Login";
import LoginCallback from "./pages/LoginCallback";
import AdminReview from "./pages/admin/Review";
import AppLayout from "./layouts/AppLayout";
import NominationModal from "./components/NominationModal";

function RequireAuth({ children }: { children: JSX.Element }) {
  const user = useAuth((s) => s.user);
  const loc = useLocation();
  if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return children;
}

function RequireAdmin({ children }: { children: JSX.Element }) {
  const user = useAuth((s) => s.user);
  const loc = useLocation();
  if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (user.role !== "admin") return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const refresh = useAuth((s) => s.refresh);
  useEffect(() => {
    if (getToken()) void refresh();
  }, [refresh]);

  const location = useLocation();
  const nav = useNavigate();
  const state = location.state as { backgroundLocation?: Location } | null;
  const background = state?.backgroundLocation;

  const modalMatch = background ? location.pathname.match(/^\/n\/(\d+)$/) : null;
  const modalNid = modalMatch ? Number(modalMatch[1]) : null;

  return (
    <>
      <Routes location={background || location}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/n/:id" element={<Detail />} />
          <Route path="/awards" element={<AwardGuide />} />
          <Route path="/nominate" element={<RequireAuth><Nominate /></RequireAuth>} />
          <Route path="/admin" element={<RequireAdmin><AdminReview /></RequireAdmin>} />
        </Route>
        <Route path="/login" element={<Login />} />
        <Route path="/login/callback" element={<LoginCallback />} />
      </Routes>
      <AnimatePresence>
        {modalNid !== null && (
          <NominationModal key={`nm-${modalNid}`} nid={modalNid} onClose={() => nav(-1)} />
        )}
      </AnimatePresence>
    </>
  );
}
