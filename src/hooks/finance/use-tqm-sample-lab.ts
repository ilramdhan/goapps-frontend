"use client"

// TQM sample lab trial hooks. Mutations never auto-retry (NO_RETRY); a 412 means the request/trial changed underneath -> toast + refetch.
// Every mutation also invalidates the request queries: the request status moves with the trial (LAB_TRIAL <-> RESULT).

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { apiClient, buildQueryString } from "@/lib/api"
import { NO_RETRY, onFail, tqmRequestKeys } from "@/hooks/finance/use-tqm-sample-request"
import { CreateTqmSampleFromColorResponse, TqmSampleRequestStatus, type TqmSampleRequest } from "@/types/generated/finance/v1/tqm_sample_request"
import {
  ListTqmSampleLabTrialsByRequestResponse,
  ListTqmSampleLabTrialsResponse,
  SaveTqmSampleLabResultsResponse,
  SendTqmSampleToLabResponse,
  type TqmSampleLabTrial,
} from "@/types/generated/finance/v1/tqm_sample_lab"
import type { ListTqmSampleLabTrialsParams } from "@/types/finance/tqm-sample-lab"

const BASE = "/api/v1/finance/tqm-sample"
export const tqmLabKeys = {
  all: ["finance", "tqm-sample-lab"] as const,
  list: (p: ListTqmSampleLabTrialsParams) => ["finance", "tqm-sample-lab", "list", p] as const,
  byRequest: (id: number) => ["finance", "tqm-sample-lab", "by-request", id] as const,
}

export function useTqmSampleLabTrials(params: ListTqmSampleLabTrialsParams) {
  return useQuery({
    queryKey: tqmLabKeys.list(params),
    queryFn: async () => ListTqmSampleLabTrialsResponse.fromJSON(await apiClient.get<unknown>(`${BASE}/lab-trials${buildQueryString({ ...params })}`)),
  })
}

export function useTqmSampleLabTrialsByRequest(requestId: number, enabled = true) {
  return useQuery({
    queryKey: tqmLabKeys.byRequest(requestId),
    enabled: enabled && requestId > 0,
    queryFn: async () =>
      ListTqmSampleLabTrialsByRequestResponse.fromJSON(await apiClient.get<unknown>(`${BASE}/lab-trials/by-request/${requestId}`)).data,
  })
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: tqmLabKeys.all })
    qc.invalidateQueries({ queryKey: tqmRequestKeys.all })
  }
}

export interface SendToLabInput {
  requestId: number
  supplierId: number
  refName: string
  refCode: string
  matchingProduct: string
  poyKg: string
  qtyBobbin: number
  expectedStatus: TqmSampleRequestStatus
}

export function useSendToLab() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (d: SendToLabInput) =>
      SendTqmSampleToLabResponse.fromJSON(await apiClient.post<unknown>(`${BASE}/lab-trials/send`, d, NO_RETRY)).data as TqmSampleLabTrial,
    onSuccess: (t) => { toast.success(`Dikirim ke lab${t.trialNo ? ` (${t.trialNo})` : ""}`); invalidate() },
    onError: (e) => onFail(e, invalidate),
  })
}

export type TrialAction = "accept" | "complete"
const DONE: Record<TrialAction, string> = { accept: "Trial diterima", complete: "Trial selesai" }

export function useTrialAction() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (d: { trialId: number; action: TrialAction; note?: string }) => {
      const body = d.action === "complete" ? { note: d.note ?? "" } : {}
      await apiClient.post<unknown>(`${BASE}/lab-trials/${d.trialId}/${d.action}`, body, NO_RETRY)
    },
    onSuccess: (_r, v) => { toast.success(DONE[v.action]); invalidate() },
    onError: (e) => onFail(e, invalidate),
  })
}

export interface LabVariantInput {
  variantId: number
  devNo: string
  devName: string
  shadeCode: string
  shadeName: string
  dosingRange: string
  mbLdr: string
  trNo: string
  result: number
  notes: string
}

/** Replaces the variants of an ACCEPTED trial. variantId 0 = new row. */
export function useSaveLabResults() {
  const invalidate = useInvalidate()
  return useMutation({
    // Returns the saved trial: callers must take the variant ids from it (ids stay stable across saves).
    mutationFn: async (d: { trialId: number; variants: LabVariantInput[] }) =>
      SaveTqmSampleLabResultsResponse.fromJSON(
        await apiClient.put<unknown>(`${BASE}/lab-trials/${d.trialId}/results`, { variants: d.variants }, NO_RETRY)
      ).data,
    onSuccess: () => { toast.success("Hasil lab disimpan"); invalidate() },
    onError: (e) => onFail(e, invalidate),
  })
}

/** "Buat SAMPLE" from an OK variant. Two clicks make two drafts (allowed), so the caller disables the button while pending. */
export function useCreateSampleFromColor() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (d: { colorRequestId: number; variantId: number }) =>
      CreateTqmSampleFromColorResponse.fromJSON(
        await apiClient.post<unknown>(`${BASE}/requests/${d.colorRequestId}/from-color`, { variantId: d.variantId }, NO_RETRY)
      ).data as TqmSampleRequest,
    onSuccess: () => { toast.success("Draft SAMPLE dibuat"); invalidate() },
    onError: (e) => onFail(e, invalidate),
  })
}
