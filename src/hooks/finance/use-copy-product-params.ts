"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { costProductMasterKeys } from "@/hooks/finance/use-cost-product-master"
import { cppKeys } from "@/hooks/finance/use-cost-product-parameter"

export interface CopyProductParamsInput {
  productSysId: number
  sourceProductSysId: number
}

export interface CopyProductParamsResult {
  valueCount: number
  skippedParamCodes: string[]
}

export function useCopyProductParams() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: CopyProductParamsInput): Promise<CopyProductParamsResult> => {
      const res = await fetch(`/api/v1/finance/cost-product-masters/${input.productSysId}/copy-params`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceProductSysId: input.sourceProductSysId }),
      })
      const json = await res.json()
      if (!json.base?.isSuccess) throw new Error(json.base?.message || "Copy failed")
      return {
        valueCount: Number(json.valueCount ?? 0),
        skippedParamCodes: (json.skippedParamCodes as string[]) ?? [],
      }
    },
    onSuccess: (res, vars) => {
      const msg = `Copied ${res.valueCount} parameter value(s)`
      if (res.skippedParamCodes.length > 0) {
        toast.warning(`${msg}. Skipped: ${res.skippedParamCodes.join(", ")}`)
      } else {
        toast.success(msg)
      }
      qc.invalidateQueries({ queryKey: costProductMasterKeys.all })
      qc.invalidateQueries({ queryKey: cppKeys.product(vars.productSysId) })
      qc.invalidateQueries({ queryKey: cppKeys.missing(vars.productSysId) })
      qc.invalidateQueries({ queryKey: cppKeys.available(vars.productSysId) })
    },
    onError: (err: Error) => toast.error(err.message),
  })
}
