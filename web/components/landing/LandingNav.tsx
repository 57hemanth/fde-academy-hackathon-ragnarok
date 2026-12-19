"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { EASE } from "./motion";

const LINKS: [string, string][] = [
  ["Product", "product"],
  ["How it works", "how"],
  ["Proof", "proof"],
  ["Roles", "roles"],
  ["Security", "security"],
];

function useTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const read = () => {
      const a = document.documentElement.getAttribute("data-theme");
      setDark(a ? a === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
    };
    read();
  }, []);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("cg-theme", next);
    } catch {}
    setDark(!dark);
  };
  return { dark, toggle };
}

export default function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const { dark, toggle } = useTheme();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Active section: the one crossing a line 35% down the viewport.
  useEffect(() => {
    const els = LINKS.map(([, id]) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-35% 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    const top = () => window.scrollY < 300 && setActive(null);
    window.addEventListener("scroll", top, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", top);
    };
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-[background-color,box-shadow] duration-200 ${
        scrolled ? "bg-bg/80 shadow-[0_1px_0_var(--line)] backdrop-blur-md supports-[backdrop-filter]:bg-bg/70" : "bg-transparent"
      }`}
    >
      <div className={`mx-auto flex max-w-[1240px] items-center gap-6 px-4 transition-[height] duration-200 sm:px-6 ${scrolled ? "h-14" : "h-16"}`}>
        <Link href="/" className="-ml-1 flex min-h-10 items-center rounded-md px-1" aria-label="Compass home">
          <Logo />
        </Link>
        <nav aria-label="Sections" className="hidden flex-1 lg:block">
          <ul className="flex items-center gap-0.5">
            {LINKS.map(([label, id]) => (
              <li key={id} className="relative">
                {active === id && (
                  <motion.span
                    layoutId="lp-nav-pill"
                    className="absolute inset-0 rounded-md bg-surface-3"
                    transition={{ duration: 0.25, ease: EASE }}
                    aria-hidden="true"
                  />
                )}
                <a
                  href={`#${id}`}
                  aria-current={active === id ? "true" : undefined}
                  className={`relative flex h-9 items-center rounded-md px-3 text-[14px] transition-colors duration-150 ${
                    active === id ? "text-ink" : "text-ink-2 hover:text-ink"
                  }`}
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          <button
            type="button"
            onClick={toggle}
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            className="grid size-10 place-items-center rounded-md text-ink-3 transition-colors duration-150 hover:text-ink"
          >
            {dark ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
          </button>
          <Link href="/app/" className="hidden h-10 items-center rounded-md px-3 text-[14px] text-ink-2 transition-colors duration-150 hover:text-ink sm:flex">
            Go to the desk
          </Link>
          <Link href="/login/" className="lp-btn lp-btn-primary !h-9 !px-3.5 !text-[14px]">
            Sign in
          </Link>
        </div>
      </div>
    </header>
  );
}
