// Transcripts of backend kypfixture.Helios2 / kypfixture.Stage as the KypRevision the API returns (K009 print tests
// and the static preview). Read-time joins (names, display names, machine codes) are filled like the server does.
import {
  KypInputPosition as P,
  KypRevisionStatus,
  KypSourceType as S,
  KypTwistDirection as T,
  kypMaterialDisplayName,
  type KypRevision,
} from "@/types/finance/kyp"
import type { KypClassification, KypMaterialType, KypProcessType } from "@/types/generated/finance/v1/kyp_master"

export const printMaterialTypes = [
  { materialTypeId: 1, code: "BASE_POY", name: "BASE POY", sortOrder: 10, isActive: true,
    relevantFields: ["SUITABLE_LINE", "DENIER", "FILAMENT", "LUSTER", "CROSS_SECTION", "TRIAL_CODE", "ITEM_CODE"] },
  { materialTypeId: 2, code: "DTY", name: "DTY", sortOrder: 20, isActive: true,
    relevantFields: ["DENIER", "FILAMENT", "LUSTER", "SHADE_NAME", "CROSS_SECTION", "TRIAL_CODE", "ITEM_CODE"] },
  { materialTypeId: 3, code: "ATY", name: "ATY", sortOrder: 30, isActive: true,
    relevantFields: ["DENIER", "FILAMENT", "LUSTER", "SHADE_NAME", "CROSS_SECTION", "TRIAL_CODE", "ITEM_CODE"] },
] as KypMaterialType[]

export const printProcessTypes = [
  { processTypeId: 1, code: "PLY", name: "Ply", sortOrder: 10, isActive: true, params: [] },
  { processTypeId: 3, code: "CABLING", name: "Cabling", sortOrder: 30, isActive: true, params: [] },
  { processTypeId: 4, code: "AUTOCLAVE", name: "Autoclave", sortOrder: 40, isActive: true, params: [] },
  { processTypeId: 5, code: "SUPERBA_HEATSET", name: "Superba Heatset", sortOrder: 50, isActive: true, params: [] },
  { processTypeId: 7, code: "MEERABAH_HEATSET", name: "Meerabah Heatset", sortOrder: 70, isActive: true, params: [] },
] as unknown as KypProcessType[]

export const printClassifications = [
  { classificationId: 1, code: "DOPEDYED", name: "Dopedyed", sortOrder: 10, isActive: true },
  { classificationId: 3, code: "MELANGE_DOPEDYED", name: "Melange Dopedyed", sortOrder: 30, isActive: true },
] as KypClassification[]

type Mat = [ref: string, group: number, type: string, denier: number, filament: number, luster: string, shade: string, cross: string, trial: string, item: string]

function materials(rows: Mat[]): KypRevision["materials"] {
  return rows.map(([refKey, groupNo, type, denier, filament, luster, shadeName, crossSection, trialCode, itemCode], i) => {
    const typeName = printMaterialTypes.find((t) => t.code === type)!.name
    return {
      materialId: i + 1, refKey, groupNo, materialTypeCode: type, materialTypeName: typeName, suitableLine: "", denier, filament, luster, shadeName,
      crossSection, trialCode, itemCode, sortOrder: i, materialDisplayName: kypMaterialDisplayName(typeName, denier, filament, luster, shadeName),
      sources: [], positionX: 0, positionY: 0,
    }
  })
}

const input = (sourceType: S, sourceRef: string, ends: number, position: P, sortOrder: number) => ({ sourceType, sourceRef, ends, position, sortOrder })
const mat = (ref: string, ends: number, position: P, i: number) => input(S.KYP_SOURCE_TYPE_MATERIAL, ref, ends, position, i)
const stp = (label: string, position: P, i: number) => input(S.KYP_SOURCE_TYPE_STEP, label, 1, position, i)

function step(stepId: number, label: string, type: string, sortOrder: number, outputText: string, inputs: ReturnType<typeof input>[], extra: Partial<KypRevision["steps"][number]> = {}): KypRevision["steps"][number] {
  return {
    stepId, label, processTypeCode: type, processTypeName: printProcessTypes.find((p) => p.code === type)!.name, sortOrder, outputText, tpm: "",
    twistDirection: T.KYP_TWIST_DIRECTION_UNSPECIFIED, notes: "", inputs, machines: [], params: [], positionX: 0, positionY: 0, ...extra,
  }
}

function revision(p: Partial<KypRevision>): KypRevision {
  return { revisionId: 1, kypId: 1, kypName: "", revNo: 0, status: KypRevisionStatus.KYP_REVISION_STATUS_RELEASED, header: undefined, materials: [], steps: [],
    packing: undefined, notes: "", releasedAt: "2026-11-03T08:00:00Z", releasedBy: "planner", audit: undefined, ...p }
}

const top = P.KYP_INPUT_POSITION_TOP
const bottom = P.KYP_INPUT_POSITION_BOTTOM
const none = P.KYP_INPUT_POSITION_UNSPECIFIED

