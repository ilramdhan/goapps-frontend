// Singleton gRPC client registry using globalThis pattern (survives HMR)

import * as grpc from "@grpc/grpc-js"
import { createServiceClient } from "./service-client"

// Service definitions
import { AuthServiceDefinition } from "@/types/generated/iam/v1/auth"
import { UserServiceDefinition } from "@/types/generated/iam/v1/user"
import { MenuServiceDefinition } from "@/types/generated/iam/v1/menu"
import { RoleServiceDefinition, PermissionServiceDefinition } from "@/types/generated/iam/v1/role"
import { SessionServiceDefinition } from "@/types/generated/iam/v1/session"
import { AuditServiceDefinition } from "@/types/generated/iam/v1/audit"
import {
  CompanyServiceDefinition,
  DivisionServiceDefinition,
  DepartmentServiceDefinition,
  SectionServiceDefinition,
  OrganizationServiceDefinition,
} from "@/types/generated/iam/v1/organization"
import { UOMServiceDefinition } from "@/types/generated/finance/v1/uom"
import { ShadeServiceDefinition } from "@/types/generated/finance/v1/shade"
import { CustomerServiceDefinition } from "@/types/generated/finance/v1/customer"
import { TqmSampleMasterServiceDefinition } from "@/types/generated/finance/v1/tqm_sample_master"
import { TqmSampleRequestServiceDefinition } from "@/types/generated/finance/v1/tqm_sample_request"
import { TqmSampleLabServiceDefinition } from "@/types/generated/finance/v1/tqm_sample_lab"
import { TqmSampleShipmentServiceDefinition } from "@/types/generated/finance/v1/tqm_sample_shipment"
import { TqmSampleAttachmentServiceDefinition } from "@/types/generated/finance/v1/tqm_sample_attachment"
import { SuperbaCostSpServiceDefinition } from "@/types/generated/finance/v1/superba_cost_sp"
import {
  DashboardServiceDefinition,
  ChartDataServiceDefinition,
  DataSourceServiceDefinition,
  BiJobServiceDefinition,
  BiUploadServiceDefinition,
} from "@/types/generated/finance/v1/bi"
import { UOMCategoryServiceDefinition } from "@/types/generated/finance/v1/uom_category"
import { KypMasterServiceDefinition } from "@/types/generated/finance/v1/kyp_master"
import { KypServiceDefinition } from "@/types/generated/finance/v1/kyp"
import { RMCategoryServiceDefinition } from "@/types/generated/finance/v1/rm_category"
import { SpinFixedCostServiceDefinition } from "@/types/generated/finance/v1/spin_fixed_cost"
import { ParameterServiceDefinition } from "@/types/generated/finance/v1/parameter"
import { FormulaServiceDefinition } from "@/types/generated/finance/v1/formula"
import {
  CMSPageServiceDefinition,
  CMSSectionServiceDefinition,
  CMSSettingServiceDefinition,
} from "@/types/generated/iam/v1/cms"
import { EmployeeLevelServiceDefinition } from "@/types/generated/iam/v1/employee_level"
import { EmployeeGroupServiceDefinition } from "@/types/generated/iam/v1/employee_group"
import { CompanyMappingServiceDefinition } from "@/types/generated/iam/v1/company_mapping"
import { NotificationServiceDefinition } from "@/types/generated/iam/v1/notification"
import { ChatServiceDefinition, PresenceServiceDefinition } from "@/types/generated/iam/v1/chat"
import {
  WorkflowTemplateServiceDefinition,
  WorkflowInstanceServiceDefinition,
} from "@/types/generated/iam/v1/workflow"
import { OracleSyncServiceDefinition } from "@/types/generated/finance/v1/oracle_sync"
import { ErpIntegrationServiceDefinition } from "@/types/generated/finance/v1/erp_integration"
import { ErpRuleServiceDefinition } from "@/types/generated/finance/v1/erp_rule"
import { RMGroupServiceDefinition } from "@/types/generated/finance/v1/rm_group"
import { RMCostServiceDefinition } from "@/types/generated/finance/v1/rm_cost"
import { CostProductTypeServiceDefinition } from "@/types/generated/finance/v1/cost_product_type"
import { CostRmTypeServiceDefinition } from "@/types/generated/finance/v1/cost_rm_type"
import { CostProductMasterServiceDefinition } from "@/types/generated/finance/v1/cost_product_master"
import { CostMasterLookupServiceDefinition } from "@/types/generated/finance/v1/cost_master_lookup"
import {
  MbCompositionServiceDefinition,
  MbLustureServiceDefinition,
  MbParamServiceDefinition,
  MbPushServiceDefinition,
  MbWorkflowLogServiceDefinition,
  MbBatchServiceDefinition,
  MbCrossSectionServiceDefinition,
  MbCrossSectionFactorServiceDefinition,
  MBDozingServiceDefinition,
} from "@/types/generated/finance/v1/yarn_master"
import { CostRouteServiceDefinition } from "@/types/generated/finance/v1/cost_route"
import { YarnTxWeightGroupServiceDefinition } from "@/types/generated/finance/v1/yarn_tx_weight"
import { PPCServiceDefinition } from "@/types/generated/ppc/v1/ppc_service"
import { PayrollServiceDefinition } from "@/types/generated/payroll/v1/payroll_service"
import { CostRequestTypeServiceDefinition } from "@/types/generated/finance/v1/cost_request_type"
import { CostPaperTubeTypeServiceDefinition } from "@/types/generated/finance/v1/cost_paper_tube_type"
import { CostProductRequestServiceDefinition } from "@/types/generated/finance/v1/cost_product_request"
import { CostRequestCommentServiceDefinition } from "@/types/generated/finance/v1/cost_request_comment"
import { CostAttachmentServiceDefinition } from "@/types/generated/finance/v1/cost_attachment"
import { CostRoutingRuleServiceDefinition } from "@/types/generated/finance/v1/cost_routing_rule"
import { CostAuditLogServiceDefinition } from "@/types/generated/finance/v1/cost_audit_log"
import { CostNotificationServiceDefinition } from "@/types/generated/finance/v1/cost_notification"
import { CostProductParameterServiceDefinition } from "@/types/generated/finance/v1/cost_product_parameter"
import { CostProductParamBulkServiceDefinition } from "@/types/generated/finance/v1/cost_product_param_bulk"
import { CostProductLookupSyncServiceDefinition } from "@/types/generated/finance/v1/cost_product_lookup_sync"
import { CostCalcServiceDefinition } from "@/types/generated/finance/v1/cost_calc"
import {
  CostLevelAssignmentConfigServiceDefinition,
  CostFillTaskServiceDefinition,
} from "@/types/generated/finance/v1/cost_fill_assignment"
import { CostDataImportServiceDefinition } from "@/types/generated/finance/v1/cost_import"
import {
  InterminglingServiceDefinition,
  BoxBobbinCostServiceDefinition,
  MachineServiceDefinition,
  MBSpinServiceDefinition,
  MBHeadServiceDefinition,
  ProductGradeServiceDefinition,
  YarnLookupFillServiceDefinition,
  LookupMasterServiceDefinition,
} from "@/types/generated/finance/v1/yarn_master"

