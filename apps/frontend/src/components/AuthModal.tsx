"use client";

import { useEffect } from "react";
import UnifiedAuthCard, { AuthMode } from "@/components/auth/UnifiedAuthCard";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: AuthMode;
}

export default function AuthModal({ isOpen, onClose, initialMode = "login" }: AuthModalProps) {
  // Prevent background body scrolling when modal is open on mobile
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-black/60 backdrop-blur-sm flex min-h-full items-center justify-center p-2.5 sm:p-4 md:p-6 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-4xl lg:max-w-5xl my-auto">
        <UnifiedAuthCard
          initialMode={initialMode}
          onClose={onClose}
          isModal={true}
          callbackUrl="/dashboard"
        />
      </div>
    </div>
  );
}