export function helios2(p: Partial<KypRevision> = {}): KypRevision {
  const base: Mat[] = [
    ["POY1", 1, "BASE_POY", 500, 72, "DSD- ALIMA GY 7347-03", "", "RND", "", "A1F2AC9"],
    ["POY2", 1, "BASE_POY", 500, 72, "DSD-GUNMETAL GY 7467-01", "", "RND", "", "A1F2R22"],
    ["POY3", 1, "BASE_POY", 500, 72, "DSD-JET BLACK Z114S", "", "RND", "", "78K4U01"],
    ["ATY1", 1, "ATY", 1800, 432, "", "ALIMA GY + GUNMETAL GY", "RND", "SR 326", ""],
    ["ATY2", 1, "ATY", 1800, 432, "", "GUNMETAL GY + JET BLACK", "RND", "SR 327", ""],
    ["ATY3", 1, "ATY", 1800, 432, "", "JET BLACK + ALIMA GY", "RND", "SR 328", ""],
  ]
  return revision({
    kypId: 7, kypName: "HELIOS-2",
    header: { classificationCode: "DOPEDYED", classificationName: "Dopedyed", developmentDate: "2026-11-02", productDescription: "TTM 5400 HELIOS-2",
      productDescDisplay: "", srNo: "", customerCode: "", customerName: "" },
    materials: materials(base),
    steps: [
      step(1, "A", "CABLING", 1, 'TCY 3600/864-210 TPM "S"', [mat("ATY1", 1, top, 0), mat("ATY2", 1, bottom, 1)], { tpm: "210", twistDirection: T.KYP_TWIST_DIRECTION_S }),
      step(2, "B", "CABLING", 2, 'TCY 5400/1296-210 TPM "S"', [mat("ATY3", 1, top, 0), stp("A", bottom, 1)], { tpm: "210", twistDirection: T.KYP_TWIST_DIRECTION_S }),
      step(3, "C", "SUPERBA_HEATSET", 3, "", [stp("B", none, 0)], { machines: [{ machineId: "m-tvp3", machineCode: "TVP-3", machineName: "Superba line 3" }] }),
    ],
    packing: { finalDescription: "", packingWeightKg: "2", positionX: 0, positionY: 0 },
    notes: "TRIAL WE USED POY 250/36 WITH DOUBLE CREAL PROCESS",
    ...p,
  })
}

/** STAGE: two raw material groups, branching graph (A -> B1/B2 -> C -> D with parameters). */
export function stage(p: Partial<KypRevision> = {}): KypRevision {
  const base: Mat[] = [
    ["POY1", 1, "BASE_POY", 500, 96, "DBR", "GORDIN BN BR 6358-01", "TBL", "", ""],
    ["DTY1", 1, "DTY", 300, 96, "DBR SH NI S", "GORDIN BN BR", "TBL", "", ""],
    ["POY2", 2, "BASE_POY", 500, 96, "DBR", "DELMORA BG BR", "TBL", "", ""],
    ["DTY2", 2, "DTY", 300, 96, "DBR SH NI S", "DELMORA BG BR", "TBL", "", ""],
  ]
  const rows: [string, string, string][] = [
    ["PRIMARY TEMPERATURE", "115", "°C"], ["SECONDARY TEMPERATURE T1", "160", "°C"], ["SECONDARY TEMPERATURE T2", "160", "°C"],
    ["YARN/COILER SPEED", "200", "Mpm"], ["YARN CRAWL (BELT) SPEED/LAYING", "100", "Mpm"], ["CYCLE TIME (T1 START - T2 END)", "68", "%"],
    ["WINDER TENSION", "-", ""], ["DOFFING TIME", "-", ""], ["DELAY TIME", "-", ""], ["STEAM PRESSURE", "-", ""],
    ["POSISI/TRACK", "10", "POSISI"], ["PACKAGE WEIGHT", "2.0", "KG"],
  ]
  return revision({
    kypId: 8, kypName: "STAGE",
    header: { classificationCode: "MELANGE_DOPEDYED", classificationName: "Melange Dopedyed", developmentDate: "2026-09-17", productDescription: "TCM 1800 STAGE",
      productDescDisplay: "", srNo: "", customerCode: "", customerName: "BROTHER" },
    materials: materials(base),
    steps: [
      step(1, "A", "AUTOCLAVE", 1, "HEATSET BOBBIN 110/60", [mat("DTY1", 1, none, 0), mat("DTY2", 1, none, 1)]),
      step(2, "B1", "PLY", 2, "900/288 HIM GORDIN BN BR", [mat("DTY1", 2, none, 0), stp("A", none, 1)]),
      step(3, "B2", "PLY", 3, "900/288 HIM DELMORA BG BR", [mat("DTY2", 2, none, 0), stp("A", none, 1)]),
      step(4, "C", "CABLING", 4, 'TCY 1800/576-250 "S"', [stp("B1", top, 0), stp("B2", bottom, 1)], { tpm: "250", twistDirection: T.KYP_TWIST_DIRECTION_S }),
      step(5, "D", "MEERABAH_HEATSET", 5, "", [stp("C", none, 0)], { params: rows.map(([label, value, unit], i) => ({ label, value, unit, sortOrder: i })) }),
    ],
    packing: { finalDescription: "", packingWeightKg: "2.5", positionX: 0, positionY: 0 },
    ...p,
  })
}
