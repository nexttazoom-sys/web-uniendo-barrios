import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/$")({
  component: AdminPrivateRedirect,
  head: () => ({
    meta: [
      { title: "Administración | Uniendo Barrios – Paipote" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

function AdminPrivateRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        void navigate({ to: data.session ? "/admin" : "/admin/login", replace: true });
      })
      .catch(() => {
        if (mounted) void navigate({ to: "/admin/login", replace: true });
      });
    return () => {
      mounted = false;
    };
  }, [navigate]);

  return (
    <div className="admin-login">
      <div className="login-card" style={{ textAlign: "center" }}>
        <h1>ADMINISTRACIÓN</h1>
        <p>Verificando acceso privado…</p>
      </div>
    </div>
  );
}
