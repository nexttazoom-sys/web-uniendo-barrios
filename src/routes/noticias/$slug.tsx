import { createFileRoute, notFound } from "@tanstack/react-router";
import { contentQuery } from "@/lib/content-query";
import { pageHead } from "@/lib/community";
import { Detail } from "@/components/community/content";

export const Route = createFileRoute("/noticias/$slug")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(contentQuery);
    const record = data.news.find((r) => r.slug === params.slug);
    if (!record) throw notFound();
    return { record, related: data.news.filter((r) => r.id !== record.id) };
  },
  component: NewsDetail,
  notFoundComponent: () => (
    <div className="container page-intro">
      <h1>NOTICIA NO ENCONTRADA</h1>
      <p>Esta noticia no está publicada.</p>
    </div>
  ),
  head: ({ loaderData }) =>
    pageHead(
      loaderData?.record.title ?? "Noticia",
      loaderData?.record.body?.slice(0, 150) ?? "Historias de Uniendo Barrios en Paipote.",
      loaderData?.record.image,
    ),
});

function NewsDetail() {
  const data = Route.useLoaderData();
  return <Detail {...data} type="news" />;
}
