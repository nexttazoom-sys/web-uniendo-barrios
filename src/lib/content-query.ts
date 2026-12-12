import { queryOptions } from '@tanstack/react-query';
import { getPublicContent } from './community.functions';
export const contentQuery=queryOptions({queryKey:['public-content'],queryFn:()=>getPublicContent(),staleTime:60000});
