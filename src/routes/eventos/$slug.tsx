import { createFileRoute, notFound } from "@tanstack/react-router";
import { contentQuery } from "@/lib/content-query";
import { pageHead } from "@/lib/community";
import { Detail } from "@/components/community/content";

export const Route = createFileRoute("/eventos/$slug")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(contentQuery);
    const record = data.events.find((r) => r.slug === params.slug);
    if (!record) throw notFound();
    return { record, related: data.events.filter((r) => r.id !== record.id) };
  },
  component: EventDetail,
  notFoundComponent: () => (
    <div className="container page-intro">
      <h1>ENCUENTRO NO ENCONTRADO</h1>
      <p>Este encuentro no está publicado.</p>
    </div>
  ),
  head: ({ loaderData }) =>
    pageHead(
      loaderData?.record.title ?? "Evento",
      loaderData?.record.body?.slice(0, 150) ?? "Encuentros de Uniendo Barrios en Paipote.",
      loaderData?.record.image,
    ),
});

function EventDetail() {
  const data = Route.useLoaderData();
  return <Detail {...data} type="events" />;
}
