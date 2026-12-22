/** Tipos mínimos de Web Bluetooth, Web Serial y Web NFC (aún no incluidos en lib.dom). */
export {};

declare global {
  interface BluetoothRemoteGATTCharacteristic extends EventTarget {
    uuid: string;
    properties: { notify: boolean; indicate: boolean; read: boolean };
    value?: DataView;
    startNotifications(): Promise<BluetoothRemoteGATTCharacteristic>;
    stopNotifications(): Promise<BluetoothRemoteGATTCharacteristic>;
  }
  interface BluetoothRemoteGATTService {
    uuid: string;
    getCharacteristic(uuid: string): Promise<BluetoothRemoteGATTCharacteristic>;
    getCharacteristics(): Promise<BluetoothRemoteGATTCharacteristic[]>;
  }
  interface BluetoothRemoteGATTServer {
    connected: boolean;
    connect(): Promise<BluetoothRemoteGATTServer>;
    disconnect(): void;
    getPrimaryService(uuid: string): Promise<BluetoothRemoteGATTService>;
    getPrimaryServices(): Promise<BluetoothRemoteGATTService[]>;
  }
  interface BluetoothDevice extends EventTarget {
    id: string;
    name?: string;
    gatt?: BluetoothRemoteGATTServer;
  }
  interface Bluetooth {
    getAvailability(): Promise<boolean>;
    requestDevice(o: { acceptAllDevices?: boolean; filters?: unknown[]; optionalServices?: string[] }): Promise<BluetoothDevice>;
    getDevices?(): Promise<BluetoothDevice[]>;
  }

  interface SerialPortInfo { usbVendorId?: number; usbProductId?: number; bluetoothServiceClassId?: string }
  interface SerialPort extends EventTarget {
    readable: ReadableStream<Uint8Array> | null;
    open(o: { baudRate: number }): Promise<void>;
    close(): Promise<void>;
    getInfo(): SerialPortInfo;
  }
  interface Serial extends EventTarget {
    requestPort(o?: { filters?: SerialPortInfo[]; allowedBluetoothServiceClassIds?: string[] }): Promise<SerialPort>;
    getPorts(): Promise<SerialPort[]>;
  }

  interface NDEFRecord { recordType: string; data?: DataView; encoding?: string }
  interface NDEFReadingEvent extends Event { serialNumber: string; message: { records: NDEFRecord[] } }
  class NDEFReader extends EventTarget {
    scan(o?: { signal?: AbortSignal }): Promise<void>;
    onreading: ((e: NDEFReadingEvent) => void) | null;
    onreadingerror: ((e: Event) => void) | null;
  }

  interface Navigator {
    bluetooth?: Bluetooth;
    serial?: Serial;
  }
}

declare global {
  interface DetectedBarcodeLike { rawValue: string; format: string }
  interface BarcodeDetectorLike { detect(src: CanvasImageSource): Promise<DetectedBarcodeLike[]> }
  interface Window {
    BarcodeDetector?: { new (o?: { formats?: string[] }): BarcodeDetectorLike; getSupportedFormats(): Promise<string[]> };
  }
}
