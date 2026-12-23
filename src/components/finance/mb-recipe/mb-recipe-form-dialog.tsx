"use client"

import type { CreateMBHeadRequest } from "@/types/finance/mb-head"

// MBRecipeFormDialog — the MB recipe (mst_mb_head) create/edit form. P6 rebuild.
//
// Layout: ONE modal (no tabs) — ScrollableDialogContent + sticky header/footer,
// responsive grid in the body grouped by small section headings. Submit is always
// visible and validates the whole schema.
//
// Field rules that are NOT free to change:
//   * Check Status is NOT shown or sent (B11, backend-derived). Lusture code is not
//     shown or sent either (existing values stay: update omits it).
//   * Recipe never sends fgProductId (FG = free text mbhFinalProduct; spin FG is
//     edited on the spin page).
//   * VS Number is required FREE TEXT — no regex, no uppercasing, no trimming to
//     a pattern. "NA" and "0" are legal values (177 production heads hold '0').
//   * Number of Process is REQUIRED with NO DEFAULT (empty initial).
//   * mbhDozing (D30) and mbhShadeCode are kept in state so they round-trip, but
//     are not rendered.
//   * additionalShades (R14, 2026-08-26) joined that same list: the user asked for
//     the "additional shade code / shade name" editor to be removed from this modal.
//     ⛔ UI ONLY. The value is still read from mbHead.additionalShades on open and
//     still submitted verbatim, because the UPDATE payload sends
//     replaceAdditionalShades: true — the array this form submits IS the stored
//     state. Dropping it from the payload (or sending []) would silently DELETE the
//     shades of every legacy recipe the user saves. Do not "clean this up".

import { useEffect } from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2 } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import {
  ScrollableDialogContent,
  ScrollableDialogHeader,
  ScrollableDialogBody,
  ScrollableDialogFooter,
} from "@/components/common/scrollable-dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  MBStatusSelect,
  MB_STATUS_DEFAULT,
  MB_CROSS_SECTION_DEFAULT,
  MBNoOfProcessSelect,
  MBCrossSectionSelect,
  // R14 (2026-08-26): MBAdditionalShadesField / AdditionalShadeRow are no longer
  // imported here — the editor is not rendered any more. The component itself is
  // still exported from ./fields and is NOT deleted.
  MAX_ADDITIONAL_SHADES,
} from "@/components/finance/mb-recipe/fields"
import { MBFinalProductCombobox } from "@/components/finance/comboboxes/mb-final-product-combobox"
import { ShadeCombobox } from "@/components/finance/shade/shade-combobox"
import { toastInvalidForm } from "@/lib/ui/toast-invalid-form"

import type { MBHead } from "@/types/finance/mb-head"
import { useCreateMBHead, useUpdateMBHead } from "@/hooks/finance/use-mb-head"

// ─── Schema ──────────────────────────────────────────────────────────────────

const shadeRowSchema = z.object({
  mbhsSeqNo: z.number().int().min(1).max(MAX_ADDITIONAL_SHADES),
  // NOT NULL in DB: a row that exists must carry a code.
  mbhsShadeCode: z.string().min(1, "Shade code is required").max(20),
  // Nullable in DB: an empty name is legal and must stay legal.
  mbhsShadeName: z.string().max(100),
})

