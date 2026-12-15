import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getAdminContent } from "@/lib/community.functions";
import { AdminDashboard, AdminLogin } from "@/components/community/admin";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
  head: () => ({
    meta: [
      { title: "Administración | Uniendo Barrios · Paipote" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

function AdminPage() {
  const queryClient = useQueryClient();
  const fetchAdmin = useServerFn(getAdminContent);
  const [authState, setAuthState] = useState<"checking" | "signed_out" | "signed_in">("checking");

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setAuthState(data.session ? "signed_in" : "signed_out");
      })
      .catch(() => {
        if (mounted) setAuthState("signed_out");
      });

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setAuthState(session ? "signed_in" : "signed_out");
    });

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const adminQuery = useQuery({
    queryKey: ["admin-content"],
    queryFn: () => fetchAdmin(),
    enabled: authState === "signed_in",
    retry: false,
  });

  if (authState === "checking") {
    return (
      <div className="admin-login">
        <div className="login-card" style={{ textAlign: "center" }}>
          <h1>ADMINISTRACIÓN</h1>
          <p>Verificando sesión…</p>
        </div>
      </div>
    );
  }

  if (authState === "signed_out") {
    return (
      <AdminLogin
        onSuccess={() => {
          setAuthState("signed_in");
          void queryClient.invalidateQueries({ queryKey: ["admin-content"] });
        }}
      />
    );
  }

  if (adminQuery.isPending) {
    return (
      <div className="admin-login">
        <div className="login-card" style={{ textAlign: "center" }}>
          <h1>CARGANDO PANEL</h1>
          <p>Obteniendo contenidos y mensajes de la agrupación…</p>
        </div>
      </div>
    );
  }

  if (adminQuery.isError || !adminQuery.data) {
    return (
      <AdminLogin
        onSuccess={() => {
          setAuthState("signed_in");
          void adminQuery.refetch();
        }}
      />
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
        await supabase.auth.signOut();
        queryClient.removeQueries({ queryKey: ["admin-content"] });
        setAuthState("signed_out");
      }}
    />
  );
}
