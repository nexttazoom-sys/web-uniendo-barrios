import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  fetchAdminData,
  hasActiveAdminSession,
  logoutAdmin,
  onAdminAuthChange,
} from "@/lib/cms";
import { AdminDashboard } from "@/components/community/admin";

export const Route = createFileRoute("/admin/")({
  component: AdminIndexPage,
  head: () => ({
    meta: [
      { title: "Panel de Administración | Uniendo Barrios – Paipote" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

function AdminIndexPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [authState, setAuthState] = useState<"checking" | "signed_out" | "signed_in">("checking");

  useEffect(() => {
    let mounted = true;
    const sync = () => {
      hasActiveAdminSession()
        .then((session) => {
          if (mounted) setAuthState(session ? "signed_in" : "signed_out");
        })
        .catch(() => {
          if (mounted) setAuthState("signed_out");
        });
    };
    sync();
    const unsub = onAdminAuthChange(sync);
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const adminQuery = useQuery({
    queryKey: ["admin-content"],
    queryFn: () => fetchAdminData(),
    enabled: authState === "signed_in",
    retry: false,
  });

  useEffect(() => {
    if (authState === "signed_out" || adminQuery.isError) {
      void navigate({ to: "/admin/login", replace: true });
    }
  }, [authState, adminQuery.isError, navigate]);

  if (authState !== "signed_in" || adminQuery.isPending || !adminQuery.data) {
    return (
      <div className="admin-login">
        <div className="login-card" style={{ textAlign: "center" }}>
          <h1>ADMINISTRACIÓN</h1>
          <p>Verificando acceso privado…</p>
        </div>
      </div>
    );
  }

  return (
    <AdminDashboard
      data={adminQuery.data}
      isFetching={adminQuery.isFetching}
      onRefresh={() => {
        void adminQuery.refetch();
      }}
      onLogout={async () => {
        await logoutAdmin();
        queryClient.removeQueries({ queryKey: ["admin-content"] });
        void navigate({ to: "/admin/login", replace: true });
      }}
    />
  );
}
