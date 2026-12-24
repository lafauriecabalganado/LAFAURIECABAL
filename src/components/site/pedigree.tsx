import type { PedigreeNode } from "@/lib/registry";

/** Genealogía de tres generaciones, legible también en celular. */
export function Pedigree({ nodes }: { nodes: PedigreeNode[] }) {
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      {nodes.filter((n) => n.name).map((n) => <div key={n.role} className="card p-5"><Branch node={n} /></div>)}
    </div>
  );
}

function Branch({ node, depth = 0 }: { node: PedigreeNode; depth?: number }) {
  const parents = node.parents.filter((p) => p.name || p.parents.some((g) => g.name));
  return (
    <div>
      {depth < 2 && <p className="text-[0.65rem] text-dim">{node.role}</p>}
      <p className={["font-display text-lg leading-tight", "text-sm font-medium", "text-xs text-mist"][depth]}>{node.name ?? "—"}</p>
      {(node.number || node.registration) && <p className="font-mono text-[0.68rem] text-mist">{[node.number, node.registration].filter(Boolean).join(" · ")}</p>}
      {parents.length > 0 && <div className="mt-3 space-y-3 border-l border-gold/30 pl-3">{parents.map((p) => <Branch key={p.role} node={p} depth={depth + 1} />)}</div>}
    </div>
  );
}