const CHANNEL_OPTIONS = {
  "grpc.keepalive_time_ms": 120000,
  "grpc.keepalive_timeout_ms": 20000,
  "grpc.keepalive_permit_without_calls": 1,
  "grpc.max_reconnect_backoff_ms": 10000,
  "grpc.initial_reconnect_backoff_ms": 1000,
  "grpc.max_receive_message_length": 100 * 1024 * 1024,
  "grpc.max_send_message_length": 100 * 1024 * 1024,
  "grpc.enable_retries": 1,
}

const SERVICE_ADDRESSES = {
  iam: `${process.env.IAM_GRPC_HOST || "localhost"}:${process.env.IAM_GRPC_PORT || "50052"}`,
  finance: `${process.env.FINANCE_GRPC_HOST || "localhost"}:${process.env.FINANCE_GRPC_PORT || "50051"}`,
  ppc: `${process.env.PPC_GRPC_HOST || "localhost"}:${process.env.PPC_GRPC_PORT || "50053"}`,
  payroll: `${process.env.PAYROLL_GRPC_HOST || "localhost"}:${process.env.PAYROLL_GRPC_PORT || "50054"}`,
}

// Type-safe global store for clients (survives HMR)
const globalStore = globalThis as unknown as {
  __grpcClients?: Record<string, unknown>
}

function getOrCreate<T>(key: string, factory: () => T): T {
  if (!globalStore.__grpcClients) {
    globalStore.__grpcClients = {}
  }
  if (!globalStore.__grpcClients[key]) {
    globalStore.__grpcClients[key] = factory()
  }
  return globalStore.__grpcClients[key] as T
}

