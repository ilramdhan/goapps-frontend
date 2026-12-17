"use client"

// TQM sample request hooks: list/get/history + create/update and the workflow actions.
// A 412 from the BFF means the status changed underneath (FailedPrecondition): toast "Request changed - reload" and refetch.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { apiClient, ApiError, buildQueryString } from "@/lib/api"
import {
  CreateTqmSampleRequestResponse,
  GetTqmSampleRequestResponse,
  ListTqmSampleRequestHistoryResponse,
  ListTqmSampleRequestsResponse,
  TqmSampleRequestStatus,
  type TqmSampleAdviceDetail,
  type TqmSampleColorDetail,
  type TqmSampleRequest,
} from "@/types/generated/finance/v1/tqm_sample_request"
import type { ListTqmSampleRequestsParams } from "@/types/finance/tqm-sample-request"

const BASE = "/api/v1/finance/tqm-sample/requests"
// Writes are not idempotent (create/duplicate insert, submit takes a number): never auto-retry a 5xx.
export const NO_RETRY = { retries: 0 }
export const tqmRequestKeys = {
  all: ["finance", "tqm-sample-request"] as const,
  list: (p: ListTqmSampleRequestsParams) => ["finance", "tqm-sample-request", "list", p] as const,
  detail: (id: number) => ["finance", "tqm-sample-request", "detail", id] as const,
  history: (id: number) => ["finance", "tqm-sample-request", "history", id] as const,
}

export function useTqmSampleRequests(params: ListTqmSampleRequestsParams) {
  return useQuery({
    queryKey: tqmRequestKeys.list(params),
    queryFn: async () =>
      ListTqmSampleRequestsResponse.fromJSON(await apiClient.get<unknown>(`${BASE}${buildQueryString({ ...params })}`)),
  })
}

export function useTqmSampleRequest(id: number) {
  return useQuery({
    queryKey: tqmRequestKeys.detail(id),
    enabled: id > 0,
    queryFn: async () => GetTqmSampleRequestResponse.fromJSON(await apiClient.get<unknown>(`${BASE}/${id}`)).data,
  })
}

export function useTqmSampleRequestHistory(id: number) {
  return useQuery({
    queryKey: tqmRequestKeys.history(id),
    enabled: id > 0,
    queryFn: async () =>
      ListTqmSampleRequestHistoryResponse.fromJSON(await apiClient.get<unknown>(`${BASE}/${id}/history`)).data,
  })
}

export interface CreateRequestInput {
  customerCode: string
  customerName: string
  sourceRequestId?: number
  color?: TqmSampleColorDetail
  advice?: TqmSampleAdviceDetail
}
export interface UpdateRequestInput {
  requestId: number
  customerCode: string
  customerName: string
  color?: TqmSampleColorDetail
  advice?: TqmSampleAdviceDetail
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: tqmRequestKeys.all })
}

export function onFail(e: unknown, reload: () => void) {
  if (e instanceof ApiError && e.statusCode === 412) {
    toast.error(e.message || "Request changed - reload")
    reload()
    return
  }
  toast.error(e instanceof Error ? e.message : "Request failed")
}

export function useCreateTqmSampleRequest() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (d: CreateRequestInput) =>
      CreateTqmSampleRequestResponse.fromJSON(await apiClient.post<unknown>(BASE, d, NO_RETRY)).data as TqmSampleRequest,
    onSuccess: () => { toast.success("Request saved as draft"); invalidate() },
    onError: (e) => onFail(e, invalidate),
  })
}

export function useUpdateTqmSampleRequest() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ requestId, ...d }: UpdateRequestInput) =>
      GetTqmSampleRequestResponse.fromJSON(await apiClient.put<unknown>(`${BASE}/${requestId}`, d, NO_RETRY)).data as TqmSampleRequest,
    onSuccess: () => { toast.success("Request updated"); invalidate() },
    onError: (e) => onFail(e, invalidate),
  })
}

export type RequestAction = "submit" | "approve" | "reject" | "revise" | "cancel" | "duplicate"
const DONE: Record<RequestAction, string> = {
  submit: "Request submitted", approve: "Request approved", reject: "Request rejected",
  revise: "Request moved back to draft", cancel: "Request cancelled", duplicate: "Draft copy created",
}

/** One mutation for every workflow action. `reason` is the reject/cancel reason or an approve/revise note. */
export function useTqmSampleRequestAction() {
  const qc = useQueryClient()
  const base = useInvalidate()
  // Cancelling a request also cancels its open lab trial: refresh the lab and shipment caches too.
  const invalidate = () => {
    base()
    qc.invalidateQueries({ queryKey: ["finance", "tqm-sample-lab"] })
    qc.invalidateQueries({ queryKey: ["finance", "tqm-sample-shipment"] })
  }
  return useMutation({
    mutationFn: async (d: { requestId: number; action: RequestAction; reason?: string; expectedStatus?: TqmSampleRequestStatus }) => {
      const body: Record<string, unknown> = {}
      if (d.action === "approve" || d.action === "revise") body.note = d.reason ?? ""
      if (d.action === "reject" || d.action === "cancel") body.reason = d.reason ?? ""
      if (d.action === "revise" || d.action === "cancel") body.expectedStatus = d.expectedStatus ?? 0
      const raw = await apiClient.post<unknown>(`${BASE}/${d.requestId}/${d.action}`, body, NO_RETRY)
      return GetTqmSampleRequestResponse.fromJSON(raw).data as TqmSampleRequest
    },
    onSuccess: (_r, v) => { toast.success(DONE[v.action]); invalidate() },
    onError: (e) => onFail(e, invalidate),
  })
}
