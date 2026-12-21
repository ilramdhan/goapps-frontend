// KYPs as the finance API returns them (copied from the local database, K018): VELOURA (10 processes, C takes B and A1),
// SPARTA (14), BELMONT (11, cabling takes A1 twice via B), STAGE (7) and HELIOS-2 (6). `helios2kd11` is HELIOS-2 the KD-11 way (K016): ATY as a material made from two POY (X3), processes B/C/D. Used for the routing, the page
// split and the static previews. The audit block is left out.
import { KypRevision } from "@/types/generated/finance/v1/kyp"
import { revisionToEditorState, type KypEditorState, type KypRevision as Rev } from "@/types/finance/kyp"
import belmont from "./kyp-real/belmont.json"
import helios2 from "./kyp-real/helios2.json"
import helios2kd11 from "./kyp-real/helios2-kd11.json"
import sparta from "./kyp-real/sparta.json"
import stage from "./kyp-real/stage.json"
import veloura from "./kyp-real/veloura.json"

const RAW = { veloura, sparta, belmont, stage, helios2, helios2kd11 }
export type RealKypName = keyof typeof RAW

export function realKyp(name: RealKypName): Rev {
  return KypRevision.fromJSON(RAW[name])
}

export function realKypState(name: RealKypName): KypEditorState {
  return revisionToEditorState(realKyp(name))
}
