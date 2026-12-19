"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";

const NAV = [
  { href: "/", label: "Console" },
  { href: "/documents/", label: "Documents" },
  { href: "/about/", label: "How it works" },
];

export default function SiteHeader() {
  const path = usePathname() || "/";
  const norm = (p: string) => (p.endsWith("/") ? p : p + "/");
  return (
    <header className="sticky top-0 z-30 bg-navy text-white">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 rounded-md">
          <span className="grid size-8 place-items-center rounded-lg bg-white/10" aria-hidden="true">
            <ShieldCheck className="size-5 text-[#7fd6dc]" />
          </span>
          <span className="leading-tight">
            <span className="block text-[15px] font-semibold tracking-tight">ClauseGuard</span>
            <span className="hidden text-[11px] text-white/65 sm:block">Answers from the clause that decides it</span>
          </span>
        </Link>
        <nav aria-label="Main" className="ml-auto flex items-center gap-1 text-sm">
          {NAV.map((n) => {
            const active = norm(path) === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={`press rounded-md px-2.5 py-1.5 ${
                  active ? "bg-white/15 text-white" : "text-white/75 hover:bg-white/10 hover:text-white"
                } ${n.href === "/about/" ? "hidden sm:inline-block" : ""}`}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
