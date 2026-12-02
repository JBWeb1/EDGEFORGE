"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/components/ui";

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

const ICONS = {
  sun: icon("M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"),
  grid: icon("M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"),
  days: icon("M4 6h16M4 12h16M4 18h10"),
  list: icon("M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"),
  check: icon("M9 11l3 3 8-8M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"),
  book: icon("M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5ZM8 7h7M8 11h7"),
  spark: icon("M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"),
  calendar: icon("M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7ZM4 10h16M8 3v4M16 3v4"),
  dice: icon("M4 18l5-6 4 3 7-9M4 4v16h16"),
  calc: icon("M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"),
  wallet: icon("M4 7a2 2 0 0 1 2-2h11v4M4 7v10a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2ZM16 14h.01"),
  gear: icon("M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"),
};

type Item = { href: string; label: string; icon: ReactNode; match?: string; badge?: number };

export function Nav({ reviewCount }: { reviewCount: number }) {
  const pathname = usePathname();
  const groups: { title?: string; items: Item[] }[] = [
    {
      items: [
        { href: "/start", label: "Start my day", icon: ICONS.sun },
        { href: "/dashboard", label: "Dashboard", icon: ICONS.grid },
        { href: "/days", label: "Day view", icon: ICONS.days, match: "/days" },
        { href: "/trades", label: "Trades", icon: ICONS.list },
        { href: "/review", label: "Review", icon: ICONS.check, badge: reviewCount },
      ],
    },
    {
      title: "Improve",
      items: [
        { href: "/playbooks", label: "Playbooks", icon: ICONS.book },
        { href: "/coach", label: "AI coach", icon: ICONS.spark },
        { href: "/calendar", label: "Calendar", icon: ICONS.calendar },
        { href: "/simulator", label: "Simulator", icon: ICONS.dice },
        { href: "/tools", label: "Position size", icon: ICONS.calc },
      ],
    },
    {
      title: "Setup",
      items: [
        { href: "/accounts", label: "Accounts", icon: ICONS.wallet },
        { href: "/settings", label: "Settings", icon: ICONS.gear },
      ],
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <Link href="/trades/new" className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-electric px-3 py-2 text-sm font-medium text-white shadow-[0_0_20px_-6px] shadow-electric hover:bg-electric-soft">
          <span aria-hidden className="text-base leading-none">+</span> Add trade
        </Link>
        <Link href="/import" className="flex items-center justify-center rounded-lg border border-navy-600 bg-navy-800 px-3 py-2 text-sm text-navy-200 hover:border-navy-400 hover:text-white">
          Import
        </Link>
      </div>
      <nav className="flex gap-4 overflow-x-auto md:flex-col md:gap-5" aria-label="Main">
        {groups.map((g) => (
          <div key={g.title ?? "main"} className="flex gap-1 md:flex-col">
            {g.title && <p className="hidden px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-navy-400 md:block">{g.title}</p>}
            {g.items.map((l) => {
              const base = l.match ?? l.href;
              const active = pathname === base || pathname.startsWith(`${base}/`);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    active ? "bg-electric/15 text-white ring-1 ring-electric/40" : "text-navy-300 hover:bg-navy-800 hover:text-white",
                  )}
                >
                  {l.icon}
                  <span className="flex-1">{l.label}</span>
                  {l.badge ? (
                    <span className="num rounded-full bg-electric px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white" aria-label={`${l.badge} to review`}>
                      {l.badge > 99 ? "99+" : l.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );
}
