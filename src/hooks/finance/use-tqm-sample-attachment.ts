"use client"

// TQM sample attachment hooks. Upload sends base64 (`fileContent`) as JSON through the BFF; download opens a presigned URL (5 min).

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { apiClient } from "@/lib/api"
import { NO_RETRY } from "@/hooks/finance/use-tqm-sample-request"
import { validateAttachmentFile } from "@/types/finance/tqm-sample-shipment"
import {
  GetTqmSampleAttachmentDownloadURLResponse,
  ListTqmSampleAttachmentsResponse,
} from "@/types/generated/finance/v1/tqm_sample_attachment"

const BASE = "/api/v1/finance/tqm-sample/attachments"
export const tqmAttachmentKeys = {
  all: ["finance", "tqm-sample-attachment"] as const,
  list: (requestId: number) => ["finance", "tqm-sample-attachment", "list", requestId] as const,
}

export function useTqmSampleAttachments(requestId: number) {
  return useQuery({
    queryKey: tqmAttachmentKeys.list(requestId),
    enabled: requestId > 0,
    queryFn: async () => ListTqmSampleAttachmentsResponse.fromJSON(await apiClient.get<unknown>(`${BASE}?requestId=${requestId}`)).data,
  })
}

/** File -> base64 in chunks (a single String.fromCharCode(...bytes) overflows the stack on large files). */
export async function fileToBase64(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let bin = ""
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

export function useUploadAttachment() {
  const qc = useQueryClient()
  return useMutation({
    /** variantId 0 = request-level file. */
    mutationFn: async (d: { requestId: number; variantId: number; file: File }) => {
      const err = validateAttachmentFile(d.file)
      if (err) throw new Error(err)
      await apiClient.post<unknown>(
        BASE,
        { requestId: d.requestId, variantId: d.variantId, filename: d.file.name, mimeType: d.file.type, fileContent: await fileToBase64(d.file) },
        // Large base64 body on a slow uplink: no auto-retry (a retry after a client timeout would duplicate the file) and a longer timeout.
        { ...NO_RETRY, timeout: 120_000 }
      )
    },
    onSuccess: () => { toast.success("File diunggah"); qc.invalidateQueries({ queryKey: tqmAttachmentKeys.all }) },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Gagal mengunggah"),
  })
}

export function useDeleteAttachment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (attachmentId: number) => { await apiClient.delete<unknown>(`${BASE}/${attachmentId}`, NO_RETRY) },
    onSuccess: () => { toast.success("File dihapus"); qc.invalidateQueries({ queryKey: tqmAttachmentKeys.all }) },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Gagal menghapus"),
  })
}

/**
 * Opens a blank tab synchronously (inside the click handler, so popup blockers allow it), then points it at the
 * presigned URL once fetched; on error the tab is closed. Call it directly from an onClick.
 */
export async function openDownloadTab(getUrl: () => Promise<string>): Promise<void> {
  const w = window.open("about:blank", "_blank")
  if (w) w.opener = null
  try {
    const url = await getUrl()
    if (w) w.location.replace(url)
    else window.location.assign(url) // popup fully blocked: fall back to the current tab
  } catch (e) {
    w?.close()
    toast.error(e instanceof Error ? e.message : "Gagal mengunduh")
  }
}

export function useDownloadAttachment() {
  const [isPending, setPending] = useState(false)
  const download = async (attachmentId: number) => {
    setPending(true)
    try {
      await openDownloadTab(async () =>
        GetTqmSampleAttachmentDownloadURLResponse.fromJSON(await apiClient.get<unknown>(`${BASE}/${attachmentId}/download`)).url
      )
    } finally {
      setPending(false)
    }
  }
  return { download, isPending }
}
