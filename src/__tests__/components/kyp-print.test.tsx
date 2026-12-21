// KYP print sheet (K009, KD-06). Load-bearing: HELIOS-2 renders every block of the legacy sheet (header, raw
// material per group, processes with TOP/BOTTOM + ends, machines, parameters, final + packing, notes, flow chart),
// revision number + status are printed, and a DRAFT is clearly marked. Set KYP_PREVIEW_OUT=<dir> to also write the
// static HTML previews used for the side-by-side comparison with the PDF.
import { describe, it, expect } from "vitest"
import { render, screen, within } from "@testing-library/react"
import { renderToStaticMarkup } from "react-dom/server"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"

import { KypPrintSheet, formatKypDate, wrapText } from "@/components/finance/kyp/print"
import { KypRevisionStatus } from "@/types/finance/kyp"
import { helios2, printClassifications, printMaterialTypes, printProcessTypes, stage } from "../fixtures/kyp-print-fixtures"
import { realKyp } from "../fixtures/kyp-real-fixtures"

const props = { classifications: printClassifications, materialTypes: printMaterialTypes, processTypes: printProcessTypes }

describe("KypPrintSheet", () => {
  it("HELIOS-2: renders header, raw material, processes, final + packing, notes and flow chart", () => {
    render(<KypPrintSheet revision={helios2()} {...props} />)

    // Header
    expect(screen.getByTestId("kyp-print-name")).toHaveTextContent("HELIOS-2")
    const sheet = screen.getByTestId("kyp-print-sheet")
    expect(sheet).toHaveTextContent("Dopedyed")
    expect(sheet).toHaveTextContent("2 November 2026")
    expect(sheet).toHaveTextContent("TTM 5400 HELIOS-2")
    expect(sheet).toHaveTextContent("Customer ref.")
    expect(sheet).toHaveTextContent("SR.No")
    expect(sheet).toHaveTextContent("REV 0 · RELEASED")

    // Raw material: one group, BASE POY and ATY tables with generated names + attributes
    expect(screen.getAllByTestId("kyp-print-rm-group")).toHaveLength(1)
    const mats = screen.getAllByTestId("kyp-print-material")
    expect(mats).toHaveLength(6)
    expect(mats[0]).toHaveTextContent("BASE POY 500/72 DSD- ALIMA GY 7347-03")
    expect(mats[0]).toHaveTextContent("A1F2AC9")
    expect(mats[0]).toHaveTextContent("RND")
    expect(mats[3]).toHaveTextContent("ATY 1800/432 ALIMA GY + GUNMETAL GY")
    expect(mats[3]).toHaveTextContent("SR 326")
    expect(sheet.querySelectorAll("table.kyp-mt")).toHaveLength(2)

    // Processes A, B, C in order
    const steps = screen.getAllByTestId("kyp-print-step")
    expect(steps.map((s) => within(s).getByText(/^Process - /).textContent)).toEqual([
      "Process - A : Cabling", "Process - B : Cabling", "Process - C : Superba Heatset",
    ])
    const [a, b, c] = steps
    const aIn = within(a).getAllByTestId("kyp-print-input")
    expect(aIn[0]).toHaveTextContent("TOP: ATY 1800/432 ALIMA GY + GUNMETAL GY")
    expect(aIn[1]).toHaveTextContent("BOTTOM: ATY 1800/432 GUNMETAL GY + JET BLACK")
    expect(within(a).getByTestId("kyp-print-output")).toHaveTextContent('TCY 3600/864-210 TPM "S"')
    // B takes the output text of A on BOTTOM, like the legacy sheet
    expect(within(b).getAllByTestId("kyp-print-input")[1]).toHaveTextContent('BOTTOM: TCY 3600/864-210 TPM "S"')
    expect(within(b).getByTestId("kyp-print-output")).toHaveTextContent('TCY 5400/1296-210 TPM "S"')
    expect(within(c).getByTestId("kyp-print-machines")).toHaveTextContent("TVP-3")

    // Final + packing, notes
    expect(screen.getByTestId("kyp-print-final")).toHaveTextContent("PACKING 2 KG")
    expect(screen.getByTestId("kyp-print-notes")).toHaveTextContent("TRIAL WE USED POY 250/36 WITH DOUBLE CREAL PROCESS")

    // Flow chart: 6 materials + 3 processes + packing, process tags, and the ends label only on edges with ends > 1
    expect(screen.getAllByTestId(/^kyp-print-node-/)).toHaveLength(10)
    expect(screen.getAllByTestId("kyp-print-step-tag").map((t) => t.textContent)).toEqual(["A", "B", "C"])
    expect(screen.getByTestId("kyp-print-flow")).toHaveTextContent("TOP")
    // K017: the process nodes carry the narrative lines (TOP : ... / + / BOTTOM : ...), and the flow stays one SVG
    const flowText = screen.getByTestId("kyp-print-flow").textContent ?? ""
    expect(flowText).toContain("TOP : ")
    expect(flowText).toContain("BOTTOM : ")
    expect(flowText).toContain("+")

    // RELEASED: no watermark
    expect(screen.queryByTestId("kyp-print-watermark")).not.toBeInTheDocument()
  })

  it("DRAFT: watermark + banner and the DRAFT status next to the revision number", () => {
    render(<KypPrintSheet revision={helios2({ revNo: 3, status: KypRevisionStatus.KYP_REVISION_STATUS_DRAFT, releasedAt: "", releasedBy: "" })} {...props} />)
    expect(screen.getByTestId("kyp-print-watermark")).toHaveTextContent("DRAFT")
    expect(screen.getByTestId("kyp-print-draft-banner")).toBeInTheDocument()
    expect(screen.getByTestId("kyp-print-rev")).toHaveTextContent("REV 3 · DRAFT")
  })

  it("STAGE: groups, customer, branching flow chart, step parameters", () => {
    render(<KypPrintSheet revision={stage()} {...props} />)
    expect(screen.getAllByTestId("kyp-print-rm-group")).toHaveLength(2)
    expect(screen.getByTestId("kyp-print-customer")).toHaveTextContent("BROTHER")
    const steps = screen.getAllByTestId("kyp-print-step")
    expect(steps).toHaveLength(5)
    const d = within(steps[4]).getByTestId("kyp-print-params")
    expect(d).toHaveTextContent("PRIMARY TEMPERATURE: 115 °C")
    expect(d).toHaveTextContent("PACKAGE WEIGHT: 2.0 KG")
    // B1 input from material with ends X2 and from process A (autoclave output)
    const b1 = within(steps[1]).getAllByTestId("kyp-print-input")
    expect(b1[0]).toHaveTextContent("DTY 300/96 DBR SH NI S GORDIN BN BR")
    expect(b1[0]).toHaveTextContent("X2")
    expect(b1[1]).toHaveTextContent("HEATSET BOBBIN 110/60")
    expect(screen.getAllByTestId(/^kyp-print-node-/)).toHaveLength(4 + 5 + 1)
  })

  it("K018: every field stays on the sheet; processes are numbered with a type chip; flow nodes are tinted per kind", () => {
    render(<KypPrintSheet revision={stage()} {...props} />)
    const sheet = screen.getByTestId("kyp-print-sheet")
    for (const t of ["Product name", "Classification", "Development date", "Product descriptions", "Product descriptions display", "Customer ref.", "SR.No", "Melange Dopedyed", "17 September 2026", "TCM 1800 STAGE", "BROTHER", "Raw material -1", "Raw material -2", "Final / packing", "PACKING 2.5 KG"]) {
      expect(sheet, t).toHaveTextContent(new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"))
    }
    expect(screen.getAllByTestId("kyp-print-step-no").map((n) => n.textContent)).toEqual(["1", "2", "3", "4", "5"])
    expect(screen.getAllByTestId("kyp-print-step-type").map((n) => n.textContent)).toEqual(["Autoclave", "Ply", "Ply", "Cabling", "Meerabah Heatset"])
    const fills = (kind: string) => screen.getAllByTestId(`kyp-print-node-${kind}`).map((g) => g.querySelector("rect")!.getAttribute("fill"))
    expect(new Set(fills("material")).size).toBe(1)
    expect(new Set([fills("material")[0], fills("step")[0], fills("packing")[0]]).size).toBe(3)
  })

  it("K018: VELOURA draws A1 -> C as a detour and puts the flow chart on its own page; HELIOS-2 and STAGE keep it on page 1", () => {
    const { unmount } = render(<KypPrintSheet revision={realKyp("veloura")} {...props} />)
    expect(screen.getByTestId("kyp-print-flow-block")).toHaveAttribute("data-own-page", "true")
    expect(document.querySelectorAll('[data-testid="kyp-print-edge"][data-route="detour"]').length).toBeGreaterThanOrEqual(1)
    // C has two inputs (B and A1): both lines are drawn
    expect(document.querySelectorAll('[data-testid="kyp-print-edge"]')).toHaveLength(12)
    unmount()
    for (const r of [realKyp("helios2"), realKyp("stage")]) {
      const u = render(<KypPrintSheet revision={r} {...props} />)
      expect(screen.getByTestId("kyp-print-flow-block")).toHaveAttribute("data-own-page", "false")
      u.unmount()
    }
  })

  it("K019: no side column; SR.No is a header cell (filled or empty); Notes is one block between the info grid and the raw material, only when there is text", () => {
    const u = render(<KypPrintSheet revision={helios2()} {...props} />)
    expect(document.querySelector(".kyp-right, .kyp-left, .kyp-sr")).toBeNull()
    expect(screen.getByTestId("kyp-print-srno").closest(".kyp-kv")).not.toBeNull()
    expect(screen.getByTestId("kyp-print-srno")).toHaveTextContent("")
    const notes = screen.getByTestId("kyp-print-notes-block")
    expect(notes).toHaveTextContent("TRIAL WE USED POY 250/36 WITH DOUBLE CREAL PROCESS")
    const sheet = screen.getByTestId("kyp-print-sheet")
    const pos = (el: Element) => Array.from(sheet.querySelectorAll("*")).indexOf(el)
    expect(pos(sheet.querySelector(".kyp-kv")!)).toBeLessThan(pos(notes))
    expect(pos(notes)).toBeLessThan(pos(screen.getAllByTestId("kyp-print-rm-group")[0]))
    u.unmount()

    const filled = helios2()
    render(<KypPrintSheet revision={{ ...filled, notes: "", header: { ...filled.header!, srNo: "SR-0042" } }} {...props} />)
    expect(screen.getByTestId("kyp-print-srno")).toHaveTextContent("SR-0042")
    expect(screen.queryByTestId("kyp-print-notes-block")).toBeNull()
    expect(screen.queryByTestId("kyp-print-notes")).toBeNull()
  })

  it("helpers: date format and wrapping", () => {
    expect(formatKypDate("2026-11-02")).toBe("2 November 2026")
    expect(formatKypDate("")).toBe("")
    expect(wrapText("ALIMA GY + GUNMETAL GY", 12, 3)).toEqual(["ALIMA GY +", "GUNMETAL GY"])
    expect(wrapText("AAAA BBBB CCCC DDDD", 4, 2)).toEqual(["AAAA", "BBB…"])
  })

  it("HELIOS-2 (KD-11): the material table says which POY an ATY is made from; materials without a source stay as they were", () => {
    render(<KypPrintSheet revision={realKyp("helios2kd11")} {...props} />)
    const mats = screen.getAllByTestId("kyp-print-material")
    expect(mats).toHaveLength(6)
    expect(within(mats[0]).queryByTestId("kyp-print-material-from")).toBeNull()
    expect(within(mats[3]).getByTestId("kyp-print-material-from")).toHaveTextContent(/^from: BASE POY 500\/72 DSD- ALIMA GY 7347-03 X3 \+ BASE POY 500\/72 DSD-GUNMETAL GY 7467-01 X3$/)
    expect(mats[3]).toHaveTextContent("SR 327".replace("327", "326"))
    expect(screen.getByTestId("kyp-print-flow-block")).toHaveAttribute("data-own-page", "false")
    expect(screen.getAllByTestId("kyp-print-edge").length).toBeGreaterThanOrEqual(6)
  })

  // Writes the static previews (not part of a normal run): KYP_PREVIEW_OUT=/path/to/k009-preview vitest run <this file>
  it.runIf(!!process.env.KYP_PREVIEW_OUT)("writes the static HTML previews", () => {
    const out = process.env.KYP_PREVIEW_OUT!
    mkdirSync(out, { recursive: true })
    const css = readFileSync(path.resolve(__dirname, "../../components/finance/kyp/print/kyp-print.css"), "utf8")
    const page = (title: string, body: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
html { background: #888; }
body { margin: 0; padding: 12px; }
.kyp-preview-bar { font: 13px Arial, sans-serif; color: #fff; margin: 0 0 8px; }
.kyp-print-sheet { box-shadow: 0 0 6px rgba(0,0,0,.5); }
@media print { html { background: #fff; } body { padding: 0; } .kyp-preview-bar { display: none !important; } .kyp-print-sheet { box-shadow: none; } }
${css}
</style></head><body>
<p class="kyp-preview-bar kyp-no-print">Static preview of the KYP print page (K009). Print Preview: A4, Landscape, Margins Default, Background graphics on.</p>
${body}
</body></html>
`
    const render1 = (r: ReturnType<typeof helios2>) => renderToStaticMarkup(<KypPrintSheet revision={r} {...props} />)
    writeFileSync(path.join(out, "helios-2-print.html"), page("KYP HELIOS-2 rev 0", render1(helios2())))
    writeFileSync(path.join(out, "helios-2-draft-print.html"), page("KYP HELIOS-2 rev 1 (DRAFT)",
      render1(helios2({ revNo: 1, status: KypRevisionStatus.KYP_REVISION_STATUS_DRAFT, releasedAt: "", releasedBy: "" }))))
    writeFileSync(path.join(out, "stage-print.html"), page("KYP STAGE rev 0", render1(stage())))
    // K018: the real KYPs of the local database (long chains put the flow chart on page 2)
    for (const n of ["veloura", "sparta", "belmont", "stage", "helios2", "helios2kd11"] as const) {
      const r = realKyp(n)
      writeFileSync(path.join(out, `real-${n}-print.html`), page(`KYP ${r.kypName} rev ${r.revNo}`, render1(r)))
    }
  })
})
