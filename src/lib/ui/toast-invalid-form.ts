import type { FieldErrors, FieldValues } from "react-hook-form"
import { toast } from "sonner"

/**
 * handleSubmit invalid handler: names every invalid field (rendered or not) in a
 * toast and scrolls the first rendered one into view.
 */
export function toastInvalidForm(errors: FieldErrors<FieldValues>, labels: Record<string, string>) {
  toast.error("Cannot save. Please fix these fields:", {
    description: Object.entries(errors)
      .map(([name, error]) => `${labels[name] ?? name}: ${error?.message ?? "Invalid value"}`)
      .join("; "),
  })
  // Next frame: FormLabel's data-error is only set after the re-render.
  requestAnimationFrame(() => {
    document
      .querySelector('[data-slot="form-label"][data-error="true"], [data-invalid-field]')
      ?.scrollIntoView?.({ behavior: "smooth", block: "center" })
  })
}
