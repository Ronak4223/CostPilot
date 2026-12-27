import { Badge } from "@/components/ui";
import type { DraftWorkload } from "@/lib/draft";

/** Shows where an AI-suggested value came from. Disappears once the user edits the field. */
export function ProvenanceBadge({ value }: { value: DraftWorkload["provenance"][string] | undefined }) {
  if (!value || value === "user") return null;
  if (value === "stated") return <Badge tone="teal">From your description</Badge>;
  if (value === "inferred") return <Badge tone="amber">AI guess: please check</Badge>;
  return <Badge tone="danger">Missing: please fill in</Badge>;
}
