/**
 * Conectores de hardware en el navegador (solo cliente).
 *  · Bluetooth LE ........ Web Bluetooth (GATT, notificaciones; Nordic UART por defecto)
 *  · Bluetooth clásico ... Web Serial sobre RFCOMM / SPP (Chrome 117+ de escritorio, equipo emparejado)
 *  · USB / RS-232 ........ Web Serial
 *  · Modo teclado (HID) .. ráfagas de teclas que terminan en Enter (funciona en todo, incluido iOS)
 *  · NFC ................. Web NFC (Chrome Android)
 *  · Cámara .............. BarcodeDetector nativo o zxing-wasm (ver camera-scanner.tsx)
 */
import { lineSplitter } from "./parse";
import { NUS, SPP_UUID, type Transport } from "./profiles";

export type Support = Record<Transport, boolean>;

export function detectSupport(): Support {
  if (typeof window === "undefined") {
    return { ble: false, bt_serial: false, usb_serial: false, hid: true, camera: false, nfc: false, api: true };
  }
  const serial = !!navigator.serial && window.isSecureContext;
  return {
    ble: !!navigator.bluetooth && window.isSecureContext,
    bt_serial: serial && !/Android|iPhone|iPad/i.test(navigator.userAgent),
    usb_serial: serial,
    hid: true,
    camera: !!navigator.mediaDevices?.getUserMedia,
    nfc: "NDEFReader" in window,
    api: true,
  };
}

export const unsupportedReason: Record<Transport, string> = {
  ble: "Requiere Chrome o Edge en computador o Android. Safari y iPhone no lo permiten.",
  bt_serial: "Requiere Chrome o Edge en computador (Windows, macOS, Linux).",
  usb_serial: "Requiere Chrome o Edge en computador o Android.",
  hid: "",
  camera: "Este equipo no tiene cámara disponible.",
  nfc: "Solo en teléfonos Android con Chrome y NFC activado.",
  api: "",
};

export type Link = {
  label: string;
  /** Datos para reconectar sin volver a pedir permiso. */
  memo: Memo;
  close: () => Promise<void>;
};
export type Memo = { kind: "ble"; id: string } | { kind: "serial"; usbVendorId?: number; usbProductId?: number; bt?: boolean } | { kind: "nfc" };

type Callbacks = { onLine: (line: string) => void; onDrop: (why?: string) => void };

/* ───────────── Bluetooth LE ───────────── */

export async function connectBle(
  cfg: { bleService?: string; bleNotify?: string },
  cb: Callbacks,
  existing?: BluetoothDevice,
): Promise<Link> {
  const bt = navigator.bluetooth;
  if (!bt) throw new Error("Bluetooth no disponible en este navegador.");
  const service = (cfg.bleService || NUS.service).toLowerCase();
  const device =
    existing ??
    (await bt.requestDevice({
      acceptAllDevices: true,
      // Servicios que la página puede leer: UART genérico + el del perfil.
      optionalServices: Array.from(new Set([service, NUS.service, "battery_service", "device_information"])),
    }));
  const server = await device.gatt!.connect();
  let ch: BluetoothRemoteGATTCharacteristic | undefined;
  try {
    const svc = await server.getPrimaryService(service);
    ch = cfg.bleNotify ? await svc.getCharacteristic(cfg.bleNotify.toLowerCase()) : undefined;
    if (!ch) ch = (await svc.getCharacteristics()).find((c) => c.properties.notify || c.properties.indicate);
  } catch {
    // Servicio distinto al esperado: se busca cualquier característica con notificaciones.
    for (const svc of await server.getPrimaryServices().catch(() => [] as BluetoothRemoteGATTService[])) {
      ch = (await svc.getCharacteristics().catch(() => [])).find((c) => c.properties.notify || c.properties.indicate);
      if (ch) break;
    }
  }
  if (!ch) {
    device.gatt?.disconnect();
    throw new Error("El dispositivo no expone un canal de lecturas compatible. Pruebe el modo SPP o teclado.");
  }
  const decoder = new TextDecoder();
  const split = lineSplitter(cb.onLine);
  const onValue = () => ch!.value && split(decoder.decode(ch!.value, { stream: true }));
  ch.addEventListener("characteristicvaluechanged", onValue);
  await ch.startNotifications();
  let closing = false;
  const onDisc = () => !closing && cb.onDrop("Se perdió la conexión Bluetooth.");
  device.addEventListener("gattserverdisconnected", onDisc);
  return {
    label: device.name || "Dispositivo Bluetooth",
    memo: { kind: "ble", id: device.id },
    close: async () => {
      closing = true;
      ch!.removeEventListener("characteristicvaluechanged", onValue);
      device.removeEventListener("gattserverdisconnected", onDisc);
      device.gatt?.disconnect();
    },
  };
}

