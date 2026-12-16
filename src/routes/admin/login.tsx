import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { hasActiveAdminSession } from "@/lib/cms";
import { AdminLogin } from "@/components/community/admin";

export const Route = createFileRoute("/admin/login")({
  component: AdminLoginPage,
  head: () => ({
    meta: [
      { title: "Acceso Administrador | Uniendo Barrios – Paipote" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

function AdminLoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    let mounted = true;
    hasActiveAdminSession()
      .then((session) => {
        if (mounted && session) {
          void navigate({ to: "/admin", replace: true });
        }
      })
      .catch(() => {
        // Ignore session check errors
      });
    return () => {
      mounted = false;
    };
  }, [navigate]);

  return (
    <AdminLogin
      onSuccess={() => {
        void queryClient.invalidateQueries({ queryKey: ["admin-content"] });
        void queryClient.invalidateQueries({ queryKey: ["public-content"] });
        void navigate({ to: "/admin", replace: true });
      }}
    />
  );
}
