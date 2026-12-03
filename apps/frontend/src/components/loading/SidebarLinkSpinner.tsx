"use client";

import { useLinkStatus } from "next/link";
import { Loader2 } from "lucide-react";

export default function SidebarLinkSpinner({ className = "w-3.5 h-3.5" }: { className?: string }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;

  return (
    <Loader2
      className={`${className} animate-spin opacity-70 shrink-0`}
      aria-hidden="true"
    />
  );
}
