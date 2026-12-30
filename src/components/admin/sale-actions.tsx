"use client";
import { useState } from "react";
import clsx from "clsx";
import { Ban, CircleAlert } from "lucide-react";
import { addPaymentAction, saveDocumentAction, saveTransportAction, setSaleStatusAction } from "@/app/admin/actions";
import { formatCop, labels, todayBogota } from "@/lib/format";
import { purposes, type DocKind, type Transport } from "@/lib/sale-docs";
import { FormDialogBody } from "./crud";
import { MoneyInput } from "./money-input";

const steps = ["cotizada", "reservada", "pagada", "entregada"] as const;
type Status = (typeof steps)[number] | "cancelada";
const methods = ["Transferencia", "Efectivo", "Cheque", "Consignación", "Permuta"];

function useDialog() {
  const [open, setOpen] = useState(false);
  return { open, show: () => setOpen(true), close: () => setOpen(false) };
}

function PayFields({ method }: { method?: string | null }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block"><span className="label">Fecha del pago</span><input type="date" name="date" defaultValue={todayBogota()} max={todayBogota()} className="field" required /></label>
      <label className="block"><span className="label">Medio</span><select name="method" defaultValue={method && methods.includes(method) ? method : "Transferencia"} className="field">{methods.map((m) => <option key={m}>{m}</option>)}</select></label>
      <label className="block sm:col-span-2"><span className="label">Referencia o banco (opcional)</span><input name="reference" className="field" maxLength={120} placeholder="Ej.: Bancolombia 004512" /></label>
    </div>
  );
}

/** Camino de la venta. Tocar un paso la pasa a él; antes explica qué va a cambiar. */
export function SalePath({ id, status, balance, paid, missing, method, canMove }: { id: string; status: Status; balance: number; paid: number; missing: string[]; method: string | null; canMove: boolean }) {
  const [to, setTo] = useState<Status | null>(null);
  const at = steps.indexOf(status as (typeof steps)[number]);
  return (
    <>
      <div className="card mb-4 p-3 md:p-4">
        <ol aria-label="Estado de la venta" className="grid grid-cols-4 gap-1.5 md:gap-2">
          {steps.map((k, i) => {
            const on = k === status;
            return (
              <li key={k} aria-current={on ? "step" : undefined}>
                <button type="button" disabled={!canMove || on} onClick={() => setTo(k)} title={canMove && !on ? `Pasar a ${labels.saleStatus[k]}` : undefined} className="group flex min-h-11 w-full flex-col gap-2 text-left">
                  <span className={clsx("h-1.5 rounded-full transition-colors", on ? "bg-gold" : i < at ? "bg-gold/40" : "bg-white/10 group-enabled:group-hover:bg-white/25")} />
                  <span className={clsx("text-xs leading-tight", on ? "font-semibold text-ivory" : "text-mist group-enabled:group-hover:text-ivory")}>{labels.saleStatus[k]}</span>
                </button>
              </li>
            );
          })}
        </ol>
        {status === "cancelada" ? (
          <p className="mt-2 flex items-center gap-2 text-sm text-bad"><Ban className="h-4 w-4" /> Venta cancelada. Toque un paso para reabrirla.</p>
        ) : canMove ? (
          <button type="button" onClick={() => setTo("cancelada")} className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-xs text-mist hover:text-bad md:min-h-8"><Ban className="h-3.5 w-3.5" /> Cancelar la venta</button>
        ) : null}
      </div>
      {to && (
        <FormDialogBody
          action={setSaleStatusAction} id={id} onClose={() => setTo(null)}
          title={to === "cancelada" ? "¿Cancelar la venta?" : `Pasar a ${labels.saleStatus[to]}`}
          submit={to === "cancelada" ? "Cancelar la venta" : to === "entregada" && missing.length ? "Entregar de todos modos" : to === "pagada" && balance > 0 ? "Registrar pago" : "Pasar"}
        >
          <input type="hidden" name="status" value={to} />
          <div className="space-y-3 text-sm leading-relaxed text-mist">
            {to === "cotizada" && <p>Los animales vuelven a quedar disponibles en el inventario{paid > 0 ? ". Los pagos registrados se conservan" : ""}.</p>}
            {to === "reservada" && <p>Los animales y las unidades quedan apartados para este cliente.</p>}
            {to === "pagada" && (balance > 0 ? <p>Se registra el pago del saldo: <b className="text-ivory">{formatCop(balance)}</b>. Si le pagaron solo una parte, cierre esta ventana y use «Registrar pago».</p> : <p>El saldo está en cero.</p>)}
            {to === "entregada" && (
              <>
                {missing.length > 0 && (
                  <div className="rounded-2xl bg-warn/10 p-4 text-warn">
                    <p className="flex items-center gap-2 font-medium"><CircleAlert className="h-4 w-4 shrink-0" /> Falta registrar {missing.length === 1 ? "1 requisito obligatorio" : `${missing.length} requisitos obligatorios`}</p>
                    <ul className="mt-2 list-disc space-y-0.5 pl-6">{missing.map((x) => <li key={x}>{x}</li>)}</ul>
                  </div>
                )}
                {balance > 0 && <p>Queda un saldo de <b className="text-ivory">{formatCop(balance)}</b> por cobrar.</p>}
                {!missing.length && balance <= 0 && <p>Está pagada y con los documentos obligatorios registrados.</p>}
              </>
            )}
            {to === "cancelada" && <p>Los animales vuelven al inventario y la comisión se anula.{paid > 0 ? ` Hay pagos por ${formatCop(paid)}: si devuelve el dinero, bórrelos después.` : ""} Si ya emitió factura, anúlela con una nota crédito.</p>}
          </div>
          {to === "pagada" && balance > 0 && <PayFields method={method} />}
        </FormDialogBody>
      )}
    </>
  );
}

