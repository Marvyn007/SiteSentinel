"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNavLinkActive } from "@/lib/navigation";

interface NavItem {
  href: string;
  label: string;
}

export default function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <div className="flex items-center gap-6">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`nav-link${isNavLinkActive(item.href, pathname) ? " active" : ""}`}
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}