/* ───────────── Serie: USB, RS-232 y Bluetooth clásico (SPP) ───────────── */

export async function connectSerial(
  cfg: { baudRate?: number },
  cb: Callbacks,
  opts: { bluetooth?: boolean; existing?: SerialPort } = {},
): Promise<Link> {
  const serial = navigator.serial;
  if (!serial) throw new Error("Este navegador no permite puertos serie.");
  const port =
    opts.existing ??
    (await serial.requestPort(
      opts.bluetooth ? { filters: [{ bluetoothServiceClassId: SPP_UUID }], allowedBluetoothServiceClassIds: [SPP_UUID] } : {},
    ));
  await port.open({ baudRate: Number(cfg.baudRate) || 9600 });
  const info = port.getInfo();
  const decoder = new TextDecoder();
  const split = lineSplitter(cb.onLine);
  let closing = false;
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;

  (async () => {
    try {
      while (port.readable && !closing) {
        reader = port.readable.getReader();
        try {
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value) split(decoder.decode(value, { stream: true }));
          }
        } finally {
          reader.releaseLock();
        }
      }
    } catch {
      /* el equipo se apagó o se desconectó */
    }
    if (!closing) cb.onDrop("El puerto se cerró (equipo apagado o fuera de alcance).");
  })();

  const label = info.bluetoothServiceClassId
    ? "Bluetooth serie (SPP)"
    : info.usbVendorId
      ? `USB ${info.usbVendorId.toString(16).padStart(4, "0")}:${(info.usbProductId ?? 0).toString(16).padStart(4, "0")}`
      : "Puerto serie";
  return {
    label,
    memo: { kind: "serial", usbVendorId: info.usbVendorId, usbProductId: info.usbProductId, bt: !!info.bluetoothServiceClassId || opts.bluetooth },
    close: async () => {
      closing = true;
      await reader?.cancel().catch(() => {});
      await port.close().catch(() => {});
    },
  };
}

/** Puertos ya autorizados: permiten reconectar al abrir el CRM sin preguntar de nuevo. */
export async function findGrantedPort(memo: Extract<Memo, { kind: "serial" }>) {
  const ports = (await navigator.serial?.getPorts().catch(() => [])) ?? [];
  return ports.find((p) => {
    const i = p.getInfo();
    if (memo.bt) return !!i.bluetoothServiceClassId;
    return i.usbVendorId === memo.usbVendorId && i.usbProductId === memo.usbProductId;
  });
}

export async function findGrantedBle(memo: Extract<Memo, { kind: "ble" }>) {
  const list = (await navigator.bluetooth?.getDevices?.().catch(() => [])) ?? [];
  return list.find((d) => d.id === memo.id);
}

/* ───────────── NFC (Android) ───────────── */

export async function connectNfc(cb: Callbacks): Promise<Link> {
  if (!("NDEFReader" in window)) throw new Error("NFC no disponible en este equipo.");
  const ctrl = new AbortController();
  const reader = new NDEFReader();
  reader.onreading = (e) => {
    const dec = new TextDecoder();
    const text = e.message.records
      .filter((r) => r.recordType === "text" || r.recordType === "url")
      .map((r) => (r.data ? dec.decode(r.data) : ""))
      .find(Boolean);
    cb.onLine(text || e.serialNumber);
  };
  reader.onreadingerror = () => cb.onLine("");
  await reader.scan({ signal: ctrl.signal });
  return { label: "NFC del teléfono", memo: { kind: "nfc" }, close: async () => ctrl.abort() };
}

/* ───────────── Modo teclado (HID / "keyboard wedge") ───────────── */

const editable = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/**
 * Los lectores en modo teclado "escriben" muy rápido (< 35 ms entre teclas) y terminan con Enter.
 * Se distinguen así de una persona escribiendo. Si el foco está en un campo, se deja que el texto caiga ahí.
 */
export function listenKeyboardWedge(onLine: (line: string) => void, opts: { force?: () => boolean } = {}) {
  let buf = "";
  let last = 0;
  let gaps: number[] = [];
  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const now = performance.now();
    const gap = now - last;
    last = now;
    if (gap > 80) {
      buf = "";
      gaps = [];
    }
    if (e.key === "Enter" || e.key === "Tab") {
      const avg = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 999;
      const capture = opts.force?.() ?? false;
      if (buf.length >= 4 && avg < 40 && (capture || !editable(e.target))) {
        e.preventDefault();
        onLine(buf);
      }
      buf = "";
      gaps = [];
      return;
    }
    if (e.key.length === 1) {
      if (buf) gaps.push(gap);
      buf += e.key;
    }
  };
  window.addEventListener("keydown", onKey, true);
  return () => window.removeEventListener("keydown", onKey, true);
}
