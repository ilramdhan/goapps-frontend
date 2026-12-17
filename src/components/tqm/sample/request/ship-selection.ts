// Pure selection logic of the ship dialog: every candidate item starts checked; the officer unchecks what is not sent.
// State is the list of UNCHECKED ids, so late-loading candidates default to checked.

/** Ids to submit: the candidates that are not unchecked, in candidate order. */
export const selectedIds = (candidates: number[], unchecked: number[]): number[] => candidates.filter((id) => !unchecked.includes(id))

/** Returns the next unchecked list after (un)checking one id. */
export const toggleItem = (unchecked: number[], id: number, checked: boolean): number[] =>
  checked ? unchecked.filter((i) => i !== id) : unchecked.includes(id) ? unchecked : [...unchecked, id]

/** A shipment needs at least one checked item. */
export const canSubmitSelection = (candidates: number[], unchecked: number[]): boolean => selectedIds(candidates, unchecked).length > 0

export interface ColorVariantLabelInput { devNo: string; devName: string; shadeCode: string; shadeName: string }
export interface AdviceItemLabelInput { productName: string; denier: string; filament: string; qty: string; qtyUom: string }

/** "DEV-1 - Name (SH01 Shade name)" */
export function colorVariantLabel(v: ColorVariantLabelInput): string {
  const shade = [v.shadeCode, v.shadeName].filter(Boolean).join(" ")
  return `${v.devNo}${v.devName ? ` - ${v.devName}` : ""}${shade ? ` (${shade})` : ""}`
}

/** "Product name - 150/48 - 10 KG" */
export function adviceItemLabel(i: AdviceItemLabelInput, fallbackNo: number): string {
  const spec = [i.denier, i.filament].filter(Boolean).join("/")
  const qty = [i.qty, i.qtyUom].filter(Boolean).join(" ")
  return [i.productName || `Item #${fallbackNo}`, spec, qty].filter(Boolean).join(" - ")
}
