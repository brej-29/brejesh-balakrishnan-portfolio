// The site is framed as one inference run through an 8-node pipeline —
// mirroring the 8-node LangGraph pipeline in the RAG Agent Workbench project.
export interface Stage {
  id: string
  node: string
  name: string
}

export const STAGES: Stage[] = [
  { id: "home", node: "01", name: "INGEST" },
  { id: "identity", node: "02", name: "PARSE" },
  { id: "projects", node: "03", name: "RETRIEVE" },
  { id: "experience", node: "04", name: "TRACE" },
  { id: "skills", node: "05", name: "WEIGHTS" },
  { id: "metrics", node: "06", name: "METRICS" },
  { id: "certificates", node: "07", name: "EVAL" },
  { id: "contact", node: "08", name: "OUTPUT" },
]

/** Map content nav hrefs ("/experience") to in-page anchors ("#experience"). */
export function navHrefToAnchor(href: string): string {
  if (href === "/") return "#home"
  return "#" + href.replace(/^\//, "")
}
