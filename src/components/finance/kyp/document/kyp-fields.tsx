"use client"

// Small field primitives for the KYP editor. A native <select> is used for the dense grids (up to
// 100 materials x 100 processes with several inputs each): it renders cheaply and stays keyboard friendly.

import type { ReactNode, SelectHTMLAttributes } from "react"

import { cn } from "@/lib/utils"

export interface KypOption {
  value: string
  label: string
  group?: string
}

interface KypSelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange"> {
  options: KypOption[]
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
}

export function KypSelect({ options, value, onValueChange, placeholder, className, ...rest }: KypSelectProps) {
  const groups = [...new Set(options.map((o) => o.group ?? ""))]
  const render = (os: KypOption[]) => os.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)
  return (
    <select
      {...rest}
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
      className={cn(
        "h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
        className
      )}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {groups.length <= 1
        ? render(options)
        : groups.map((g) => (
            <optgroup key={g} label={g}>
              {render(options.filter((o) => (o.group ?? "") === g))}
            </optgroup>
          ))}
    </select>
  )
}

export function KypField({ label, htmlFor, children, className }: { label: string; htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 space-y-1", className)}>
      <label htmlFor={htmlFor} className="text-xs text-muted-foreground">{label}</label>
      {children}
    </div>
  )
}

/** Parses a whole-number input; empty or invalid text becomes 0 ("not set"). */
export function toInt(v: string): number {
  const n = Number(v)
  return Number.isFinite(n) && v.trim() !== "" ? Math.trunc(n) : 0
}
