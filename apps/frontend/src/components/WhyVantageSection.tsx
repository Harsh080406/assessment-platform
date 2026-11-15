"use client";

import { Scan, BookOpenCheck, Building2, Milestone, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";

export default function WhyVantageSection() {
  const pillars = [
    {
      num: "01",
      title: "Depth, not a quick quiz.",
      subtitle: "A complete assessment across 4 dimensions.",
      description:
        "We evaluate your spark, personality, aptitude, and problem-solving through 4 calibrated modules—never rushed shortcuts.",
      icon: Scan,
      color: "text-[#FF6B6B]",
      bg: "bg-gradient-to-br from-[#FFF5F2] to-white",
      border: "border-[#FED7CC]",
      badge: "4 Core Lenses",
    },
    {
      num: "02",
      title: "Academically validated.",
      subtitle: "Developed with PhD academicians.",
      description:
        "Built on verified behavioral psychology and cognitive science, giving you clear, reliable, and trustworthy insights.",
      icon: BookOpenCheck,
      color: "text-[#0284C7]",
      bg: "bg-gradient-to-br from-[#F0F9FF] to-white",
      border: "border-[#BAE6FD]",
      badge: "Scientific Rigor",
    },
    {
      num: "03",
      title: "Leadership-led.",
      subtitle: "Designed by top corporate & HR leaders.",
      description:
        "Crafted by executive mentors who know firsthand what top employers, modern founders, and venture leaders actually look for.",
      icon: Building2,
      color: "text-[#6366F1]",
      bg: "bg-gradient-to-br from-[#F5F7FF] to-white",
      border: "border-[#E0E7FE]",
      badge: "Executive Insight",
    },
    {
      num: "04",
      title: "Beyond \"what to study.\"",
      subtitle: "A practical 5-year roadmap.",
      description:
        "We don't just name a degree. You get an actionable multi-year roadmap with skill milestones, projects, and mentorship.",
      icon: Milestone,
      color: "text-[#059669]",
      bg: "bg-gradient-to-br from-[#ECFDF5] to-white",
      border: "border-[#A7F3D0]",
      badge: "5-Year Trajectory",
    },
  ];

  return (
    <section className="py-16 sm:py-24 bg-white border-y border-[#E2E8F0] relative overflow-hidden" id="why-vantage">
      <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 max-w-7xl mx-auto">
        
        {/* Section Top Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 sm:mb-16">
          <div className="max-w-2xl">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#0F172A] tracking-tight leading-tight">
              Raising leaders, <br className="hidden sm:inline" />
              <span className="text-[#FF6B6B]">not just employees.</span>
            </h2>
            <p className="text-sm sm:text-base text-[#475569] font-semibold mt-3 leading-relaxed">
              Designed from the boardroom down and validated by academic research to provide serious, credible clarity.
            </p>
          </div>

          <Link
            href="/packages"
            className="self-start lg:self-auto inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0F172A] hover:bg-black text-white text-xs sm:text-sm font-extrabold shadow-sm hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            <span>Explore Packages</span>
            <ArrowRight className="w-4 h-4 text-white" />
          </Link>
        </div>

        {/* 4 Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {pillars.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.num}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: idx * 0.1 }}
                className="bg-[#FBFBF9] border border-[#CBD5E1] rounded-2xl p-6 sm:p-7 flex flex-col justify-between hover:bg-white hover:border-[#FF6B6B]/60 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group"
              >
                <div>
                  {/* Top Bar with Number & Icon */}
                  <div className="flex items-center justify-between mb-5">
                    <div className={`w-12 h-12 rounded-2xl ${item.bg} ${item.border} border ${item.color} flex items-center justify-center shadow-2xs group-hover:scale-105 group-hover:shadow-xs transition-all duration-300`}>
                      <Icon className="w-5 h-5 stroke-[1.75]" />
                    </div>
                    <span className="text-[11px] font-mono font-bold tracking-widest text-[#475569] bg-white border border-[#E2E8F0] px-2.5 py-1 rounded-md shadow-2xs">
                      {item.num}
                    </span>
                  </div>

                  <h3 className="text-xl font-black text-[#0F172A] tracking-tight leading-snug mb-1">
                    {item.title}
                  </h3>
                  <div className="text-xs font-bold text-[#FF6B6B] uppercase tracking-wider mb-3">
                    {item.subtitle}
                  </div>
                  <p className="text-xs sm:text-sm text-[#475569] font-medium leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#E2E8F0] flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#64748B]">
                    {item.badge}
                  </span>
                  <span className="text-xs font-bold text-[#0F172A] group-hover:text-[#FF6B6B] transition-colors">
                    Core Vantage Standard
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
