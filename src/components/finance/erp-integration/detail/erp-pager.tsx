"use client"

import { useState } from "react"

import { DataTablePagination } from "@/components/shared/data-table/data-table-pagination"
import type { ErpPagination } from "@/types/finance/erp-integration"

/** Page + pageSize state; call reset() when a filter changes. */
export function useErpPaging(initialSize = 10) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(initialSize)
  return {
    page,
    pageSize,
    setPage,
    setPageSize: (n: number) => {
      setPageSize(n)
      setPage(1)
    },
    reset: () => setPage(1),
    params: { page, pageSize },
  }
}

export function ErpPager({ paging, pagination }: { paging: ReturnType<typeof useErpPaging>; pagination?: ErpPagination }) {
  if (!pagination) return null
  return (
    <DataTablePagination
      currentPage={pagination.currentPage || paging.page}
      pageSize={pagination.pageSize || paging.pageSize}
      totalItems={pagination.totalItems}
      totalPages={pagination.totalPages}
      onPageChange={paging.setPage}
      onPageSizeChange={paging.setPageSize}
      pageSizeOptions={[10, 25, 50, 100]}
    />
  )
}
