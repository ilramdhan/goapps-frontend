// Finance customer types (re-exports of the generated types + list params).

export { ActiveFilter } from "@/types/generated/finance/v1/uom"
export type {
  FinanceCustomer,
  CreateCustomerRequest,
  UpdateCustomerRequest,
} from "@/types/generated/finance/v1/customer"
export {
  ListCustomersResponse as ListCustomersResponseParser,
  CreateCustomerResponse as CreateCustomerResponseParser,
  UpdateCustomerResponse as UpdateCustomerResponseParser,
  DeactivateCustomerResponse as DeactivateCustomerResponseParser,
  GetCustomerResponse as GetCustomerResponseParser,
  SyncCustomersResponse as SyncCustomersResponseParser,
} from "@/types/generated/finance/v1/customer"

import { ActiveFilter } from "@/types/generated/finance/v1/uom"

export interface ListCustomersParams {
  page?: number
  pageSize?: number
  search?: string
  activeFilter?: ActiveFilter
  /** "" | "ORACLE" | "MANUAL" */
  sourceFilter?: string
  sortBy?: string
  sortOrder?: string
}

export const ACTIVE_FILTER_OPTIONS = [
  { value: ActiveFilter.ACTIVE_FILTER_UNSPECIFIED, label: "All Status" },
  { value: ActiveFilter.ACTIVE_FILTER_ACTIVE, label: "Active" },
  { value: ActiveFilter.ACTIVE_FILTER_INACTIVE, label: "Inactive" },
]

export const SOURCE_FILTER_OPTIONS = [
  { value: "", label: "All Sources" },
  { value: "ORACLE", label: "Oracle (Synced)" },
  { value: "MANUAL", label: "Manual" },
]
