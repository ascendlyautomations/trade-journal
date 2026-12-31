import type { LucideIcon } from "lucide-react"
import {
  Activity,
  Banknote,
  BarChart3,
  Bug,
  ClipboardList,
  FileSpreadsheet,
  FlaskConical,
  Gift,
  LayoutDashboard,
  Lightbulb,
  Megaphone,
  MessageSquare,
  MonitorPlay,
  Star,
  Ticket,
  Users,
} from "lucide-react"

/** Icon map keyed by admin nav item `id` (matches `lib/adminNavConfig`). */
export const ADMIN_NAV_ITEM_ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  analytics: BarChart3,
  activity: Activity,
  users: Users,
  "content-reports": ClipboardList,
  reviews: Star,
  support: Ticket,
  "csv-support": FileSpreadsheet,
  "bug-reports": Bug,
  "feature-requests": Lightbulb,
  feedback: MessageSquare,
  beta: FlaskConical,
  affiliates: Gift,
  "payout-requests": Banknote,
  updates: Megaphone,
  demo: MonitorPlay,
}