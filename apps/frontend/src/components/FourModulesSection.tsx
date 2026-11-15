"use client";

import { Flame, Fingerprint, Gauge, Award, FileText, CheckCircle2, ArrowRight, Layers } from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";
import StartAssessmentButton from "./StartAssessmentButton";

export default function FourModulesSection() {
  const modules = [
    {
      num: "01",
      name: "Spark",
      tagline: "What Energises You",
      description:
        "Identifies the subjects, activities and fields that genuinely excite the student, so choices come from real interest and not from trends or pressure.",
      icon: Flame,
      color: "text-[#FF6B6B]",
      bg: "bg-gradient-to-br from-[#FFF5F2] to-white",
      border: "border-[#FED7CC]",
      focus: ["Vocational Interests", "Intrinsic Motivators", "Substantive Curiosity"],
    },
    {
      num: "02",
      name: "Wiring",
      tagline: "How You Naturally Operate",
      description:
        "Explores personality, temperament and working style: how the student thinks, reacts, decides and relates to others, and which environments bring out their best.",
      icon: Fingerprint,
      color: "text-[#6366F1]",
      bg: "bg-gradient-to-br from-[#F5F7FF] to-white",
      border: "border-[#E0E7FE]",
      focus: ["Big Five Trait Calibrations", "Collaboration Dynamics", "Stress Tolerance"],
    },
    {
      num: "03",
      name: "Horsepower",
      tagline: "What You're Naturally Good At",
      description:
        "Measures cognitive aptitude across reasoning, numerical, verbal and spatial abilities, showing natural strengths and learning potential.",
      icon: Gauge,
      color: "text-[#0284C7]",
      bg: "bg-gradient-to-br from-[#F0F9FF] to-white",
      border: "border-[#BAE6FD]",
      focus: ["Analytical Deduction", "Numerical Reasoning", "Spatial & Verbal Precision"],
    },
    {
      num: "04",
      name: "Edge",
      tagline: "What You Can Build On",
      description:
        "Looks at the leadership and entrepreneurial competencies that set people apart: initiative, decision-making, influence, resilience, creativity, commercial thinking and learning agility.",
      icon: Award,
      color: "text-[#D97706]",
      bg: "bg-gradient-to-br from-[#FFFBEB] to-white",
      border: "border-[#FDE68A]",
      focus: ["Situational Judgment Scenarios", "Commercial Acumen", "Resilient Execution"],
    },
  ];

  const blueprintOutputs = [
    {
      title: "Leader's Lens",
      summary: "How the student shows up today as a leader and innovator.",
      detail: "Identifies primary behavioral instincts, problem-solving reflexes, and where their natural leadership presence emerges.",
    },
    {
      title: "Pathway Fit",
      summary: "Suitability across Venture / Family Business / Professional / Hybrid.",
      detail: "Quantifies affinity against four major real-world trajectories to provide grounded, bias-free direction.",
    },
    {
      title: "Gap-to-Ready Meter",
      summary: "Where the student stands today against what each pathway demands.",
      detail: "Benchmarks current maturity and highlights clear, actionable skill-building frontiers without ever applying rigid labels.",
    },
  ];

  return (
    <section className="py-16 sm:py-24 bg-white border-y border-[#E2E8F0] relative overflow-hidden" id="modules">
      <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 max-w-7xl mx-auto">
        
        {/* Section Top Header */}
        <div className="text-center max-w-3xl mx-auto mb-14 sm:mb-18">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFF2EE] border border-[#FED7CC] text-[11px] font-black uppercase tracking-wider text-[#FF6B6B] mb-3">
            <Layers className="w-3.5 h-3.5" />
            <span>The 4 Modules</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#0F172A] tracking-tight leading-tight">
            One assessment. <br className="hidden sm:inline" />
            <span className="text-[#FF6B6B]">Four lenses on potential.</span>
          </h2>
          <p className="text-sm sm:text-base text-[#475569] font-semibold mt-3 max-w-2xl mx-auto leading-relaxed">
            Together, the four lenses give a complete picture that no single test can.
          </p>
        </div>

        {/* The 4 Modules Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16 sm:mb-20">
          {modules.map((mod, idx) => {
            const Icon = mod.icon;
            return (
              <motion.div
                key={mod.name}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: idx * 0.1 }}
                className="bg-[#FBFBF9] border border-[#CBD5E1] rounded-2xl p-6 sm:p-7 flex flex-col justify-between hover:bg-white hover:border-[#FF6B6B]/60 hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 group"
              >
                <div>
                  {/* Top Bar with Number & Icon */}
                  <div className="flex items-center justify-between mb-5">
                    <div className={`w-12 h-12 rounded-2xl ${mod.bg} ${mod.border} border ${mod.color} flex items-center justify-center shadow-2xs group-hover:scale-105 group-hover:shadow-xs transition-all duration-300`}>
                      <Icon className="w-5 h-5 stroke-[1.75]" />
                    </div>
                    <span className="text-[11px] font-mono font-bold tracking-widest text-[#475569] uppercase bg-white border border-[#E2E8F0] px-2.5 py-1 rounded-md shadow-2xs">
                      MODULE {mod.num}
                    </span>
                  </div>

                  <h3 className="text-2xl font-black text-[#0F172A] tracking-tight mb-1">
                    {mod.name}
                  </h3>
                  <div className="text-xs font-bold text-[#FF6B6B] uppercase tracking-wider mb-3">
                    {mod.tagline}
                  </div>
                  <p className="text-xs sm:text-sm text-[#475569] font-medium leading-relaxed mb-6">
                    {mod.description}
                  </p>

                  <div className="space-y-1.5 pt-3 border-t border-[#E2E8F0]">
                    {mod.focus.map((item) => (
                      <div key={item} className="flex items-center gap-2 text-xs font-semibold text-[#334155]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0F172A]" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-[#E2E8F0] flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#64748B]">
                    Calibrated Matrix
                  </span>
                  <span className="text-xs font-extrabold text-[#0F172A] group-hover:text-[#FF6B6B] transition-colors">
                    Lens {mod.num} of 04
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Blueprint Deliverable Highlight */}
        <div className="bg-[#0F172A] text-white rounded-3xl p-8 sm:p-12 relative overflow-hidden shadow-2xl">
          <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 bg-[#FF6B6B]/20 rounded-full blur-3xl pointer-events-none" />
          
          <div className="relative z-10 max-w-4xl">
            <span className="text-xs font-mono font-black uppercase tracking-widest text-[#FF6B6B] block mb-2">
              The Tangible Output
            </span>
            <h3 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight mb-3">
              Certified Leadership Blueprint Deliverable
            </h3>
            <p className="text-sm sm:text-base text-slate-300 font-medium leading-relaxed mb-8 max-w-2xl">
              A comprehensive multidimensional evaluation report detailing cognitive horsepower, behavioral wiring, intrinsic spark, and competitive execution edge.
            </p>

            {/* 3 Pillars Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
              {blueprintOutputs.map((out) => (
                <div key={out.title} className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-sm space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#FF6B6B]" />
                    <h4 className="text-base font-bold text-white">{out.title}</h4>
                  </div>
                  <p className="text-xs font-semibold text-slate-300 leading-snug">{out.summary}</p>
                  <p className="text-xs text-slate-400 leading-relaxed pt-1">{out.detail}</p>
                </div>
              ))}
            </div>

            {/* Bottom CTA Row */}
            <div className="mt-10 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-3 text-xs sm:text-sm text-slate-300 font-semibold">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>Certified Alderwood Standard • Calibrated for Class 8–12 &amp; Early Undergrad</span>
              </div>

              <div className="flex items-center gap-4 w-full sm:w-auto">
                <Link
                  href="/packages"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#FF6B6B] hover:bg-[#F95858] text-white text-xs sm:text-sm font-extrabold shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer"
                >
                  <span>Explore Packages</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
