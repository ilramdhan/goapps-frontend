"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ShadeCombobox } from "@/components/finance/shade/shade-combobox"

export interface ShadeValue { shadeId?: number; shadeCode: string; shadeName: string }

/** Shade from the master (combobox) with a free-text code/name fallback (TQ-05). Typing clears shadeId. */
export function ShadeField({ id, value, onChange, disabled }: { id: string; value: ShadeValue; onChange: (v: ShadeValue) => void; disabled?: boolean }) {
  return (
    <div className="space-y-2">
      <Label id={`${id}-label`}>Shade (master)</Label>
      <div aria-labelledby={`${id}-label`} role="group">
        <ShadeCombobox
          code={value.shadeId ? value.shadeCode : ""}
          name={value.shadeId ? value.shadeName : ""}
          disabled={disabled}
          onSelect={(shadeCode, shadeName, shadeId) => onChange({ shadeId, shadeCode, shadeName })}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor={`${id}-code`}>Shade code (typed)</Label>
          <Input id={`${id}-code`} value={value.shadeCode} disabled={disabled} maxLength={60}
            onChange={(e) => onChange({ shadeId: undefined, shadeCode: e.target.value, shadeName: value.shadeName })} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-name`}>Shade name (typed)</Label>
          <Input id={`${id}-name`} value={value.shadeName} disabled={disabled} maxLength={300}
            onChange={(e) => onChange({ shadeId: undefined, shadeCode: value.shadeCode, shadeName: e.target.value })} />
        </div>
      </div>
    </div>
  )
}
