"use client"

// KYP master hooks (process type, classification, material type). Delete = deactivate (is_active = false).

import { createCrudHooks } from "@/lib/hooks"
import {
  ListKypProcessTypesResponse, GetKypProcessTypeResponse, CreateKypProcessTypeResponse, UpdateKypProcessTypeResponse, DeleteKypProcessTypeResponse,
  ListKypClassificationsResponse, GetKypClassificationResponse, CreateKypClassificationResponse, UpdateKypClassificationResponse, DeleteKypClassificationResponse,
  ListKypMaterialTypesResponse, GetKypMaterialTypeResponse, CreateKypMaterialTypeResponse, UpdateKypMaterialTypeResponse, DeleteKypMaterialTypeResponse,
  type KypProcessType, type KypClassification, type KypMaterialType,
  type CreateKypProcessTypeRequest, type UpdateKypProcessTypeRequest,
  type CreateKypClassificationRequest, type UpdateKypClassificationRequest,
  type CreateKypMaterialTypeRequest, type UpdateKypMaterialTypeRequest,
} from "@/types/generated/finance/v1/kyp_master"
import type { ListKypMasterParams } from "@/types/finance/kyp-master"

const BASE = "/api/v1/finance"
// Writes are not idempotent for the user (duplicate code errors): never auto-retry a 5xx.
const NO_RETRY = { retries: 0 }

const {
  useList: useKypProcessTypes,
  useCreate: useCreateKypProcessType,
  useUpdate: useUpdateKypProcessType,
  useDelete: useDeleteKypProcessType,
  queryKeys: kypProcessTypeKeys,
} = createCrudHooks<KypProcessType, ListKypMasterParams, CreateKypProcessTypeRequest, UpdateKypProcessTypeRequest>({
  serviceScope: "finance",
  mutationConfig: NO_RETRY,
  resourceName: "KypProcessType",
  apiBasePath: `${BASE}/kyp-process-types`,
  parsers: {
    listResponse: (d) => ListKypProcessTypesResponse.fromJSON(d),
    getResponse: (d) => GetKypProcessTypeResponse.fromJSON(d),
    createResponse: (d) => CreateKypProcessTypeResponse.fromJSON(d),
    updateResponse: (d) => UpdateKypProcessTypeResponse.fromJSON(d),
    deleteResponse: (d) => DeleteKypProcessTypeResponse.fromJSON(d),
  },
  messages: {
    createSuccess: "Process type created successfully",
    updateSuccess: "Process type updated successfully",
    deleteSuccess: "Process type deactivated successfully",
  },
  getEntityId: (x) => String(x.processTypeId),
})

const {
  useList: useKypClassifications,
  useCreate: useCreateKypClassification,
  useUpdate: useUpdateKypClassification,
  useDelete: useDeleteKypClassification,
  queryKeys: kypClassificationKeys,
} = createCrudHooks<KypClassification, ListKypMasterParams, CreateKypClassificationRequest, UpdateKypClassificationRequest>({
  serviceScope: "finance",
  mutationConfig: NO_RETRY,
  resourceName: "KypClassification",
  apiBasePath: `${BASE}/kyp-classifications`,
  parsers: {
    listResponse: (d) => ListKypClassificationsResponse.fromJSON(d),
    getResponse: (d) => GetKypClassificationResponse.fromJSON(d),
    createResponse: (d) => CreateKypClassificationResponse.fromJSON(d),
    updateResponse: (d) => UpdateKypClassificationResponse.fromJSON(d),
    deleteResponse: (d) => DeleteKypClassificationResponse.fromJSON(d),
  },
  messages: {
    createSuccess: "Classification created successfully",
    updateSuccess: "Classification updated successfully",
    deleteSuccess: "Classification deactivated successfully",
  },
  getEntityId: (x) => String(x.classificationId),
})

const {
  useList: useKypMaterialTypes,
  useCreate: useCreateKypMaterialType,
  useUpdate: useUpdateKypMaterialType,
  useDelete: useDeleteKypMaterialType,
  queryKeys: kypMaterialTypeKeys,
} = createCrudHooks<KypMaterialType, ListKypMasterParams, CreateKypMaterialTypeRequest, UpdateKypMaterialTypeRequest>({
  serviceScope: "finance",
  mutationConfig: NO_RETRY,
  resourceName: "KypMaterialType",
  apiBasePath: `${BASE}/kyp-material-types`,
  parsers: {
    listResponse: (d) => ListKypMaterialTypesResponse.fromJSON(d),
    getResponse: (d) => GetKypMaterialTypeResponse.fromJSON(d),
    createResponse: (d) => CreateKypMaterialTypeResponse.fromJSON(d),
    updateResponse: (d) => UpdateKypMaterialTypeResponse.fromJSON(d),
    deleteResponse: (d) => DeleteKypMaterialTypeResponse.fromJSON(d),
  },
  messages: {
    createSuccess: "Material type created successfully",
    updateSuccess: "Material type updated successfully",
    deleteSuccess: "Material type deactivated successfully",
  },
  getEntityId: (x) => String(x.materialTypeId),
})

export {
  useKypProcessTypes, useCreateKypProcessType, useUpdateKypProcessType, useDeleteKypProcessType, kypProcessTypeKeys,
  useKypClassifications, useCreateKypClassification, useUpdateKypClassification, useDeleteKypClassification, kypClassificationKeys,
  useKypMaterialTypes, useCreateKypMaterialType, useUpdateKypMaterialType, useDeleteKypMaterialType, kypMaterialTypeKeys,
}
