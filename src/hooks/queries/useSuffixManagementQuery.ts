"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  fetchSuffixItems,
  fetchSuffixList,
  saveSuffixRows,
  syncMtrGroupFromSuffix,
} from "@/lib/api-client/suffix-management";
import type {
  SuffixListFilters,
  SuffixSaveRoutePayload,
} from "@/lib/suffix-management/types";

export const suffixListQueryRoot = ["suffix-management", "getlist"] as const;

export const suffixListQueryKey = (filters: SuffixListFilters) =>
  [...suffixListQueryRoot, filters] as const;

type SuffixListQueryOptions = {
  enabled?: boolean;
};

export function useSuffixListQuery(
  filters: SuffixListFilters,
  options?: SuffixListQueryOptions
) {
  return useQuery({
    queryKey: suffixListQueryKey(filters),
    queryFn: () => fetchSuffixList(filters),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}

export function useSaveSuffixMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SuffixSaveRoutePayload) => saveSuffixRows(payload),
    onSuccess: (response) => {
      if ((response.saved ?? 0) > 0) {
        void queryClient.invalidateQueries({
          queryKey: suffixListQueryRoot,
          refetchType: "none",
        });
      }
    },
  });
}

export function useSyncMtrGroupFromSuffixMutation() {
  return useMutation({
    mutationFn: (sufix: string) => syncMtrGroupFromSuffix(sufix),
  });
}

const suffixItemsQueryRoot = ["suffix-management", "items"] as const;

/** One suffix: COUNT summary. */
export function useSuffixItemsSummaryQuery(sufix: string, enabled = true) {
  return useQuery({
    queryKey: [...suffixItemsQueryRoot, "COUNT", sufix] as const,
    queryFn: () => fetchSuffixItems({ sufix, mode: "COUNT" }),
    enabled: enabled && Boolean(sufix),
  });
}

/** One suffix: every item, largest balance first. */
export function useSuffixItemsListQuery(sufix: string, enabled = true) {
  return useQuery({
    queryKey: [...suffixItemsQueryRoot, "LIST", sufix] as const,
    queryFn: () => fetchSuffixItems({ sufix, mode: "LIST" }),
    enabled: enabled && Boolean(sufix),
  });
}

/** One group: every suffix it holds, each with its summary. */
export function useGroupSuffixesQuery(zgroup: string, enabled = true) {
  return useQuery({
    queryKey: [...suffixItemsQueryRoot, "ZGROUP", zgroup] as const,
    queryFn: () => fetchSuffixItems({ zgroup }),
    enabled: enabled && Boolean(zgroup),
  });
}
