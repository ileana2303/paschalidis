import { httpClient } from "@/lib/http/client";
import type {
  PickingListDeletePayload,
  PickingListDeleteResponse,
  PickingListDocumentResponse,
  PickingListLineUpdatePayload,
  PickingListLineUpdateResponse,
  PickingListResponse,
  PickingListUpdatePayload,
  PickingListUpdateResponse,
  PickingStatus,
} from "@/lib/picking-list";

export async function fetchPickingListDocument(
  findoc: string,
  branch: string,
  signal?: AbortSignal
): Promise<PickingListDocumentResponse> {
  const { data } = await httpClient.get<PickingListDocumentResponse>(
    "/api/picking-list",
    { params: { findoc, branch }, signal }
  );

  if (!data.success) {
    throw new Error(data.message ?? "Αποτυχία φόρτωσης γραμμών παραγγελίας.");
  }

  return data;
}

export async function updatePickingListLine(
  payload: PickingListLineUpdatePayload
): Promise<PickingListLineUpdateResponse> {
  const { data } = await httpClient.put<PickingListLineUpdateResponse>(
    "/api/picking-list",
    payload
  );

  if (!data.success) {
    throw new Error(data.message ?? "Αποτυχία ενημέρωσης γραμμής.");
  }

  return data;
}

export async function fetchPickingList(
  status?: PickingStatus,
  signal?: AbortSignal
): Promise<PickingListResponse> {
  const { data } = await httpClient.post<PickingListResponse>(
    "/api/picking-list",
    status ? { status } : {},
    { signal }
  );

  if (!data.success) {
    throw new Error(data.message ?? "Αποτυχία φόρτωσης Picking List.");
  }

  return data;
}

export async function updatePickingListOrder(
  payload: PickingListUpdatePayload
): Promise<PickingListUpdateResponse> {
  const { data } = await httpClient.patch<PickingListUpdateResponse>(
    "/api/picking-list",
    payload
  );

  if (!data.success) {
    throw new Error(data.message ?? "Αποτυχία ενημέρωσης Picking List.");
  }

  return data;
}

export async function deletePickingListOrder(
  payload: PickingListDeletePayload
): Promise<PickingListDeleteResponse> {
  const { data } = await httpClient.delete<PickingListDeleteResponse>(
    "/api/picking-list",
    { data: payload }
  );

  if (!data.success) {
    throw new Error(data.message ?? "Αποτυχία διαγραφής παραγγελίας.");
  }

  return data;
}