const formSchema = z.object({
  mbhMbCosting: z.string().min(1, "MB Costing code is required").max(100),
  // G9: proto caps mbh_oracle_sys_id at 30. The old max(100) let the FE accept
  // values the backend would reject.
  mbhOracleSysId: z.string().max(30).optional(),
  mbhOrionItemCode: z.string().max(200).optional(),
  mbhDenier: z.coerce.number().positive("POY Denier is required"),
  mbhFilament: z.coerce.number().int().positive("POY Filament is required"),
  // D30: mbhDozing is a retired, contaminated legacy column — kept in the schema so the
  // value round-trips untouched, but deliberately NOT rendered in the form. Do not "fix" this.
  // K-4: the empty literal MUST be the first union branch. With the coercion first, the
  // empty default "" coerces to 0 and satisfies min(0) before `.or(z.literal(""))` is ever
  // tried, so an untouched form would write a fake 0 into a retired column. "" stays "" here,
  // which `toOptNum` turns into `undefined` → field omitted on the wire → column stays NULL.
  mbhDozing: z.literal("").or(z.coerce.number().min(0).max(100)).optional(),
  mbhStatus: z.string().min(1, "Status is required").max(100),
  mbhLdrPrsn: z.coerce.number().min(0, "LDR % is required"),
  mbhRunLdrPct: z.coerce.number().min(0).optional().nullable(),
  mbhFinalProduct: z.string().min(1, "FG (Final Product) is required").max(200),
  // B3: this is the "Shade Code" the user sees. Column mbh_code — production has
  // 1669 rows in mbh_code and 0 in mbh_shade_code, so mbh_code is the live one.
  mbhCode: z.string().min(1, "Shade is required").max(100),
  mbhIsBoughtout: z.boolean(),
  mbhDevCode: z.string().min(1, "Dev No is required").max(50),
  // Legacy column, empty across all production rows. Not rendered; round-trips only.
  mbhShadeCode: z.string().max(20).optional(),
  mbhShadeName: z.string().min(1, "Shade Name is required").max(100),
  mbhCrossSection: z.string().min(1, "Cross Section is required").max(20),
  // 🔴 VS Number: required, FREE TEXT. Deliberately NO .regex() and NO format
  // .refine(). "NA" and "0" are real production values and MUST pass. Adding a
  // pattern here re-opens OQ-17, which the user closed.
  mbhVsNumber: z.string().min(1, "VS Number is required").max(50),
  // Required, NO default (empty initial).
  mbhNoOfProcess: z.string().min(1, "Number of Process is required").max(10),
  additionalShades: z.array(shadeRowSchema).max(MAX_ADDITIONAL_SHADES, `At most ${MAX_ADDITIONAL_SHADES} additional shades`),
  mbhIsActive: z.boolean(),
})

type FormValues = z.infer<typeof formSchema>

const FIELD_LABELS: Record<keyof FormValues, string> = {
  mbhMbCosting: "MB Costing Code",
  mbhOracleSysId: "Oracle SYS ID",
  mbhOrionItemCode: "Orion Item Code",
  mbhDenier: "Denier",
  mbhFilament: "Filaments",
  mbhDozing: "Dozing %",
  mbhStatus: "Status",
  mbhLdrPrsn: "LDR %",
  mbhRunLdrPct: "LDR Actual (%)",
  mbhFinalProduct: "FG (Final Product)",
  mbhCode: "Shade",
  mbhIsBoughtout: "Bought-out",
  mbhDevCode: "Dev No",
  mbhShadeCode: "Legacy Shade Code",
  mbhShadeName: "Shade Name",
  mbhCrossSection: "Cross Section",
  mbhVsNumber: "VS Number",
  mbhNoOfProcess: "Number of Process",
  additionalShades: "Additional Shades",
  mbhIsActive: "Active",
}

const EMPTY_VALUES: FormValues = {
  mbhMbCosting: "",
  mbhOracleSysId: "",
  mbhOrionItemCode: "",
  mbhDenier: "" as unknown as number,
  mbhFilament: "" as unknown as number,
  mbhDozing: "",
  mbhStatus: MB_STATUS_DEFAULT,
  mbhLdrPrsn: "" as unknown as number,
  mbhRunLdrPct: null,
  mbhFinalProduct: "",
  mbhCode: "",
  mbhIsBoughtout: false,
  mbhDevCode: "",
  mbhShadeCode: "",
  mbhShadeName: "",
  mbhCrossSection: MB_CROSS_SECTION_DEFAULT,
  mbhVsNumber: "",
  // 🔴 EMPTY on purpose — see U-B above. Do not seed 'D'.
  mbhNoOfProcess: "",
  additionalShades: [],
  mbhIsActive: true,
}

