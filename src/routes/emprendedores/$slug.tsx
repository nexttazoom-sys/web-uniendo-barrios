import { createFileRoute, notFound } from "@tanstack/react-router";
import { contentQuery } from "@/lib/content-query";
import { pageHead } from "@/lib/community";
import { Detail } from "@/components/community/content";

export const Route = createFileRoute("/emprendedores/$slug")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(contentQuery);
    const record = data.entrepreneurs.find((r) => r.slug === params.slug);
    if (!record) throw notFound();
    return { record, related: data.entrepreneurs.filter((r) => r.id !== record.id) };
  },
  component: EntrepreneurDetail,
  notFoundComponent: () => (
    <div className="container page-intro">
      <h1>REPORTAJE NO ENCONTRADO</h1>
      <p>Este reportaje de emprendedores no está publicado.</p>
    </div>
  ),
  head: ({ loaderData }) =>
    pageHead(
      loaderData?.record.title ?? "Emprendedores",
      loaderData?.record.body?.slice(0, 150) ??
        "Reportajes locales de emprendedores en Paipote, Atacama.",
      loaderData?.record.image,
    ),
});

function EntrepreneurDetail() {
  const data = Route.useLoaderData();
  return <Detail {...data} type="entrepreneurs" />;
}
