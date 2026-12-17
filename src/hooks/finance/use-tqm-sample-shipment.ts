"use client"

// TQM sample shipment/despatch hooks. Mutations never auto-retry; weight and rate travel as strings.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { apiClient, ApiError, buildQueryString } from "@/lib/api"
import { NO_RETRY, onFail, tqmRequestKeys } from "@/hooks/finance/use-tqm-sample-request"
import {
  CreateTqmSampleShipmentResponse,
  DespatchTqmSampleShipmentResponse,
  GetTqmSampleShipmentByRequestResponse,
  ListTqmSampleShipmentsResponse,
  type TqmSampleShipment,
} from "@/types/generated/finance/v1/tqm_sample_shipment"
import type { TqmSampleRequestStatus } from "@/types/generated/finance/v1/tqm_sample_request"
import type { DespatchForm } from "@/types/finance/tqm-sample-shipment"

const BASE = "/api/v1/finance/tqm-sample/shipments"
export interface ListShipmentsParams { page: number; pageSize: number; status?: number; search?: string }
export const tqmShipmentKeys = {
  all: ["finance", "tqm-sample-shipment"] as const,
  list: (p: ListShipmentsParams) => ["finance", "tqm-sample-shipment", "list", p] as const,
  byRequest: (id: number) => ["finance", "tqm-sample-shipment", "by-request", id] as const,
}

export function useTqmSampleShipments(params: ListShipmentsParams) {
  return useQuery({
    queryKey: tqmShipmentKeys.list(params),
    queryFn: async () => ListTqmSampleShipmentsResponse.fromJSON(await apiClient.get<unknown>(`${BASE}${buildQueryString({ ...params })}`)),
  })
}

/** Resolves to null while the request has no shipment yet (404). */
export function useTqmSampleShipmentByRequest(requestId: number, enabled = true) {
  return useQuery({
    queryKey: tqmShipmentKeys.byRequest(requestId),
    enabled: enabled && requestId > 0,
    retry: false,
    queryFn: async (): Promise<TqmSampleShipment | null> => {
      try {
        return GetTqmSampleShipmentByRequestResponse.fromJSON(await apiClient.get<unknown>(`${BASE}/by-request/${requestId}`)).data ?? null
      } catch (e) {
        if (e instanceof ApiError && e.statusCode === 404) return null
        throw e
      }
    },
  })
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: tqmShipmentKeys.all })
    qc.invalidateQueries({ queryKey: tqmRequestKeys.all })
  }
}

export interface CreateShipmentInput {
  requestId: number
  subject: string
  notes: string
  expectedStatus: TqmSampleRequestStatus
  /** Requester user id (IAM user picker is not available to TQM roles). */
  recipientUserId: string
  /** COLOR: OK variants of the latest DONE trial. SAMPLE: leave both empty (the backend takes the advice items) or list advice item ids. */
  variantIds: number[]
  adviceItemIds: number[]
}

/** One shipment per request: a second create returns 409. recipientUserId = the request's requester (backend resolves recipient_name from it). */
export function useCreateShipment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (d: CreateShipmentInput) =>
      CreateTqmSampleShipmentResponse.fromJSON(await apiClient.post<unknown>(BASE, d, NO_RETRY)).data as TqmSampleShipment,
    onSuccess: () => { toast.success("Pengiriman dibuat, siap dikirim"); invalidate() },
    onError: (e) => {
      if (e instanceof ApiError && e.statusCode === 409) { toast.error("Pengiriman sudah ada untuk request ini"); invalidate(); return }
      onFail(e, invalidate)
    },
  })
}

export function useDespatchShipment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (d: { shipmentId: number; form: DespatchForm }) =>
      DespatchTqmSampleShipmentResponse.fromJSON(
        await apiClient.post<unknown>(`${BASE}/${d.shipmentId}/despatch`, { ...d.form, packageCount: Number(d.form.packageCount) }, NO_RETRY)
      ).data as TqmSampleShipment,
    onSuccess: () => { toast.success("Pengiriman dikirim (despatched)"); invalidate() },
    onError: (e) => onFail(e, invalidate),
  })
}
