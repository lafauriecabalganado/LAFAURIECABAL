"use client";
/**
 * Centro de dispositivos del CRM: mantiene las conexiones abiertas mientras se navega,
 * reconecta lo ya autorizado, recibe lecturas y las envía al campo que las espera o al aviso global.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { scanAction, type ScanResult } from "@/app/admin/actions";
import { interpret, type Reading } from "@/lib/devices/parse";
import type { DeviceKind, Transport } from "@/lib/devices/profiles";
import {
  connectBle, connectNfc, connectSerial, detectSupport, findGrantedBle, findGrantedPort, listenKeyboardWedge,
  type Link, type Memo, type Support,
} from "@/lib/devices/transports";
import { CameraScanner } from "./camera-scanner";
import { ScanToast } from "./scan-toast";

export type HubDevice = {
  id: string;
  name: string;
  kind: DeviceKind;
  transport: Transport;
  profile: string;
  config: Record<string, string | number | boolean>;
};
export type ConnState = { status: "connecting" | "connected" | "error"; label?: string; error?: string };
export type FeedItem = { key: string; at: number; device: string; reading: Reading; animal?: ScanResult["animal"]; pending: boolean; error?: string };
type Capture = { kind?: DeviceKind; handler: (r: Reading) => void; label: string };

type Hub = {
  devices: HubDevice[];
  support: Support;
  states: Record<string, ConnState>;
  connected: number;
  feed: FeedItem[];
  toast: FeedItem | null;
  liveWeight: { kg: number; device: string; at: number } | null;
  capturing: Capture | null;
  connect: (d: HubDevice) => Promise<boolean>;
  disconnect: (id: string) => Promise<void>;
  rekey: (from: string, to: string) => void;
  inject: (line: string, d?: HubDevice | null) => void;
  capture: (c: Capture) => () => void;
  openCamera: (c?: { title?: string; onText?: (t: string) => void }) => void;
  dismissToast: () => void;
};

const Ctx = createContext<Hub | null>(null);
export const useDevices = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useDevices fuera de DeviceHubProvider");
  return c;
};

const MEMO_KEY = "lfc.devices.memo";
const readMemos = (): Record<string, Memo> => {
  try {
    return JSON.parse(localStorage.getItem(MEMO_KEY) || "{}");
  } catch {
    return {};
  }
};
const writeMemo = (id: string, m: Memo | null) => {
  const all = readMemos();
  if (m) all[id] = m;
  else delete all[id];
  localStorage.setItem(MEMO_KEY, JSON.stringify(all));
};

// Compatibilidad del navegador: estable en el cliente y "nada disponible" en el servidor (evita desajustes de hidratación).
const noop = () => () => {};
let supportCache: Support | null = null;
const clientSupport = () => (supportCache ??= detectSupport());
const SERVER_SUPPORT: Support = { ble: false, bt_serial: false, usb_serial: false, hid: true, camera: false, nfc: false, api: true };
const serverSupport = () => SERVER_SUPPORT;

const hintFor = (k?: DeviceKind) => (k === "scale" ? "scale" : k === "barcode" ? "barcode" : k === "nfc" ? "nfc" : k === "rfid" ? "rfid" : "auto");
const fits = (c: Capture, r: Reading) => (c.kind === "scale" ? r.kind === "weight" : r.kind !== "weight");

export function DeviceHubProvider({ devices, children }: { devices: HubDevice[]; children: React.ReactNode }) {
  const support = useSyncExternalStore(noop, clientSupport, serverSupport);
  const [states, setStates] = useState<Record<string, ConnState>>({});
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [toast, setToast] = useState<FeedItem | null>(null);
  const [liveWeight, setLiveWeight] = useState<Hub["liveWeight"]>(null);
  const [capturing, setCapturing] = useState<Capture | null>(null);
  const [camera, setCamera] = useState<{ title?: string; onText?: (t: string) => void } | null>(null);
  const links = useRef(new Map<string, Link>());
  const captureRef = useRef<Capture | null>(null);
  const lastHit = useRef<{ v: string; at: number }>({ v: "", at: 0 });
  const devicesRef = useRef(devices);
  const tried = useRef(new Set<string>());
  const weightTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    devicesRef.current = devices;
  }, [devices]);

  const setState = useCallback((id: string, s: ConnState | null) => {
    setStates((prev) => {
      const next = { ...prev };
      if (s) next[id] = s;
      else delete next[id];
      return next;
    });
  }, []);

  /** Toda lectura pasa por aquí. */
  const handle = useCallback((line: string, d?: HubDevice | null) => {
    const r = interpret(line, hintFor(d?.kind));
    if (!r) return;
    const devName = d?.name ?? "Manual";

    // Básculas: transmiten sin parar; se muestra el peso en vivo y solo se guarda cuando un campo lo pide.
    if (r.kind === "weight") {
      setLiveWeight({ kg: Number(r.value), device: devName, at: Date.now() });
      clearTimeout(weightTimer.current);
      weightTimer.current = setTimeout(() => setLiveWeight(null), 4000);
    }

    const cap = captureRef.current;
    if (cap && fits(cap, r)) {
      captureRef.current = null;
      setCapturing(null);
      navigator.vibrate?.(40);
      cap.handler(r);
      void scanAction({ value: r.value, raw: r.raw, kind: r.kind, deviceId: d?.id?.startsWith("tmp-") ? null : d?.id });
      return;
    }
    if (r.kind === "weight") return;

    // Los lectores repiten la misma lectura varias veces seguidas.
    const now = Date.now();
    if (lastHit.current.v === r.value && now - lastHit.current.at < 2500) return;
    lastHit.current = { v: r.value, at: now };

    const item: FeedItem = { key: `${now}-${Math.random().toString(36).slice(2, 7)}`, at: now, device: devName, reading: r, pending: true };
    setFeed((f) => [item, ...f].slice(0, 40));
    setToast(item);
    navigator.vibrate?.(30);
    scanAction({ value: r.value, raw: r.raw, kind: r.kind, deviceId: d?.id?.startsWith("tmp-") ? null : d?.id }).then((res) => {
      const done = { ...item, pending: false, animal: res.animal ?? null, error: res.ok ? undefined : res.error };
      setFeed((f) => f.map((x) => (x.key === item.key ? done : x)));
      setToast((t) => (t?.key === item.key ? done : t));
    });
  }, []);

  const open = useCallback(
    async (d: HubDevice, granted?: { port?: SerialPort; ble?: BluetoothDevice }): Promise<Link> => {
      const cb = {
        onLine: (l: string) => handle(l, devicesRef.current.find((x) => x.id === d.id) ?? d),
        onDrop: (why?: string) => {
          links.current.delete(d.id);
          setState(d.id, { status: "error", error: why });
        },
      };
      if (d.transport === "ble") return connectBle(d.config as { bleService?: string; bleNotify?: string }, cb, granted?.ble);
      if (d.transport === "usb_serial" || d.transport === "bt_serial")
        return connectSerial({ baudRate: Number(d.config.baudRate) || 9600 }, cb, { bluetooth: d.transport === "bt_serial", existing: granted?.port });
      if (d.transport === "nfc") return connectNfc(cb);
      throw new Error("Este tipo de conexión no requiere vincular.");
    },
    [handle, setState],
  );

  const connect = useCallback(
    async (d: HubDevice) => {
      await links.current.get(d.id)?.close();
      setState(d.id, { status: "connecting" });
      try {
        const link = await open(d);
        links.current.set(d.id, link);
        writeMemo(d.id, link.memo);
        setState(d.id, { status: "connected", label: link.label });
        return true;
      } catch (e) {
        const err = e as Error;
        const cancelled = err.name === "NotFoundError" || /cancel|No port selected|User cancelled/i.test(err.message);
        setState(d.id, cancelled ? null : { status: "error", error: friendly(err) });
        return false;
      }
    },
    [open, setState],
  );

  const disconnect = useCallback(
    async (id: string) => {
      await links.current.get(id)?.close();
      links.current.delete(id);
      setState(id, null);
    },
    [setState],
  );

  const rekey = useCallback((from: string, to: string) => {
    const link = links.current.get(from);
    if (link) {
      links.current.delete(from);
      links.current.set(to, link);
      writeMemo(from, null);
      writeMemo(to, link.memo);
    }
    setStates((prev) => {
      const next = { ...prev };
      if (prev[from]) next[to] = prev[from];
      delete next[from];
      return next;
    });
  }, []);

  // Reconexión silenciosa de lo que el navegador ya autorizó (sin volver a preguntar).
  useEffect(() => {
    const memos = readMemos();
    for (const d of devices) {
      const m = memos[d.id];
      if (!m || tried.current.has(d.id) || links.current.has(d.id)) continue;
      tried.current.add(d.id);
      (async () => {
        try {
          const granted =
            m.kind === "serial" ? { port: await findGrantedPort(m) } : m.kind === "ble" ? { ble: await findGrantedBle(m) } : null;
          if (!granted || (!granted.port && !granted.ble)) return;
          setState(d.id, { status: "connecting" });
          const link = await open(d, granted);
          links.current.set(d.id, link);
          setState(d.id, { status: "connected", label: link.label });
        } catch {
          setState(d.id, null);
        }
      })();
    }
  }, [devices, open, setState]);

  // Lectores en modo teclado: siempre escuchando dentro del CRM.
  useEffect(() => {
    return listenKeyboardWedge(
      (line) => {
        const d = devicesRef.current.find((x) => x.transport === "hid") ?? { id: "hid", name: "Lector modo teclado", kind: "rfid" as const, transport: "hid" as const, profile: "generic", config: {} };
        handle(line, { ...d, kind: captureRef.current?.kind ?? d.kind });
      },
      { force: () => !!captureRef.current },
    );
  }, [handle]);

  // Cerrar todo al salir.
  useEffect(() => {
    const map = links.current;
    return () => map.forEach((l) => void l.close());
  }, []);

  const capture = useCallback((c: Capture) => {
    captureRef.current = c;
    setCapturing(c);
    return () => {
      if (captureRef.current === c) {
        captureRef.current = null;
        setCapturing(null);
      }
    };
  }, []);

  const value = useMemo<Hub>(
    () => ({
      devices,
      support,
      states,
      connected: Object.values(states).filter((s) => s.status === "connected").length,
      feed,
      toast,
      liveWeight,
      capturing,
      connect,
      disconnect,
      rekey,
      inject: (line, d) => handle(line, d),
      capture,
      openCamera: (c) => setCamera(c ?? {}),
      dismissToast: () => setToast(null),
    }),
    [devices, support, states, feed, toast, liveWeight, capturing, connect, disconnect, rekey, handle, capture],
  );

  const camDevice = devices.find((d) => d.transport === "camera");
  return (
    <Ctx.Provider value={value}>
      {children}
      <ScanToast />
      {camera && (
        <CameraScanner
          title={camera.title}
          onClose={() => setCamera(null)}
          onDetect={(text) => {
            setCamera(null);
            if (camera.onText) camera.onText(text);
            else handle(text, camDevice ?? { id: "camera", name: "Cámara", kind: "barcode", transport: "camera", profile: "camera", config: {} });
          }}
        />
      )}
    </Ctx.Provider>
  );
}

function friendly(e: Error) {
  const m = e.message || "";
  if (e.name === "SecurityError") return "El navegador bloqueó el acceso. Abra el CRM con https o en localhost.";
  if (e.name === "NetworkError" || /GATT|connect/i.test(m)) return "No se pudo conectar. Encienda el equipo, acérquelo y reintente.";
  if (e.name === "InvalidStateError") return "El puerto ya está abierto en otra pestaña o programa.";
  if (e.name === "NotAllowedError") return "Permiso denegado por el navegador o el sistema.";
  return m.length < 160 ? m : "No se pudo conectar el dispositivo.";
}
