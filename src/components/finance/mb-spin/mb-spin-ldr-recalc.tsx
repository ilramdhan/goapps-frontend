"use client"

/**
 * Old -> new LDR when denier/filament change on an existing MB Spin, and the
 * explicit choice a locked spin needs. The scaling itself is done by the
 * CalculateDozing RPC (mode SCALE); nothing here writes anything.
 */

import { useEffect, useState } from "react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useCalculateDozing } from "@/hooks/finance/use-mb-dozing"
import type { MBSpin } from "@/types/finance/mb-spin"

export type LdrChoice = "recalc" | "keep"

const round4 = (n: number) => Math.round(n * 10000) / 10000

export function useLdrRecalc(
  mbSpin: MBSpin | null | undefined,
  input: { denier: unknown; filament: unknown; adjustment: unknown; locked: boolean }
) {
  const denier = Number(input.denier)
  const filament = Number(input.filament)
  const oldDenier = mbSpin?.mbsDenier
  const oldFilament = mbSpin?.mbsFilament
  const run = mbSpin?.mbsRunLdrPct
  const calculated = mbSpin?.mbsLdrCalculatedPct

  const active =
    !!mbSpin &&
    denier > 0 &&
    Number.isInteger(filament) &&
    filament > 0 &&
    (denier !== oldDenier || filament !== oldFilament)

  // The value that gets scaled: run LDR when set, otherwise the calculated one.
  const ldrRef = run ?? calculated
  const scalable = active && !!ldrRef && !!oldDenier && !!oldFilament
  const key = scalable ? `${ldrRef}|${oldDenier}|${oldFilament}|${denier}|${filament}` : ""

  const { mutate } = useCalculateDozing()
  // Tagged with the inputs it was computed for, so a stale result is never used.
  const [result, setResult] = useState<{ key: string; ldr?: number } | null>(null)

  useEffect(() => {
    if (!key) return
    const timer = setTimeout(() => {
      mutate(
        {
          mode: "SCALE",
          ldrRef: ldrRef!,
          denierRef: oldDenier!,
          filamentRef: oldFilament!,
          denierTarget: denier,
          filamentTarget: filament,
        },
        {
          onSuccess: (out) => setResult({ key, ldr: out.factorAvailable ? out.resultLdr : undefined }),
          onError: () => setResult({ key }),
        }
      )
    }, 400)
    return () => clearTimeout(timer)
  }, [key, ldrRef, oldDenier, oldFilament, denier, filament, mutate])

  const current = key && result?.key === key ? result : null
  const oldFinal = run ?? (calculated != null ? round4(calculated + (mbSpin?.mbsLdrAdjustmentPct ?? 0)) : undefined)
  const newLdr =
    current?.ldr === undefined
      ? undefined
      : round4(run != null ? current.ldr : current.ldr + (Number(input.adjustment) || 0))
  // A choice only counts for the inputs it was made on.
  const choiceKey = `${key}|${input.locked}`
  const [picked, setPicked] = useState<{ key: string; choice: LdrChoice } | null>(null)
  const [errorFor, setErrorFor] = useState("")
  const needsChoice = scalable && input.locked
  // Drop it for good once the inputs move on (also covers reopening the dialog),
  // so going back to an earlier value does not come back preselected.
  if (picked && picked.key !== choiceKey) setPicked(null)
  if (errorFor && errorFor !== choiceKey) setErrorFor("")
  const choice = picked?.key === choiceKey ? picked.choice : undefined

  return {
    active,
    locked: input.locked,
    hasLdr: !!ldrRef,
    scalable,
    needsChoice,
    choice,
    oldDenier,
    oldFilament,
    denier,
    filament,
    oldFinal,
    newLdr,
    failed: !!current && current.ldr === undefined,
    showChoiceError: needsChoice && !choice && errorFor === choiceKey,
    choose: (value: LdrChoice) => setPicked({ key: choiceKey, choice: value }),
    requireChoice: () => setErrorFor(choiceKey),
  }
}

export function LdrRecalcPanel({ recalc, disabled }: { recalc: ReturnType<typeof useLdrRecalc>; disabled?: boolean }) {
  if (!recalc.active) return null
  const pct = (v: number | undefined) => (v === undefined ? "—" : `${v}%`)

  return (
    <Alert data-testid="ldr-recalc-panel">
      <AlertTitle>Denier / filament changed</AlertTitle>
      <AlertDescription className="space-y-2">
        <p>
          Denier: {recalc.oldDenier ?? "—"} → {recalc.denier} · Filaments: {recalc.oldFilament ?? "—"} →{" "}
          {recalc.filament}
        </p>

        {!recalc.hasLdr ? (
          <p>This spin has no LDR, so there is nothing to recalculate.</p>
        ) : !recalc.scalable ? (
          <p>LDR cannot be recalculated because the saved denier or filament is empty. It will not change.</p>
        ) : (
          <>
            <p className="font-medium">
              LDR: {pct(recalc.oldFinal)} →{" "}
              {recalc.failed ? "preview unavailable" : recalc.newLdr === undefined ? "calculating…" : pct(recalc.newLdr)}
            </p>
            {!recalc.locked && <p>The LDR will be recalculated on save.</p>}
          </>
        )}

        {recalc.needsChoice && (
          <div className="space-y-2">
            <p>This spin&apos;s LDR is locked. Choose what to do:</p>
            <RadioGroup
              aria-label="Locked LDR"
              aria-invalid={recalc.showChoiceError}
              value={recalc.choice ?? ""}
              onValueChange={(v) => recalc.choose(v as LdrChoice)}
              disabled={disabled}
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="recalc" id="ldr-choice-recalc" disabled={recalc.newLdr === undefined} />
                <Label htmlFor="ldr-choice-recalc">Recalculate and keep locked</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="keep" id="ldr-choice-keep" />
                <Label htmlFor="ldr-choice-keep">Save without changing LDR</Label>
              </div>
            </RadioGroup>
            {recalc.showChoiceError && (
              <p role="alert" data-invalid-field className="text-destructive text-sm">
                Choose one of the two options before saving.
              </p>
            )}
          </div>
        )}
      </AlertDescription>
    </Alert>
  )
}
