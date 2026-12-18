// T033r: SUPER_ADMIN tidak lagi lolos otomatis untuk permission payroll.* (D-79 (4)); modul lain tetap.
import { describe, it, expect, vi } from "vitest"
import { renderHook } from "@testing-library/react"
import type { ReactNode } from "react"

let mockUser: { roles: string[]; permissions: string[] } = { roles: [], permissions: [] }
vi.mock("@/providers/auth-provider", () => ({
  useAuth: () => ({ user: mockUser, isAuthenticated: true }),
}))

import { PermissionProvider, usePermissionContext } from "@/providers/permission-provider"

function setup(user: typeof mockUser) {
  mockUser = user
  const wrapper = ({ children }: { children: ReactNode }) => <PermissionProvider>{children}</PermissionProvider>
  return renderHook(() => usePermissionContext(), { wrapper }).result.current
}

describe("PermissionProvider SUPER_ADMIN (T033r)", () => {
  const admin = { roles: ["SUPER_ADMIN"], permissions: ["payroll.run.view"] }

  it("payroll.*: hanya permission yang dimiliki", () => {
    const p = setup(admin)
    expect(p.hasPermission("payroll.run.view")).toBe(true)
    expect(p.hasPermission("payroll.run.commit")).toBe(false)
    expect(p.hasAnyPermission("payroll.run.commit", "payroll.run.approve")).toBe(false)
    expect(p.hasAnyPermission("payroll.run.commit", "payroll.run.view")).toBe(true)
  })

  it("non-payroll: bypass SUPER_ADMIN tetap berlaku", () => {
    const p = setup(admin)
    expect(p.hasPermission("finance.cost.approve")).toBe(true)
    expect(p.hasAnyPermission("payroll.run.commit", "finance.cost.approve")).toBe(true)
  })

  it("non-admin: tanpa bypass", () => {
    const p = setup({ roles: ["HR"], permissions: ["payroll.run.view"] })
    expect(p.hasPermission("finance.cost.approve")).toBe(false)
    expect(p.hasPermission("payroll.run.view")).toBe(true)
  })
})
