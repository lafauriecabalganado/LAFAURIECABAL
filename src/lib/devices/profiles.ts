/**
 * Catálogo de tecnologías y perfiles de fabricante.
 * Los perfiles fijan la configuración por defecto (velocidad, servicios BLE) y qué conexiones admite cada equipo.
 */
export const TRANSPORTS = {
  ble: { label: "Bluetooth LE", short: "BLE", hint: "Lectores y básculas modernos de bajo consumo. Se vinculan desde aquí, sin emparejar antes." },
  bt_serial: { label: "Bluetooth clásico (SPP)", short: "Bluetooth", hint: "Bastones y lectores de puerto serie inalámbrico. Empareje primero el equipo en los ajustes de Bluetooth del computador." },
  usb_serial: { label: "Cable USB / serie", short: "USB", hint: "Conexión por cable (USB o adaptador RS-232). La más estable en la manga." },
  hid: { label: "Modo teclado (HID)", short: "Teclado", hint: "El lector escribe como un teclado. Funciona en cualquier equipo, incluido iPhone y iPad, por Bluetooth o USB." },
  camera: { label: "Cámara", short: "Cámara", hint: "Lee códigos de barras y QR con la cámara del celular o del computador." },
  nfc: { label: "NFC del teléfono", short: "NFC", hint: "Lee etiquetas NFC acercándolas al teléfono (Android con Chrome)." },
  api: { label: "Red / API", short: "API", hint: "Lectores fijos de manga o antenas de panel que envían lecturas por internet con una llave de API." },
} as const;
export type Transport = keyof typeof TRANSPORTS;

export const KINDS = {
  rfid: { label: "Lector de chips RFID", hint: "Chapetas y botones electrónicos ISO 11784/11785 (FDX-B, HDX)." },
  barcode: { label: "Códigos de barras / QR", hint: "Chapetas visuales, pajillas, termos, documentos." },
  scale: { label: "Báscula", hint: "Peso en vivo para la ficha del animal." },
  nfc: { label: "Etiqueta NFC", hint: "Tarjetas y etiquetas de alta frecuencia." },
} as const;
export type DeviceKind = keyof typeof KINDS;

/** UUID estándar del Perfil de Puerto Serie (SPP) de Bluetooth clásico. */
export const SPP_UUID = "00001101-0000-1000-8000-00805f9b34fb";
/** Nordic UART Service: el canal serie sobre BLE más usado por lectores y módulos. */
export const NUS = {
  service: "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
  notify: "6e400003-b5a3-f393-e0a9-e50e24dcca9e",
};

export type Profile = {
  id: string;
  name: string;
  brand: string;
  kind: DeviceKind;
  transports: Transport[];
  defaults?: { baudRate?: number; bleService?: string; bleNotify?: string };
  note?: string;
};

export const PROFILES: Profile[] = [
  { id: "allflex-rs420", brand: "Allflex · Datamars", name: "RS420 / RS420NFC (bastón)", kind: "rfid", transports: ["bt_serial", "usb_serial", "hid"], defaults: { baudRate: 9600 }, note: "Active Bluetooth en el menú del bastón y emparéjelo; formato de salida ISO." },
  { id: "allflex-lpr", brand: "Allflex · Datamars", name: "LPR / RS340 (bolsillo)", kind: "rfid", transports: ["bt_serial", "hid"], defaults: { baudRate: 9600 } },
  { id: "gallagher-hr5", brand: "Gallagher", name: "HR5 / HR4 (bastón)", kind: "rfid", transports: ["bt_serial", "ble", "usb_serial", "hid"], defaults: { baudRate: 9600 }, note: "En el HR5 elija Ajustes › Bluetooth › Modo SPP o HID." },
  { id: "trutest-xrs2", brand: "Tru-Test · Datamars", name: "XRS2 / XRS2i (bastón)", kind: "rfid", transports: ["bt_serial", "ble", "usb_serial"], defaults: { baudRate: 9600 }, note: "Salida SINGLE y formato DEC1 en el menú del equipo." },
  { id: "agrident-apr", brand: "Agrident", name: "APR250 / AWR300", kind: "rfid", transports: ["bt_serial", "ble", "usb_serial", "hid"], defaults: { baudRate: 9600 } },
  { id: "shearwell-sdl", brand: "Shearwell", name: "SDL440S", kind: "rfid", transports: ["bt_serial", "hid"], defaults: { baudRate: 9600 } },
  { id: "panel-reader", brand: "Genérico", name: "Antena de panel / lector fijo de manga", kind: "rfid", transports: ["usb_serial", "bt_serial", "api"], defaults: { baudRate: 9600 } },
  { id: "generic-rfid-ble", brand: "Genérico", name: "Lector RFID BLE (UART)", kind: "rfid", transports: ["ble"], defaults: { bleService: NUS.service, bleNotify: NUS.notify } },
  { id: "trutest-scale", brand: "Tru-Test · Gallagher", name: "Indicador de báscula (S3, ID5000, W-series)", kind: "scale", transports: ["bt_serial", "usb_serial", "ble"], defaults: { baudRate: 9600, bleService: NUS.service, bleNotify: NUS.notify } },
  { id: "barcode-hid", brand: "Zebra · Honeywell · genérico", name: "Pistola lectora de códigos", kind: "barcode", transports: ["hid", "usb_serial", "bt_serial"], defaults: { baudRate: 9600 } },
  { id: "camera", brand: "Este equipo", name: "Cámara del celular o computador", kind: "barcode", transports: ["camera"] },
  { id: "phone-nfc", brand: "Este equipo", name: "NFC del teléfono", kind: "nfc", transports: ["nfc"] },
];

export const profileById = (id: string) => PROFILES.find((p) => p.id === id);
