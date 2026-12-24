import { NextRequest, NextResponse } from "next/server"
import { getCostProductMasterClient, createMetadataFromRequest, isGrpcError, handleGrpcError } from "@/lib/grpc"

const POSITIVE_INT = /^[1-9]\d*$/

export async function POST(request: NextRequest, { params }: { params: Promise<{ productSysId: string }> }) {
  try {
    const { productSysId } = await params
    const body = await request.json().catch(() => null)
    const source = String(body?.sourceProductSysId ?? "")
    if (!POSITIVE_INT.test(productSysId) || !POSITIVE_INT.test(source)) {
      return NextResponse.json(
        { base: { isSuccess: false, statusCode: "400", message: "productSysId and sourceProductSysId must be positive integers", validationErrors: [] } },
        { status: 400 },
      )
    }
    const metadata = createMetadataFromRequest(request)
    const client = getCostProductMasterClient()
    const response = await client.copyProductParams(
      { productSysId: Number(productSysId), sourceProductSysId: Number(source) },
      metadata,
    )
    return NextResponse.json({
      base: response.base,
      applicableCount: response.applicableCount ?? 0,
      valueCount: response.valueCount ?? 0,
      skippedParamCodes: response.skippedParamCodes ?? [],
    })
  } catch (error) {
    if (isGrpcError(error)) return handleGrpcError(error)
    return NextResponse.json(
      { base: { isSuccess: false, statusCode: "500", message: "Failed to copy product parameters", validationErrors: [] } },
      { status: 500 },
    )
  }
}
