import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand/Logo";

const LINKS: [string, string][] = [
  ["Product", "#product"],
  ["How it works", "#how"],
  ["Security", "#security"],
  ["Documents", "/app/documents/"],
];

export default function LandingNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur supports-[backdrop-filter]:bg-bg/75">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="press -ml-1 flex min-h-10 items-center rounded-md px-1" aria-label="Compass home">
          <Logo />
        </Link>
        <nav aria-label="Primary" className="hidden flex-1 md:block">
          <ul className="flex items-center gap-1">
            {LINKS.map(([l, h]) => (
              <li key={l}>
                <Link href={h} className="press flex h-10 items-center rounded-md px-3 text-[14px] font-medium text-ink-2 hover:bg-surface-3 hover:text-ink">
                  {l}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <Link href="/app/" className="press hidden h-10 items-center rounded-md px-3 text-[14px] font-medium text-ink-2 hover:bg-surface-3 hover:text-ink sm:flex">
            Open the desk
          </Link>
          <Link href="/login/" className="press btn btn-primary h-10 px-4 text-[14px]">
            Sign in <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}
