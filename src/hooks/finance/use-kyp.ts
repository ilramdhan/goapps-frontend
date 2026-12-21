"use client"

// KYP document hooks: list/get/revision queries + save, release, create-revision, duplicate, delete-draft.
// Writes are never auto-retried (duplicate names, one DRAFT per KYP). Errors are mapped to readable messages
// by kypErrorMessage; a 409 also refetches because the revision changed underneath.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { apiClient, ApiError, buildQueryString } from "@/lib/api"
import {
  CreateKypResponse,
  CreateRevisionResponse,
  DeleteDraftRevisionResponse,
  DuplicateKypResponse,
  GetKypResponse,
  GetRevisionResponse,
  ListKypsResponse,
  ReleaseRevisionResponse,
  SaveRevisionResponse,
  type KypHeaderData,
  type SaveRevisionRequest,
} from "@/types/generated/finance/v1/kyp"
import { kypErrorMessage, type ListKypsParams } from "@/types/finance/kyp"
import type { BaseResponse } from "@/types/generated/common/v1/common"

const BASE = "/api/v1/finance/kyps"
const NO_RETRY = { retries: 0 }

export const kypKeys = {
  all: ["finance", "kyp"] as const,
  lists: () => ["finance", "kyp", "list"] as const,
  revisions: (id: number) => ["finance", "kyp", "revision", id] as const,
  list: (p: ListKypsParams) => ["finance", "kyp", "list", p] as const,
  detail: (id: number) => ["finance", "kyp", "detail", id] as const,
  revision: (id: number, rev: number) => ["finance", "kyp", "revision", id, rev] as const,
}

/** Throws when the backend folded an error into `base` but still answered 200. */
function ensureOk<T extends { base?: BaseResponse }>(r: T): T {
  if (r.base && !r.base.isSuccess) throw new ApiError(r.base.message || "Request failed", Number(r.base.statusCode) || 400, r.base.validationErrors)
  return r
}

export function useKyps(params: ListKypsParams) {
  return useQuery({
    queryKey: kypKeys.list(params),
    queryFn: async () => ensureOk(ListKypsResponse.fromJSON(await apiClient.get<unknown>(`${BASE}${buildQueryString({ ...params })}`))),
  })
}

export function useKyp(kypId: number) {
  return useQuery({
    queryKey: kypKeys.detail(kypId),
    enabled: kypId > 0,
    queryFn: async () => ensureOk(GetKypResponse.fromJSON(await apiClient.get<unknown>(`${BASE}/${kypId}`))),
  })
}

export function useKypRevision(kypId: number, revNo: number) {
  return useQuery({
    queryKey: kypKeys.revision(kypId, revNo),
    enabled: Number.isInteger(kypId) && kypId > 0 && Number.isInteger(revNo) && revNo >= 0,
    queryFn: async () => ensureOk(GetRevisionResponse.fromJSON(await apiClient.get<unknown>(`${BASE}/${kypId}/revisions/${revNo}`))).data,
  })
}

function useOnFail() {
  const qc = useQueryClient()
  return (e: unknown, fallback: string) => {
    toast.error(kypErrorMessage(e, fallback))
    if (e instanceof ApiError && e.statusCode === 409) qc.invalidateQueries({ queryKey: kypKeys.all })
  }
}

export function useCreateKyp() {
  const qc = useQueryClient()
  const fail = useOnFail()
  return useMutation({
    mutationFn: async (d: { name: string; header: KypHeaderData }) =>
      ensureOk(CreateKypResponse.fromJSON(await apiClient.post<unknown>(BASE, d, NO_RETRY))),
    onSuccess: () => {
      toast.success("KYP created")
      qc.invalidateQueries({ queryKey: kypKeys.all })
    },
    onError: (e) => fail(e, "Failed to create KYP"),
  })
}

