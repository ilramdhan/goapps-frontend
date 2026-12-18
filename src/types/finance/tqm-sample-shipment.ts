// TQM sample shipment / despatch / attachment types. Weight and rate are decimal strings: never Number()/parseFloat them.
import { isDecimalString } from "@/types/finance/tqm-sample-request"
import {
  ListTqmSampleShipmentsResponse,
  TqmSampleShipment,
  TqmSampleShipmentItem,
  TqmSampleShipmentStatus,
} from "@/types/generated/finance/v1/tqm_sample_shipment"
import { ListTqmSampleAttachmentsResponse, TqmSampleAttachment } from "@/types/generated/finance/v1/tqm_sample_attachment"

export {
  ListTqmSampleShipmentsResponse,
  TqmSampleShipment,
  TqmSampleShipmentItem,
  TqmSampleShipmentStatus,
  ListTqmSampleAttachmentsResponse,
  TqmSampleAttachment,
}

const PREFIX = "TQM_SAMPLE_SHIPMENT_STATUS_"
export const shipmentStatusCode = (s: TqmSampleShipmentStatus): string => (TqmSampleShipmentStatus[s] ?? "").replace(PREFIX, "")
export const normalizeShipment = (raw: unknown): TqmSampleShipment => TqmSampleShipment.fromJSON(raw)
/** Number to show for a shipment: COLOR has its own TQM number; SAMPLE has none and uses its SMA request number. */
export const shipmentNoOf = (s: Pick<TqmSampleShipment, "shipmentNo" | "requestNo">): string => s.shipmentNo || s.requestNo

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
export const DEFAULT_CURRENCY = "IDR"

/** Strictly valid decimal string with at least one non-zero digit (string checks only). */
export const isPositiveDecimal = (v: string) => v !== "" && isDecimalString(v) && /[1-9]/.test(v)

/** Subject (lookup SEND_SUBJECT) is chosen when the shipment is created; the despatch RPC has no subject field. */
export interface DespatchForm {
  courier: string
  currencyCode: string
  grossWeightKg: string
  ratePerKg: string
  packageCount: string
  despatchDate: string
  shipAddress: string
  dimensions: string
}

const isRealDate = (v: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
  if (!m) return false
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]
}

/** Field -> message (Indonesian). Empty object = valid. The backend stays authoritative. */
export function validateDespatch(f: DespatchForm, isColorShipment = false):Partial<Record<keyof DespatchForm, string>> {
  const e: Partial<Record<keyof DespatchForm, string>> = {}
  if (!f.courier.trim()) e.courier = "Kurir wajib diisi"
  if (!f.currencyCode.trim()) e.currencyCode = "Mata uang wajib diisi"
  if (!isPositiveDecimal(f.grossWeightKg)) e.grossWeightKg = "Berat harus lebih dari 0 (maks 12 digit, 6 desimal)"
  if (f.ratePerKg === "" || !isDecimalString(f.ratePerKg)) e.ratePerKg = "Tarif minimal 0 (maks 12 digit, 6 desimal)"
  if (!/^[1-9][0-9]{0,8}$/.test(f.packageCount)) e.packageCount = "Jumlah paket harus bilangan bulat lebih dari 0"
  if (!isRealDate(f.despatchDate)) e.despatchDate = "Tanggal tidak valid"
  // COLOR (has a shipmentNo) has nothing to fall back on; SAMPLE falls back to the advice address (backend 400s if that is blank too).
  if (isColorShipment && !f.shipAddress.trim()) e.shipAddress = "Alamat kirim wajib diisi untuk COLOR"
  return e
}

export const ALLOWED_ATTACHMENT_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf"]

/** Client-side mirror of the backend rule: JPEG/PNG/GIF/WebP or PDF, 1 byte to 10 MB. */
export function validateAttachmentFile(f: { type: string; size: number }): string | null {
  if (!ALLOWED_ATTACHMENT_TYPES.includes(f.type)) return "Hanya gambar (JPEG, PNG, GIF, WebP) atau PDF"
  if (f.size <= 0) return "File kosong"
  if (f.size > MAX_ATTACHMENT_BYTES) return "Ukuran maksimal 10 MB"
  return null
}