export function PaymentButton({ saleId, balance, method }: { saleId: string; balance: number; method: string | null }) {
  const d = useDialog();
  const [amount, setAmount] = useState(String(balance));
  return (
    <>
      <button type="button" onClick={() => { setAmount(String(balance)); d.show(); }} className="btn btn-gold btn-sm">Registrar pago</button>
      {d.open && (
        <FormDialogBody action={addPaymentAction} title="Registrar pago" submit="Registrar" onClose={d.close}>
          <input type="hidden" name="saleId" value={saleId} />
          <input type="hidden" name="amountCop" value={amount} />
          <label className="block"><span className="label">Valor recibido</span><MoneyInput value={amount} onChange={setAmount} required /></label>
          <p className="-mt-2 text-xs text-mist">Saldo: {formatCop(balance)}. Con un abono los animales quedan apartados.</p>
          <PayFields method={method} />
        </FormDialogBody>
      )}
    </>
  );
}

type DocValue = { status: "listo" | "no_aplica"; number: string | null; code: string | null; issuer: string | null; issuedOn: string | null; expiresOn: string | null; url: string | null; notes: string | null };

export function DocButton({ saleId, kind, label, code, expires, value }: { saleId: string; kind: DocKind; label: string; code?: string; expires?: boolean; value?: DocValue }) {
  const d = useDialog();
  const [na, setNa] = useState(value?.status === "no_aplica");
  return (
    <>
      <button type="button" onClick={d.show} aria-label={`${value ? "Editar" : "Registrar"} ${label}`} className="btn btn-ghost btn-sm shrink-0">{value ? "Editar" : "Registrar"}</button>
      {d.open && (
        <FormDialogBody action={saveDocumentAction} title={label} submit="Guardar" onClose={d.close}>
          <input type="hidden" name="saleId" value={saleId} />
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="status" value={na ? "no_aplica" : "listo"} />
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input type="checkbox" checked={na} onChange={(e) => setNa(e.target.checked)} className="h-5 w-5 accent-[#c8a15a]" /> No aplica en esta venta</label>
          {na ? (
            <label className="block"><span className="label">¿Por qué no aplica?</span><input name="notes" defaultValue={value?.notes ?? ""} className="field" maxLength={500} required /></label>
          ) : (
            <>
              <label className="block"><span className="label">Número</span><input name="number" defaultValue={value?.number ?? ""} className="field" maxLength={80} required /></label>
              {code && <label className="block"><span className="label">{code} (opcional)</span><input name="code" defaultValue={value?.code ?? ""} className="field font-mono text-sm" maxLength={120} /></label>}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block"><span className="label">Fecha de expedición</span><input type="date" name="issuedOn" defaultValue={value?.issuedOn ?? ""} className="field" /></label>
                {expires && <label className="block"><span className="label">Vence</span><input type="date" name="expiresOn" defaultValue={value?.expiresOn ?? ""} className="field" /></label>}
              </div>
              <label className="block"><span className="label">Quién lo expidió (opcional)</span><input name="issuer" defaultValue={value?.issuer ?? ""} className="field" maxLength={120} /></label>
              <label className="block"><span className="label">Enlace al archivo (opcional)</span><input type="url" name="url" defaultValue={value?.url ?? ""} className="field" placeholder="https://drive.google.com/…" /></label>
              <label className="block"><span className="label">Notas (opcional)</span><input name="notes" defaultValue={value?.notes ?? ""} className="field" maxLength={500} /></label>
            </>
          )}
        </FormDialogBody>
      )}
    </>
  );
}

