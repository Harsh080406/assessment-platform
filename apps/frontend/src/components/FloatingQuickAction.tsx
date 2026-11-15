"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Layers } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function FloatingQuickAction() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 400) {
        setVisible(true);
      } else {
        setVisible(false);
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 50, opacity: 0, scale: 0.9 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 50, opacity: 0, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 260, damping: 20 }}
          className="hidden md:block fixed bottom-6 right-6 z-40"
        >
          <Link
            href="/packages"
            aria-label="View Career Vantage Packages"
            className="flex items-center gap-3 pl-2.5 pr-3.5 py-2 rounded-2xl bg-[#0F172A]/95 hover:bg-[#0F172A] backdrop-blur-md text-white border border-slate-700/60 shadow-xl hover:shadow-2xl hover:-translate-y-0.5 transition-all duration-200 active:scale-[0.98] group"
          >
            {/* Bespoke Tier Emblem */}
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FF6B6B] to-[#F43F5E] text-white flex items-center justify-center shrink-0 shadow-sm border border-white/20 group-hover:scale-105 transition-transform">
              <Layers className="w-[18px] h-[18px] stroke-[1.75] text-white" />
            </div>

            {/* Typography */}
            <div className="flex flex-col text-left">
              <span className="leading-tight text-[13px] text-white font-extrabold tracking-tight">
                The Packages
              </span>
              <span className="text-[11px] text-slate-300 font-medium leading-tight">
                Discover • Decode • Design
              </span>
            </div>

            {/* Subtle Right Arrow Indicator */}
            <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-slate-300 group-hover:bg-[#FF6B6B] group-hover:text-white transition-all ml-1">
              <ArrowRight className="w-3.5 h-3.5 stroke-[2] group-hover:translate-x-0.5 transition-transform" />
            </div>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
