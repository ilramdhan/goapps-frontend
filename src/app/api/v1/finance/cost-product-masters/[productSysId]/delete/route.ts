import { NextRequest, NextResponse } from "next/server"
import { getCostProductMasterClient, createMetadataFromRequest, isGrpcError, handleGrpcError } from "@/lib/grpc"

export async function POST(request: NextRequest, { params }: { params: Promise<{ productSysId: string }> }) {
  try {
    const { productSysId } = await params
    if (!/^[1-9]\d*$/.test(productSysId)) {
      return NextResponse.json(
        { base: { isSuccess: false, statusCode: "400", message: "productSysId must be a positive integer", validationErrors: [] } },
        { status: 400 },
      )
    }
    const metadata = createMetadataFromRequest(request)
    const client = getCostProductMasterClient()
    const response = await client.deleteCostProductMaster({ productSysId: Number(productSysId) }, metadata)
    return NextResponse.json({ base: response.base })
  } catch (error) {
    if (isGrpcError(error)) return handleGrpcError(error)
    return NextResponse.json(
      { base: { isSuccess: false, statusCode: "500", message: "Failed to delete product", validationErrors: [] } },
      { status: 500 },
    )
  }
}