export function TransportButton({ saleId, value }: { saleId: string; value: Transport }) {
  const d = useDialog();
  const input = (name: keyof Transport, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block"><span className="label">{label}</span><input name={name} defaultValue={value[name] ?? ""} maxLength={120} className="field" {...extra} /></label>
  );
  return (
    <>
      <button type="button" onClick={d.show} className="btn btn-ghost btn-sm">{value.plate || value.driver ? "Editar" : "Completar"}</button>
      {d.open && (
        <FormDialogBody action={saveTransportAction} title="Movilización" submit="Guardar" onClose={d.close}>
          <input type="hidden" name="saleId" value={saleId} />
          <div className="grid gap-3 sm:grid-cols-2">
            {input("date", "Fecha del viaje", { type: "date" })}
            <label className="block"><span className="label">Para qué van</span><select name="purpose" defaultValue={value.purpose ?? ""} className="field"><option value="">Sin definir</option>{Object.entries(purposes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          </div>
          <Group title="Origen">{input("originFarm", "Predio")}{input("originRspp", "Registro sanitario ICA", { maxLength: 60 })}<div className="sm:col-span-2">{input("originPlace", "Municipio y departamento")}</div></Group>
          <Group title="Destino">{input("destFarm", "Predio")}{input("destRspp", "Registro sanitario ICA", { maxLength: 60 })}<div className="sm:col-span-2">{input("destPlace", "Municipio y departamento")}</div></Group>
          <Group title="Vehículo y conductor">{input("plate", "Placa", { maxLength: 12, className: "field uppercase" })}{input("company", "Empresa (si aplica)")}{input("driver", "Conductor")}{input("driverDoc", "Cédula", { maxLength: 30 })}<div className="sm:col-span-2">{input("driverPhone", "Celular", { maxLength: 30, inputMode: "tel" })}</div></Group>
          {input("notes", "Notas (opcional)", { maxLength: 500 })}
        </FormDialogBody>
      )}
    </>
  );
}
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <fieldset className="border-t border-line pt-4"><legend className="sr-only">{title}</legend><p aria-hidden className="mb-3 text-sm font-medium">{title}</p><div className="grid gap-3 sm:grid-cols-2">{children}</div></fieldset>;
}