interface MBRecipeFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mbHead?: MBHead | null
  onSuccess?: () => void
}

export function MBRecipeFormDialog({ open, onOpenChange, mbHead, onSuccess }: MBRecipeFormDialogProps) {
  const isEditing = !!mbHead
  const createMutation = useCreateMBHead()
  const updateMutation = useUpdateMBHead()

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema) as never,
    defaultValues: EMPTY_VALUES,
  })

  useEffect(() => {
    if (!open) return
    form.reset(
      mbHead
        ? {
            mbhMbCosting: mbHead.mbhMbCosting,
            mbhOracleSysId: mbHead.mbhOracleSysId || "",
            mbhOrionItemCode: mbHead.mbhOrionItemCode || "",
            mbhDenier: (mbHead.mbhDenier ?? "") as unknown as number,
            mbhFilament: (mbHead.mbhFilament ?? "") as unknown as number,
            mbhDozing: mbHead.mbhDozing ?? "",
            mbhStatus: mbHead.mbhStatus || MB_STATUS_DEFAULT,
            mbhLdrPrsn: (mbHead.mbhLdrPrsn ?? "") as unknown as number,
            mbhRunLdrPct: mbHead.mbhRunLdrPct ?? null,
            mbhFinalProduct: mbHead.mbhFinalProduct || "",
            mbhCode: mbHead.mbhCode || "",
            mbhIsBoughtout: mbHead.isBoughtout ?? false,
            mbhDevCode: mbHead.devCode || "",
            mbhShadeCode: mbHead.shadeCode || "",
            mbhShadeName: mbHead.shadeName || "",
            mbhCrossSection: mbHead.crossSection || "",
            mbhVsNumber: mbHead.mbhVsNumber || "",
            mbhNoOfProcess: mbHead.mbhNoOfProcess || "",
            additionalShades: (mbHead.additionalShades ?? []).map((s) => ({
              mbhsSeqNo: s.mbhsSeqNo,
              mbhsShadeCode: s.mbhsShadeCode ?? "",
              mbhsShadeName: s.mbhsShadeName ?? "",
            })),
            mbhIsActive: mbHead.mbhIsActive ?? true,
          }
        : EMPTY_VALUES
    )
  }, [open, mbHead, form])

  // R10: read via the useWatch HOOK (not the form.watch() method) so the
  // ShadeCombobox trigger updates reactively without tripping the
  // react-hooks/incompatible-library rule that flags calling library methods
  // mid-render.
  const watchedShadeName = useWatch({ control: form.control, name: "mbhShadeName" })

  // ~~Per-row shade errors, flattened for rendering. Kept out of the JSX so the
  // nested optional-chaining does not obscure the layout.~~
  // R14 (2026-08-26): removed together with the editor. Values loaded from the
  // server always satisfy the row schema, and no control can produce an invalid
  // row any more, so there is nothing left to surface.

  const onSubmit = async (values: FormValues) => {
    try {
      // D13 — absent is NOT zero. An untouched optional must stay off the wire so
      // the column keeps its NULL; never coerce it to 0 or "".
      const toOptNum = (v: unknown) => (v === "" || v === undefined || v === null ? undefined : Number(v))
      const toOptStr = (v: string | undefined) => (v ? v : undefined)

      // Shades are sent as MBHeadShadeInput: name is optional and stays absent
      // when blank, code is always present (the schema guarantees it).
      const shades = values.additionalShades.map((s) => ({
        mbhsSeqNo: s.mbhsSeqNo,
        mbhsShadeCode: s.mbhsShadeCode,
        mbhsShadeName: toOptStr(s.mbhsShadeName),
      }))

      // 🔴 mbhCheckStatus is INTENTIONALLY ABSENT from both payloads. It is a
      // backend-derived value (B11/K-1); sending the UI's copy would let a stale
      // form value overwrite the automation's result.
      if (isEditing && mbHead) {
        await updateMutation.mutateAsync({
          id: mbHead.mbhId,
          data: {
            mbhId: mbHead.mbhId,
            mbhMbCosting: values.mbhMbCosting,
            // "" clears the code on update (undefined would leave it unchanged).
            mbhOrionItemCode: (values.mbhOrionItemCode ?? "").trim(),
            mbhMgtName: values.mbhMbCosting, // name = costing (single input)
            mbhDenier: toOptNum(values.mbhDenier),
            mbhFilament: toOptNum(values.mbhFilament),
            mbhDozing: toOptNum(values.mbhDozing),
            mbhStatus: toOptStr(values.mbhStatus),
            mbhLdrPrsn: values.mbhLdrPrsn ?? undefined,
            mbhRunLdrPct: values.mbhRunLdrPct ?? undefined,
            mbhFinalProduct: values.mbhFinalProduct,
            mbhCode: values.mbhCode,
            mbhDevCode: values.mbhDevCode,
            mbhShadeCode: toOptStr(values.mbhShadeCode),
            mbhShadeName: values.mbhShadeName,
            mbhCrossSection: values.mbhCrossSection,
            mbhVsNumber: values.mbhVsNumber,
            mbhNoOfProcess: values.mbhNoOfProcess,
            additionalShades: shades,
            // 🔴 ALWAYS true. This form renders every additional shade and is the
            // only editor of them, so the array it submits IS the complete desired
            // state — including the empty array meaning "the user deleted them".
            // With false/absent the backend leaves stored shades untouched, so a
            // deletion made here would silently not persist.
            replaceAdditionalShades: true,
            mbhIsActive: values.mbhIsActive,
          },
        })
      } else {
        await createMutation.mutateAsync({
          mbhMbCosting: values.mbhMbCosting,
          mbhOracleSysId: toOptStr(values.mbhOracleSysId),
          mbhOrionItemCode: toOptStr(values.mbhOrionItemCode),
          mbhMgtName: values.mbhMbCosting, // name = costing (single input)
          mbhDenier: toOptNum(values.mbhDenier),
          mbhFilament: toOptNum(values.mbhFilament),
          mbhDozing: toOptNum(values.mbhDozing),
          mbhStatus: toOptStr(values.mbhStatus),
          mbhLdrPrsn: values.mbhLdrPrsn ?? undefined,
          mbhRunLdrPct: values.mbhRunLdrPct ?? undefined,
          mbhFinalProduct: values.mbhFinalProduct,
          mbhCode: values.mbhCode,
          mbhIsBoughtout: values.mbhIsBoughtout,
          mbhDevCode: values.mbhDevCode,
          mbhShadeCode: toOptStr(values.mbhShadeCode),
          mbhShadeName: values.mbhShadeName,
          mbhCrossSection: values.mbhCrossSection,
          mbhVsNumber: values.mbhVsNumber,
          mbhNoOfProcess: values.mbhNoOfProcess,
          additionalShades: shades,
        } as CreateMBHeadRequest)
      }
      onOpenChange(false)
      onSuccess?.()
    } catch {
      // toast handled in hook
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ScrollableDialogContent className="sm:max-w-4xl lg:max-w-5xl">
        <ScrollableDialogHeader>
          <DialogTitle>{isEditing ? "Edit MB Recipe" : "Add MB Recipe"}</DialogTitle>
          <DialogDescription>
            {isEditing ? "Update MB recipe details." : "Create a new MB recipe record."}
          </DialogDescription>
        </ScrollableDialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit, (errors) => toastInvalidForm(errors, FIELD_LABELS))} className="flex min-h-0 flex-1 flex-col">
            <ScrollableDialogBody>
              {isEditing && Number(mbHead?.costProductId ?? 0) > 0 && (
                <Alert className="mb-4" data-testid="mb-recipe-cascade-warning">
                  <AlertDescription>
                    MB costing and shade changes are applied to all MB Spins of this recipe and overwrite manual entries
                    there. The MB product (parameters are re-frozen when the machine changes) and the yarn products that
                    use those spins also follow (lookups sync in the background). Denier, filament, dozing and FG in MB
                    Spin are not overwritten.
                  </AlertDescription>
                </Alert>
              )}
              <div className="space-y-6">
                {/* ── Identitas ─────────────────────────────────────────── */}
                <section aria-labelledby="mb-sec-identitas" className="space-y-3">
                  <h3 id="mb-sec-identitas" className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">
                    Identitas
                  </h3>
                  <div className="grid grid-cols-2 items-start gap-x-4 gap-y-3 sm:grid-cols-6 lg:grid-cols-12">
                    <FormField
                      control={form.control}
                      name="mbhMbCosting"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-6 lg:col-span-4">
                          <FormLabel>
                            MB Costing Code <span className="text-destructive">*</span>
                            {isEditing && (
                              <span className="text-muted-foreground ml-1 text-xs font-normal">(renames product &amp; spins)</span>
                            )}
                          </FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="MBH-2024-001 (= MB name)" disabled={isPending} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="mbhOracleSysId"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-3 lg:col-span-2">
                          <FormLabel>
                            Oracle SYS ID
                          </FormLabel>
                          <FormControl>
                            <Input {...field} maxLength={30} placeholder="Optional" disabled={isEditing || isPending} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="mbhOrionItemCode"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-3 lg:col-span-2">
                          <FormLabel>
                            Orion Item Code
                          </FormLabel>
                          <FormControl>
                            <Input {...field} maxLength={200} placeholder="Optional" disabled={isPending} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="mbhDevCode"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-3 lg:col-span-2">
                          <FormLabel>
                            Dev No <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Dev no" disabled={isPending} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="mbhVsNumber"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-3 lg:col-span-2">
                          <FormLabel>
                            VS Number <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            {/* Free text. No pattern, no auto-uppercase, no trim-to-format. */}
                            <Input {...field} placeholder="71125 / NA" disabled={isPending} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </section>

                {/* ── Spesifikasi ───────────────────────────────────────── */}
                <section aria-labelledby="mb-sec-spesifikasi" className="space-y-3">
                  <h3 id="mb-sec-spesifikasi" className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">
                    Spesifikasi
                  </h3>
                  <div className="grid grid-cols-2 items-start gap-x-4 gap-y-3 sm:grid-cols-6 lg:grid-cols-12">
                    {/*
                      R10: "Shade Code" (mbhCode) + "Shade Name" (mbhShadeName) are set
                      together from ONE combobox against the master shade (see
                      shade-combobox.tsx; legacy values still show in the trigger).
                    */}
                    <FormField
                      control={form.control}
                      name="mbhCode"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-6">
                          <FormLabel>
                            Shade <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <ShadeCombobox
                              code={field.value}
                              name={watchedShadeName}
                              onSelect={(shadeCode, shadeName) => {
                                // Wired to onSelect, NOT a useEffect (lint forbids
                                // synchronous setState inside useEffect).
                                field.onChange(shadeCode)
                                form.setValue("mbhShadeName", shadeName, {
                                  shouldValidate: true,
                                  shouldDirty: true,
                                })
                              }}
                              allowCreate
                              disabled={isPending}
                            />
                          </FormControl>
                          <FormMessage />
                          {/* Shade Name has no input of its own; without this its error is invisible. */}
                          {form.formState.errors.mbhShadeName && (
                            <p role="alert" data-invalid-field className="text-destructive text-sm">
                              {form.formState.errors.mbhShadeName.message}. Pick a shade that has a name.
                            </p>
                          )}
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="mbhNoOfProcess"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-3">
                          <FormLabel>
                            Number of Process <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <MBNoOfProcessSelect
                              value={field.value}
                              onChange={field.onChange}
                              disabled={isPending}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="mbhCrossSection"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-3">
                          <FormLabel>
                            Cross Section <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <MBCrossSectionSelect
                              value={field.value}
                              onChange={field.onChange}
                              disabled={isPending}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="mbhDenier"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-2 lg:col-span-4">
                          <FormLabel>
                            Denier <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            {/* Fractional: step="any" avoids blocking legacy values with many decimals. */}
                            <Input {...field} type="number" step="any" min="0" disabled={isPending} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="mbhFilament"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-2 lg:col-span-4">
                          <FormLabel>
                            Filaments <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input {...field} type="number" step="1" min="1" disabled={isPending} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="mbhLdrPrsn"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-2 lg:col-span-4">
                          <FormLabel>
                            LDR % <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input {...field} type="number" step="0.000001" min="0" disabled={isPending} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  {isEditing && (
                    <p className="text-muted-foreground text-xs">
                      Denier and filament changes here do not update existing MB Spins. Edit denier, filament
                      and dozing in MB Spin.
                    </p>
                  )}
                  {/*
                    ⛔ Not rendered but KEPT in schema/state/payload so they round-trip:
                    mbhRunLdrPct (moved to MB Spin level), mbhDozing (D30), mbhShadeCode,
                    additionalShades (update sends replaceAdditionalShades: true — sending
                    [] would wipe stored shades). Do not "clean this up".
                  */}
                </section>

                {/* ── Status ────────────────────────────────────────────── */}
                <section aria-labelledby="mb-sec-status" className="space-y-3">
                  <h3 id="mb-sec-status" className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">
                    Status
                  </h3>
                  <div className="grid grid-cols-2 items-start gap-x-4 gap-y-3 sm:grid-cols-6 lg:grid-cols-12">
                    <FormField
                      control={form.control}
                      name="mbhStatus"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-3">
                          <FormLabel>
                            Status <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <MBStatusSelect value={field.value} onChange={field.onChange} disabled={isPending} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="mbhFinalProduct"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-6">
                          <FormLabel>
                            FG (Final Product) <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <MBFinalProductCombobox
                              value={field.value}
                              onChange={field.onChange}
                              disabled={isPending}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="mbhIsBoughtout"
                      render={({ field }) => (
                        <FormItem className="col-span-2 sm:col-span-3">
                          <FormLabel>Bought-out</FormLabel>
                          <div className="border-input flex h-9 items-center justify-between rounded-md border px-3" title="Immutable after creation.">
                            <span className="text-muted-foreground text-xs">Locked after create</span>
                            <FormControl>
                              <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              disabled={isEditing || isPending}
                            />
                            </FormControl>
                          </div>
                        </FormItem>
                      )}
                    />
                    {isEditing && (
                      <FormField
                        control={form.control}
                        name="mbhIsActive"
                        render={({ field }) => (
                          <FormItem className="col-span-2 sm:col-span-3">
                          <FormLabel>Active</FormLabel>
                          <div className="border-input flex h-9 items-center justify-between rounded-md border px-3" title="Inactive recipes are excluded from costing.">
                            <span className="text-muted-foreground text-xs">Used in costing</span>
                            <FormControl>
                              <Switch checked={field.value} onCheckedChange={field.onChange} disabled={isPending} />
                            </FormControl>
                          </div>
                        </FormItem>
                        )}
                      />
                    )}
                  </div>
                </section>
              </div>
            </ScrollableDialogBody>

            <ScrollableDialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditing ? "Update" : "Create"}
              </Button>
            </ScrollableDialogFooter>
          </form>
        </Form>
      </ScrollableDialogContent>
    </Dialog>
  )
}