export function useSaveKypRevision() {
  const qc = useQueryClient()
  const fail = useOnFail()
  return useMutation({
    mutationFn: async ({ kypId, revNo, ...body }: SaveRevisionRequest) =>
      ensureOk(SaveRevisionResponse.fromJSON(await apiClient.put<unknown>(`${BASE}/${kypId}/revisions/${revNo}`, body, NO_RETRY))).data,
    onSuccess: (data, v) => {
      toast.success("Revision saved")
      if (data) qc.setQueryData(kypKeys.revision(v.kypId, v.revNo), data)
      qc.invalidateQueries({ queryKey: kypKeys.detail(v.kypId) })
      qc.invalidateQueries({ queryKey: kypKeys.lists() })
    },
    onError: (e) => fail(e, "Failed to save revision"),
  })
}

export function useReleaseKypRevision() {
  const qc = useQueryClient()
  const fail = useOnFail()
  return useMutation({
    mutationFn: async ({ kypId, revNo }: { kypId: number; revNo: number }) =>
      ensureOk(ReleaseRevisionResponse.fromJSON(await apiClient.post<unknown>(`${BASE}/${kypId}/revisions/${revNo}/release`, {}, NO_RETRY))).data,
    onSuccess: () => {
      toast.success("Revision released")
      qc.invalidateQueries({ queryKey: kypKeys.all })
    },
    onError: (e) => fail(e, "Failed to release revision"),
  })
}

export function useCreateKypRevision() {
  const qc = useQueryClient()
  const fail = useOnFail()
  return useMutation({
    mutationFn: async ({ kypId }: { kypId: number }) =>
      ensureOk(CreateRevisionResponse.fromJSON(await apiClient.post<unknown>(`${BASE}/${kypId}/revisions`, {}, NO_RETRY))).data,
    onSuccess: () => {
      toast.success("New DRAFT revision created")
      qc.invalidateQueries({ queryKey: kypKeys.all })
    },
    onError: (e) => fail(e, "Failed to create revision"),
  })
}

export function useDuplicateKyp() {
  const qc = useQueryClient()
  const fail = useOnFail()
  return useMutation({
    mutationFn: async ({ kypId, ...body }: { kypId: number; newName: string; note: string; sourceRevNo?: number }) =>
      ensureOk(DuplicateKypResponse.fromJSON(await apiClient.post<unknown>(`${BASE}/${kypId}/duplicate`, body, NO_RETRY))),
    onSuccess: () => {
      toast.success("KYP duplicated")
      qc.invalidateQueries({ queryKey: kypKeys.all })
    },
    onError: (e) => fail(e, "Failed to duplicate KYP"),
  })
}

export function useDeleteKypDraft() {
  const qc = useQueryClient()
  const fail = useOnFail()
  return useMutation({
    mutationFn: async ({ kypId, revNo }: { kypId: number; revNo: number }) =>
      ensureOk(DeleteDraftRevisionResponse.fromJSON(await apiClient.delete<unknown>(`${BASE}/${kypId}/revisions/${revNo}`, NO_RETRY))),
    // Drop the deleted data instead of refetching it (it would 404 before the page redirects).
    onSuccess: async (r, v) => {
      toast.success(r.kypDeleted ? "DRAFT deleted together with the KYP" : "DRAFT revision deleted")
      if (r.kypDeleted) {
        await qc.cancelQueries({ queryKey: kypKeys.detail(v.kypId) })
        qc.removeQueries({ queryKey: kypKeys.detail(v.kypId) })
        qc.removeQueries({ queryKey: kypKeys.revisions(v.kypId) })
      } else {
        await qc.cancelQueries({ queryKey: kypKeys.revision(v.kypId, v.revNo) })
        qc.removeQueries({ queryKey: kypKeys.revision(v.kypId, v.revNo) })
        qc.invalidateQueries({ queryKey: kypKeys.detail(v.kypId) })
      }
      qc.invalidateQueries({ queryKey: kypKeys.lists() })
    },
    onError: (e) => fail(e, "Failed to delete DRAFT"),
  })
}
