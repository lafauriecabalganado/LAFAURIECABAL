"use client";
import { useActionState, useState } from "react";
import { Check, Copy, KeyRound, MessageCircle } from "lucide-react";
import { issuePortalAction, type PortalState } from "@/app/admin/actions";
import { Submit } from "@/components/admin/submit";

/** Link privado para que el comisionista vea sus visitas, ventas y comisiones (sin usuario ni contraseña). */
export function PortalCard({ agentId, agentName, hasPortal, since }: { agentId: string; agentName: string; hasPortal: boolean; since?: string }) {
  const [state, action] = useActionState<PortalState, FormData>(issuePortalAction, {});
  const [copied, setCopied] = useState(false);
  const first = agentName.split(" ")[0];
  const msg = state.url ? `Hola ${first}, este es su panel de comisiones de LAFAURIE CABAL. Ahí ve sus links, visitas, ventas y comisiones. Es personal, no lo comparta: ${state.url}` : "";
  return (
    <div className="space-y-3">
      <p className="text-sm text-mist">
        {hasPortal ? <>Panel activo{since ? ` desde ${since}` : ""}. Si genera uno nuevo, el link anterior deja de funcionar.</> : "Todavía no tiene panel. Genérelo y envíeselo por WhatsApp."}
      </p>
      {state.url ? (
        <div className="space-y-2 rounded-2xl border border-gold/25 bg-gold/[0.06] p-3">
          <p className="text-xs text-gold">Copie o envíe este link ahora: por seguridad no se vuelve a mostrar.</p>
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate font-mono text-xs">{state.url}</span>
            <button type="button" className="btn btn-ghost btn-sm shrink-0" onClick={async () => { await navigator.clipboard.writeText(state.url!); setCopied(true); }}>
              {copied ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
          <a href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer" className="btn btn-gold btn-sm w-full">
            <MessageCircle className="h-4 w-4" /> Enviar por WhatsApp
          </a>
        </div>
      ) : (
        <form action={action}>
          <input type="hidden" name="id" value={agentId} />
          <Submit className="btn-ghost w-full"><KeyRound className="h-4 w-4" /> {hasPortal ? "Generar link nuevo" : "Generar link del panel"}</Submit>
        </form>
      )}
      {state.error && <p className="text-xs text-bad">{state.error}</p>}
    </div>
  );
}
