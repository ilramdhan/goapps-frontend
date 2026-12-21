import { kypRoute, qp } from "@/lib/kyp/document-bff"
import { CreateKypRequest, ListKypsRequest } from "@/types/generated/finance/v1/kyp"

export const GET = kypRoute("listKyps", ({ sp }) =>
  ListKypsRequest.fromJSON({
    page: Number(sp.get("page")) || 1,
    pageSize: Number(qp(sp, "pageSize")) || 10,
    search: sp.get("search") || "",
    classificationCode: qp(sp, "classificationCode"),
    status: Number(sp.get("status")) || 0,
    customer: sp.get("customer") || "",
    sortBy: qp(sp, "sortBy"),
    sortOrder: qp(sp, "sortOrder"),
  })
)

export const POST = kypRoute("createKyp", ({ body }) => CreateKypRequest.fromJSON(body), { body: true })
