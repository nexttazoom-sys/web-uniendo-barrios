import { queryOptions } from "@tanstack/react-query";
import { fetchPublicContent } from "./cms";

export const contentQuery = queryOptions({
  queryKey: ["public-content"],
  queryFn: () => fetchPublicContent(),
  staleTime: 60000,
});
