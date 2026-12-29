import axios from "axios";
import { httpClient } from "@/lib/http/client";
import type {
  SuffixListFilters,
  SuffixListResponse,
  SuffixListSuccessResponse,
  SuffixSaveResponse,
  SuffixSaveRoutePayload,
  SyncMtrGroupFromSuffixResponse,
  SyncMtrGroupFromSuffixSuccessResponse,
} from "@/lib/suffix-management/types";

const LIST_FALLBACK_ERROR = "Αποτυχία φόρτωσης των suffix.";
const SAVE_FALLBACK_ERROR = "Η αποθήκευση δεν ολοκληρώθηκε.";
const SYNC_FALLBACK_ERROR = "Ο συγχρονισμός ομάδων ειδών δεν ολοκληρώθηκε.";

function getSuffixError(error: unknown, fallbackMessage: string): Error {
  if (axios.isAxiosError(error)) {
    const response = error.response?.data as
      | { error?: unknown; message?: unknown }
      | undefined;
    const message = response?.error ?? response?.message;

    if (typeof message === "string" && message.trim()) {
      return new Error(message.trim());
    }
  }

  return error instanceof Error ? error : new Error(fallbackMessage);
}

export async function fetchSuffixList(
  filters: SuffixListFilters
): Promise<SuffixListSuccessResponse> {
  try {
    const { data } = await httpClient.post<SuffixListResponse>(
      "/api/suffix-management",
      filters
    );

    if (data.success !== true) {
      throw new Error(data.error?.trim() || LIST_FALLBACK_ERROR);
    }

    return data;
  } catch (error) {
    throw getSuffixError(error, LIST_FALLBACK_ERROR);
  }
}

export async function saveSuffixRows(
  payload: SuffixSaveRoutePayload
): Promise<SuffixSaveResponse> {
  try {
    const { data } = await httpClient.patch<SuffixSaveResponse>(
      "/api/suffix-management",
      payload
    );

    return data;
  } catch (error) {
    throw getSuffixError(error, SAVE_FALLBACK_ERROR);
  }
}

/** Runs SYNC_MTRGROUP_FROM_SUFIX; an empty suffix syncs every suffix. */
export async function syncMtrGroupFromSuffix(
  sufix: string
): Promise<SyncMtrGroupFromSuffixSuccessResponse> {
  try {
    const { data } = await httpClient.post<SyncMtrGroupFromSuffixResponse>(
      "/api/suffix-management/sync-mtrgroup",
      { sufix }
    );

    if (data.success !== true) {
      throw new Error(data.error?.trim() || SYNC_FALLBACK_ERROR);
    }

    return data;
  } catch (error) {
    throw getSuffixError(error, SYNC_FALLBACK_ERROR);
  }
}
