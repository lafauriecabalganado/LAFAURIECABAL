import { CalendarCheck2, Mail, MapPin, MessageCircle, Phone, StickyNote, Users, type LucideIcon } from "lucide-react";
import type { labels } from "@/lib/format";

export type ActivityType = keyof typeof labels.interaction;
export const activityIcon: Record<ActivityType, LucideIcon> = { nota: StickyNote, llamada: Phone, whatsapp: MessageCircle, email: Mail, visita: MapPin, reunion: Users, tarea: CalendarCheck2 };
