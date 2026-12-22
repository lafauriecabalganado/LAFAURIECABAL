import { Nfc, Radio, ScanBarcode, Scale, type LucideIcon } from "lucide-react";
import type { DeviceKind } from "@/lib/devices/profiles";

export const kindIcon: Record<DeviceKind, LucideIcon> = { rfid: Radio, barcode: ScanBarcode, scale: Scale, nfc: Nfc };