const insecure = grpc.credentials.createInsecure()

// IAM service clients
export function getAuthClient() {
  return getOrCreate("auth", () =>
    createServiceClient(AuthServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getUserClient() {
  return getOrCreate("user", () =>
    createServiceClient(UserServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getMenuClient() {
  return getOrCreate("menu", () =>
    createServiceClient(MenuServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getRoleClient() {
  return getOrCreate("role", () =>
    createServiceClient(RoleServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getPermissionClient() {
  return getOrCreate("permission", () =>
    createServiceClient(PermissionServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getSessionClient() {
  return getOrCreate("session", () =>
    createServiceClient(SessionServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getAuditClient() {
  return getOrCreate("audit", () =>
    createServiceClient(AuditServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getCompanyClient() {
  return getOrCreate("company", () =>
    createServiceClient(CompanyServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getDivisionClient() {
  return getOrCreate("division", () =>
    createServiceClient(DivisionServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getDepartmentClient() {
  return getOrCreate("department", () =>
    createServiceClient(DepartmentServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getSectionClient() {
  return getOrCreate("section", () =>
    createServiceClient(SectionServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getOrganizationClient() {
  return getOrCreate("organization", () =>
    createServiceClient(OrganizationServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

// Finance service clients
export function getUomClient() {
  return getOrCreate("uom", () =>
    createServiceClient(UOMServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getShadeClient() {
  return getOrCreate("shade", () =>
    createServiceClient(ShadeServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getCustomerClient() {
  return getOrCreate("customer", () =>
    createServiceClient(CustomerServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getTqmSampleMasterClient() {
  return getOrCreate("tqmSampleMaster", () =>
    createServiceClient(TqmSampleMasterServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getTqmSampleRequestClient() {
  return getOrCreate("tqmSampleRequest", () =>
    createServiceClient(TqmSampleRequestServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getTqmSampleLabClient() {
  return getOrCreate("tqmSampleLab", () =>
    createServiceClient(TqmSampleLabServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getTqmSampleShipmentClient() {
  return getOrCreate("tqmSampleShipment", () =>
    createServiceClient(TqmSampleShipmentServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getTqmSampleAttachmentClient() {
  return getOrCreate("tqmSampleAttachment", () =>
    createServiceClient(TqmSampleAttachmentServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getSuperbaCostSpClient() {
  return getOrCreate("superba-cost-sp", () =>
    createServiceClient(SuperbaCostSpServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

// BI service clients (Executive Dashboard module — hosted in services/finance).
export function getBiDashboardClient() {
  return getOrCreate("bi-dashboard-v2", () =>
    createServiceClient(DashboardServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getBiChartDataClient() {
  return getOrCreate("bi-chart-data", () =>
    createServiceClient(ChartDataServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getBiDataSourceClient() {
  return getOrCreate("bi-data-source", () =>
    createServiceClient(DataSourceServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getBiJobClient() {
  return getOrCreate("bi-job", () =>
    createServiceClient(BiJobServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getBiUploadClient() {
  return getOrCreate("bi-upload", () =>
    createServiceClient(BiUploadServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getUomCategoryClient() {
  return getOrCreate("uomCategory", () =>
    createServiceClient(UOMCategoryServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getKypMasterClient() {
  return getOrCreate("kypMaster", () =>
    createServiceClient(KypMasterServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getKypClient() {
  return getOrCreate("kyp", () =>
    createServiceClient(KypServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getRmCategoryClient() {
  return getOrCreate("rmCategory", () =>
    createServiceClient(RMCategoryServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getSpinFixedCostClient() {
  return getOrCreate("spinFixedCost", () =>
    createServiceClient(SpinFixedCostServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getParameterClient() {
  return getOrCreate("parameter", () =>
    createServiceClient(ParameterServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getFormulaClient() {
  return getOrCreate("formula", () =>
    createServiceClient(FormulaServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

// CMS service clients (IAM service)
export function getCmsPageClient() {
  return getOrCreate("cmsPage", () =>
    createServiceClient(CMSPageServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getCmsSectionClient() {
  return getOrCreate("cmsSection", () =>
    createServiceClient(CMSSectionServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getCmsSettingClient() {
  return getOrCreate("cmsSetting", () =>
    createServiceClient(CMSSettingServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getEmployeeLevelClient() {
  return getOrCreate("employeeLevel", () =>
    createServiceClient(EmployeeLevelServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getEmployeeGroupClient() {
  return getOrCreate("employeeGroup", () =>
    createServiceClient(EmployeeGroupServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getCompanyMappingClient() {
  return getOrCreate("companyMapping", () =>
    createServiceClient(CompanyMappingServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getNotificationClient() {
  return getOrCreate("notification", () =>
    createServiceClient(NotificationServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

// Chat service clients (IAM service). Note: ChatService.streamChatEvents is
// server-streaming — use getChatStreamingClient() from chat-stream-client.ts
// for that RPC; this unary client covers everything else.
export function getChatClient() {
  return getOrCreate("chat", () =>
    createServiceClient(ChatServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getPresenceClient() {
  return getOrCreate("presence", () =>
    createServiceClient(PresenceServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getOracleSyncClient() {
  return getOrCreate("oracleSync", () =>
    createServiceClient(OracleSyncServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getErpIntegrationClient() {
  return getOrCreate("erpIntegration", () =>
    createServiceClient(ErpIntegrationServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getErpRuleClient() {
  return getOrCreate("erpRule", () =>
    createServiceClient(ErpRuleServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getRmGroupClient() {
  return getOrCreate("rmGroup", () =>
    createServiceClient(RMGroupServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getRmCostClient() {
  return getOrCreate("rmCost", () =>
    createServiceClient(RMCostServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

// Canonical Phase B clients (PRD §7.2-§7.5).
export function getCostProductTypeClient() {
  return getOrCreate("costProductType", () =>
    createServiceClient(CostProductTypeServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getCostRmTypeClient() {
  return getOrCreate("costRmType", () =>
    createServiceClient(CostRmTypeServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}


export function getCostProductMasterClient() {
  return getOrCreate("costProductMaster", () =>
    createServiceClient(CostProductMasterServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

// CostMasterLookupService — read-only finance projections consumed by PPC pickers
// (product master, released route, grades, parameters). PPC BFF proxies through this.
export function getCostMasterLookupClient() {
  return getOrCreate("costMasterLookup", () =>
    createServiceClient(CostMasterLookupServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getCostRouteClient() {
  return getOrCreate("costRoute", () =>
    createServiceClient(CostRouteServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

// Canonical Phase A clients (PRD §7.1).
export function getCostRequestTypeClient() {
  return getOrCreate("costRequestType", () =>
    createServiceClient(CostRequestTypeServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getCostPaperTubeTypeClient() {
  return getOrCreate("costPaperTubeType", () =>
    createServiceClient(CostPaperTubeTypeServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getCostProductRequestClient() {
  return getOrCreate("costProductRequest", () =>
    createServiceClient(CostProductRequestServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getCostRequestCommentClient() {
  return getOrCreate("costRequestComment", () =>
    createServiceClient(CostRequestCommentServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getCostAttachmentClient() {
  return getOrCreate("costAttachment", () =>
    createServiceClient(CostAttachmentServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getCostRoutingRuleClient() {
  return getOrCreate("costRoutingRule", () =>
    createServiceClient(CostRoutingRuleServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getCostAuditLogClient() {
  return getOrCreate("costAuditLog", () =>
    createServiceClient(CostAuditLogServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getCostNotificationClient() {
  return getOrCreate("costNotification", () =>
    createServiceClient(CostNotificationServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getCostProductParameterClient() {
  return getOrCreate("costProductParameter", () =>
    createServiceClient(CostProductParameterServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

// CostProductParamBulkService — async bulk edit (add/remove applicable param,
// upsert param value) across many products at once (F4, product-route-fork-attach-bulk).
export function getCostProductParamBulkClient() {
  return getOrCreate("costProductParamBulk", () =>
    createServiceClient(CostProductParamBulkServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

// CostProductLookupSyncService — re-sync product params derived from master
// lookups (usage count, preview plan, apply job, job status/failures).
export function getCostProductLookupSyncClient() {
  return getOrCreate("costProductLookupSync", () =>
    createServiceClient(CostProductLookupSyncServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getCostCalcClient() {
  return getOrCreate("costCalc", () =>
    createServiceClient(CostCalcServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getWorkflowTemplateClient() {
  return getOrCreate("workflowTemplate", () =>
    createServiceClient(WorkflowTemplateServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

export function getWorkflowInstanceClient() {
  return getOrCreate("workflowInstance", () =>
    createServiceClient(WorkflowInstanceServiceDefinition, SERVICE_ADDRESSES.iam, insecure, CHANNEL_OPTIONS)
  )
}

// Fill-assignment clients (Finance service).
export function getFillConfigClient() {
  return getOrCreate("fillConfig", () =>
    createServiceClient(CostLevelAssignmentConfigServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getFillTaskClient() {
  return getOrCreate("fillTask", () =>
    createServiceClient(CostFillTaskServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

// Cost data import/export client (Finance service).
export function getCostDataImportClient() {
  return getOrCreate("costDataImport", () =>
    createServiceClient(CostDataImportServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

// Yarn Master service clients (Finance service).
export function getInterminglingClient() {
  return getOrCreate("intermingling", () =>
    createServiceClient(InterminglingServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getBoxBobbinCostClient() {
  return getOrCreate("boxBobbinCost", () =>
    createServiceClient(BoxBobbinCostServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getMachineClient() {
  return getOrCreate("machine", () =>
    createServiceClient(MachineServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getMBSpinClient() {
  return getOrCreate("mbSpin", () =>
    createServiceClient(MBSpinServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getProductGradeClient() {
  return getOrCreate("productGrade", () =>
    createServiceClient(ProductGradeServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getMBHeadClient() {
  return getOrCreate("mbHead", () =>
    createServiceClient(MBHeadServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getYarnLookupFillClient() {
  return getOrCreate("yarnLookupFill", () =>
    createServiceClient(YarnLookupFillServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getLookupMasterClient() {
  return getOrCreate("lookupMaster_v2", () =>
    createServiceClient(LookupMasterServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getMbCompositionClient() {
  return getOrCreate("mbComposition", () =>
    createServiceClient(MbCompositionServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getMbLustureClient() {
  return getOrCreate("mbLusture", () =>
    createServiceClient(MbLustureServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getYarnTxWeightGroupClient() {
  return getOrCreate("yarnTxWeightGroup", () =>
    createServiceClient(YarnTxWeightGroupServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getMbParamClient() {
  return getOrCreate("mbParam", () =>
    createServiceClient(MbParamServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getMbPushClient() {
  return getOrCreate("mbPush", () =>
    createServiceClient(MbPushServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getMbBatchClient() {
  return getOrCreate("mbBatch", () =>
    createServiceClient(MbBatchServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getMbCrossSectionClient() {
  return getOrCreate("mbCrossSection", () =>
    createServiceClient(MbCrossSectionServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getMbCrossSectionFactorClient() {
  return getOrCreate("mbCrossSectionFactor", () =>
    createServiceClient(MbCrossSectionFactorServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

// MB Dozing (LDR) calculator — READ-ONLY service (K-18): CalculateDozing and
// PreviewDozingImpact, neither of which persists anything.
export function getMBDozingClient() {
  return getOrCreate("mbDozing", () =>
    createServiceClient(MBDozingServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

export function getMbWorkflowLogClient() {
  return getOrCreate("mbWorkflowLog", () =>
    createServiceClient(MbWorkflowLogServiceDefinition, SERVICE_ADDRESSES.finance, insecure, CHANNEL_OPTIONS)
  )
}

// PPC service client (Production Planning & Control — services/ppc, gRPC :50053).
// Single PPCService exposes every PPC RPC (masters, demand, plan, work-order,
// daily-performance, dashboard). BFF routes proxy through this one client.
export function getPpcClient() {
  return getOrCreate("ppc", () =>
    createServiceClient(PPCServiceDefinition, SERVICE_ADDRESSES.ppc, insecure, CHANNEL_OPTIONS)
  )
}

// Payroll service client (services/payroll, gRPC :50054). Single PayrollService exposes every
// payroll RPC; BFF routes (src/app/api/v1/payroll/*) proxy through this one client.
export function getPayrollClient() {
  return getOrCreate("payroll", () =>
    createServiceClient(PayrollServiceDefinition, SERVICE_ADDRESSES.payroll, insecure, CHANNEL_OPTIONS)
  )
}
