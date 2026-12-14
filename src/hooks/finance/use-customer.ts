"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { createCrudHooks } from "@/lib/hooks"
import { apiClient } from "@/lib/api"
import type { FinanceCustomer, CreateCustomerRequest, UpdateCustomerRequest, ListCustomersParams } from "@/types/finance/customer"
import {
  ListCustomersResponseParser,
  CreateCustomerResponseParser,
  UpdateCustomerResponseParser,
  DeactivateCustomerResponseParser,
  GetCustomerResponseParser,
  SyncCustomersResponseParser,
} from "@/types/finance/customer"

const {
  useList: useCustomers,
  useGet: useCustomer,
  useCreate: useCreateCustomer,
  useUpdate: useUpdateCustomer,
  useDelete: useDeactivateCustomer,
  queryKeys: customerKeys,
} = createCrudHooks<FinanceCustomer, ListCustomersParams, CreateCustomerRequest, UpdateCustomerRequest>({
  serviceScope: "finance",
  resourceName: "Customer",
  apiBasePath: "/api/v1/finance/customers",
  parsers: {
    listResponse: (d) => ListCustomersResponseParser.fromJSON(d),
    createResponse: (d) => CreateCustomerResponseParser.fromJSON(d),
    updateResponse: (d) => UpdateCustomerResponseParser.fromJSON(d),
    deleteResponse: (d) => DeactivateCustomerResponseParser.fromJSON(d),
    getResponse: (d) => GetCustomerResponseParser.fromJSON(d),
  },
  messages: {
    createSuccess: "Customer created successfully",
    updateSuccess: "Customer updated successfully",
    deleteSuccess: "Customer deactivated successfully",
  },
  getEntityId: (c) => String(c.customerId),
})

export { useCustomers, useCustomer, useCreateCustomer, useUpdateCustomer, useDeactivateCustomer, customerKeys }

/** Oracle -> Postgres customer sync. MANUAL rows are never overwritten by the backend. */
export function useSyncCustomers() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => SyncCustomersResponseParser.fromJSON(await apiClient.post<unknown>("/api/v1/finance/customers/sync", {})),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: customerKeys.lists() })
      toast.success(`Sync complete: ${res.inserted} added, ${res.updated} updated, ${res.skipped} skipped (of ${res.totalRows} rows)`)
    },
    onError: (e: Error) => toast.error(e.message || "Failed to sync customers"),
  })
}
