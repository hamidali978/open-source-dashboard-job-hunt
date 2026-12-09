import {
  BarChart3,
  Briefcase,
  Building2,
  CalendarDays,
  LayoutDashboard,
  ListChecks,
  Settings,
  Compass,
  Users,
  type LucideIcon,
} from "lucide-react";

export const NAV: { href: string; label: string; icon: LucideIcon; optional?: "ai" }[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/applications", label: "Applications", icon: Briefcase },
  { href: "/companies", label: "Companies", icon: Building2 },
  { href: "/contacts", label: "Network", icon: Users },
  { href: "/routine", label: "Daily routine", icon: ListChecks },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/assistant", label: "Career assistant", icon: Compass, optional: "ai" },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
