"use client";

import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  Scale,
  TrendingUp,
  Building2,
  BookOpenCheck,
  Compass,
  Telescope,
  Flag,
  Scan,
  ScrollText,
  MessagesSquare,
  ShieldCheck,
  HeartHandshake,
} from "lucide-react";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export default function AboutClient() {
  // Credibility Strip Items (from original Hero 3 cards)
  const credibilityItems = [
    {
      title: "Leadership practitioners",
      description:
        "Decades inside leading global enterprises assessing and shaping leadership talent.",
      icon: Building2,
    },
    {
      title: "Academically validated",
      description:
        "Evaluation matrices reviewed and endorsed by distinguished PhD academicians.",
      icon: BookOpenCheck,
    },
    {
      title: "Early clarity engine",
      description:
        "Equipping students and families with actionable direction years before high-stakes decisions.",
      icon: Compass,
    },
  ];

  // Our Distinct Approach (original 4 points)
  const approachPoints = [
    {
      number: "01",
      title: "Rigorous",
      description:
        "Assessment framework reviewed and validated by renowned academicians.",
    },
    {
      number: "02",
      title: "Leadership-led",
      description:
        "Built by professionals experienced in leadership assessment and development.",
    },
    {
      number: "03",
      title: "Personal",
      description:
        "Every report is explained in conversation, never just emailed.",
    },
    {
      number: "04",
      title: "Honest",
      description:
        "We show potential and gaps with equal clarity.",
    },
  ];

  // Mission Points (original 3 points)
  const missionPoints = [
    "To replace guesswork with rigorous, evidence-based insight",
    "To help students become future-ready for any path: entrepreneur, family business leader or professional",
    "To make serious, credible guidance accessible to schools, institutions and families",
  ];

  // How We Work (synthesized strictly from existing platform facts)
  const steps = [
    {
      step: "01",
      title: "Take the assessment",
      description:
        "Students complete four core modules: Spark, Wiring, Horsepower, and Edge in an engaging online format.",
      icon: Scan,
    },
    {
      step: "02",
      title: "Receive the Leadership Blueprint",
      description:
        "A multi-dimensional profile mapping behavioral traits, cognitive strengths, and leadership inclinations.",
      icon: ScrollText,
    },
    {
      step: "03",
      title: "One-on-one session with parents",
      description:
        "Talk through the report in a dedicated debrief with parents included to turn insights into actionable plans.",
      icon: MessagesSquare,
    },
  ];

  // Core Values (original 5 values with muted category labels above title)
  const values = [
    {
      badge: "Foundation",
      name: "Integrity",
      description:
        "Unwavering commitment to academic standards and ethical guidance.",
      icon: ShieldCheck,
      color: "text-[#FF6B6B]",
      bg: "bg-gradient-to-br from-[#FFF5F2] to-white",
      border: "border-[#FED7CC]",
    },
    {
      badge: "Focus",
      name: "Student-first",
      description:
        "Every metric and conversation exists solely to serve the young learner's growth.",
      icon: HeartHandshake,
      color: "text-[#6366F1]",
      bg: "bg-gradient-to-br from-[#F5F7FF] to-white",
      border: "border-[#E0E7FE]",
    },
    {
      badge: "Method",
      name: "Evidence over opinion",
      description:
        "Rooted in psychometric validation rather than arbitrary speculation.",
      icon: Scale,
      color: "text-[#0284C7]",
      bg: "bg-gradient-to-br from-[#F0F9FF] to-white",
      border: "border-[#BAE6FD]",
    },
    {
      badge: "Trust",
      name: "Confidentiality",
      description:
        "Zero third-party monetization or data sharing. Complete family privacy.",
      icon: Lock,
      color: "text-[#059669]",
      bg: "bg-gradient-to-br from-[#ECFDF5] to-white",
      border: "border-[#A7F3D0]",
    },
    {
      badge: "Trajectory",
      name: "Growth mindset",
      description:
        "Highlighting evolving potential and dynamic trajectories, never permanent limits.",
      icon: TrendingUp,
      color: "text-[#D97706]",
      bg: "bg-gradient-to-br from-[#FFFBEB] to-white",
      border: "border-[#FDE68A]",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF9] text-[#0F172A] font-[family-name:var(--font-inter)] selection:bg-[#FED7CC] selection:text-[#0F172A]">
      <Navbar />

      <main className="flex-1 pb-16 md:pb-0">
        {/* =========================================================
            1. HERO SECTION
        ========================================================= */}
        <section
          aria-labelledby="hero-heading"
          className="bg-[#FAFAF9] pt-12 sm:pt-16 pb-16 sm:pb-24 border-b border-[#E7E5E4]"
        >
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
            {/* Header Block */}
            <motion.div
              initial={{ opacity: 1, y: 0 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4 }}
              className="text-center max-w-[720px] mx-auto mb-12 sm:mb-16"
            >
              <h1
                id="hero-heading"
                className="text-4xl sm:text-5xl lg:text-[56px] font-bold text-[#0F172A] tracking-[-0.01em] leading-[1.12]"
              >
                Who we are
              </h1>
              <p className="mt-5 text-lg sm:text-xl text-[#475569] font-normal leading-relaxed max-w-[640px] mx-auto">
                We are leadership practitioners, academicians, and developmental strategists dedicated to replacing guesswork with serious, evidence-based insight for young minds.
              </p>
            </motion.div>

            {/* Credibility Strip */}
            <div className="bg-white rounded-2xl border border-[#E7E5E4] shadow-xs divide-y md:divide-y-0 md:divide-x divide-[#E7E5E4] grid grid-cols-1 md:grid-cols-3">
              {credibilityItems.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={idx}
                    className="p-6 sm:p-7 flex items-start gap-4 transition-colors hover:bg-[#FAFAF9] group"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FFF5F2] to-white border border-[#FED7CC] flex items-center justify-center shrink-0 text-[#FF6B6B] shadow-2xs group-hover:scale-105 group-hover:shadow-xs transition-all duration-300">
                      <Icon className="w-5 h-5 stroke-[1.75]" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#0F172A] tracking-[-0.01em]">
                        {item.title}
                      </h2>
                      <p className="mt-1 text-sm text-[#64748B] leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* =========================================================
            2. OUR STORY
        ========================================================= */}
        <section
          aria-labelledby="story-heading"
          className="bg-white py-16 sm:py-24 border-b border-[#E7E5E4]"
          id="our-story"
        >
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Column: Story narrative */}
              <div className="lg:col-span-6">
                <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#FF6B6B]">
                  Background and genesis
                </span>
                <h2
                  id="story-heading"
                  className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F172A] tracking-[-0.01em] mt-2 mb-6"
                >
                  Our story
                </h2>

                <div className="space-y-4 text-base sm:text-lg text-[#334155] leading-relaxed max-w-[60ch]">
                  <p>
                    We have spent our careers inside leading organisations, hiring, assessing and developing leaders. Again and again we saw the same thing: potential is often visible early, but rarely nurtured with intent.
                  </p>
                  <p>
                    Bright young people drifted into choices by default, while others with real leadership and entrepreneurial promise were never shown what they could become.
                  </p>
                  <p>
                    Alderwood Vantage was founded to change that, by giving students and families a clear, evidence-based view of potential, years before the stakes get high.
                  </p>
                </div>
              </div>

              {/* Right Column: Future Paths Image (Border-free, seamlessly blended, protected from drag/download) */}
              <div className="lg:col-span-6 flex justify-center lg:justify-end">
                <div
                  className="relative w-full max-w-[560px] select-none bg-transparent"
                  onContextMenu={(e) => e.preventDefault()}
                >
                  <Image
                    src="/future-paths.png"
                    alt="Future Paths - Alderwood Vantage"
                    width={1536}
                    height={1024}
                    priority
                    quality={100}
                    draggable={false}
                    className="w-full h-auto object-contain select-none pointer-events-none mix-blend-multiply"
                  />
                  {/* Transparent overlay shield to prevent drag-to-desktop and right-click download */}
                  <div
                    className="absolute inset-0 z-10 bg-transparent select-none"
                    aria-hidden="true"
                    onContextMenu={(e) => e.preventDefault()}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================
            3. OUR DISTINCT APPROACH
        ========================================================= */}
        <section
          aria-labelledby="approach-heading"
          className="bg-[#FAFAF9] py-16 sm:py-24 border-b border-[#E7E5E4]"
          id="distinct-approach"
        >
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
            {/* Standard Header Pattern */}
            <div className="text-center max-w-[560px] mx-auto mb-12 sm:mb-16">
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#FF6B6B]">
                Methodology
              </span>
              <h2
                id="approach-heading"
                className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F172A] tracking-[-0.01em] mt-2 mb-3"
              >
                Our distinct approach
              </h2>
              <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
                How we translate rigorous assessment into practical, lifelong student growth.
              </p>
            </div>

            {/* 4-Column Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {approachPoints.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl border border-[#E7E5E4] p-7 flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
                >
                  <div>
                    <span className="block text-sm font-bold text-[#FF6B6B] tracking-wider mb-3">
                      {item.number}
                    </span>
                    <h3 className="text-xl font-bold text-[#0F172A] tracking-[-0.01em] mb-2">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* =========================================================
            4. OUR PURPOSE
        ========================================================= */}
        <section
          aria-labelledby="purpose-heading"
          className="bg-white py-16 sm:py-24 border-b border-[#E7E5E4]"
          id="our-purpose"
        >
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
            {/* Standard Header Pattern */}
            <div className="text-center max-w-[560px] mx-auto mb-12 sm:mb-16">
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#FF6B6B]">
                Orientation and north star
              </span>
              <h2
                id="purpose-heading"
                className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F172A] tracking-[-0.01em] mt-2 mb-3"
              >
                Our purpose
              </h2>
              <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
                Empowering every young learner to discover their trajectory and prepare purposefully.
              </p>
            </div>

            {/* Two Equal-Height Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              {/* Vision Card */}
              <div className="bg-[#FAFAF9] rounded-2xl border border-[#E7E5E4] p-7 sm:p-9 flex flex-col justify-between hover:shadow-md transition-shadow group">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FFF5F2] to-white border border-[#FED7CC] flex items-center justify-center text-[#FF6B6B] mb-5 shadow-2xs group-hover:scale-105 transition-all">
                    <Telescope className="w-6 h-6 stroke-[1.75]" aria-hidden="true" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#FF6B6B]">
                    Vision
                  </span>
                  <h3 className="text-2xl sm:text-[28px] font-bold text-[#0F172A] tracking-[-0.01em] leading-snug mt-3 mb-4">
                    To be a partner in discovering and developing young leaders and innovators across the world.
                  </h3>
                  <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
                    Guiding students toward self-awareness, character, and enduring confidence.
                  </p>
                </div>
              </div>

              {/* Mission Card */}
              <div className="bg-[#FAFAF9] rounded-2xl border border-[#E7E5E4] p-7 sm:p-9 flex flex-col justify-between hover:shadow-md transition-shadow group">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FFF5F2] to-white border border-[#FED7CC] flex items-center justify-center text-[#FF6B6B] mb-5 shadow-2xs group-hover:scale-105 transition-all">
                    <Flag className="w-6 h-6 stroke-[1.75]" aria-hidden="true" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#FF6B6B]">
                    Mission
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-[-0.01em] mt-3 mb-5">
                    Our commitments to schools and families
                  </h3>
                  <ul className="space-y-4">
                    {missionPoints.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <CheckCircle2
                          className="w-5 h-5 text-[#FF6B6B] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span className="text-sm sm:text-base text-[#334155] font-medium leading-relaxed">
                          {point}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================
            5. HOW WE WORK (Built strictly from existing facts)
        ========================================================= */}
        <section
          aria-labelledby="how-it-works-heading"
          className="bg-[#FAFAF9] py-16 sm:py-24 border-b border-[#E7E5E4]"
          id="how-we-work"
        >
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
            {/* Standard Header Pattern */}
            <div className="text-center max-w-[560px] mx-auto mb-12 sm:mb-16">
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#FF6B6B]">
                Assessment journey
              </span>
              <h2
                id="how-it-works-heading"
                className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F172A] tracking-[-0.01em] mt-2 mb-3"
              >
                How we work
              </h2>
              <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
                A simple, three-step pathway designed for clarity, depth, and developmental action.
              </p>
            </div>

            {/* 3-Step Flow */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
              {steps.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl border border-[#E7E5E4] p-7 sm:p-8 flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 group"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-5">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FFF5F2] to-white border border-[#FED7CC] flex items-center justify-center text-[#FF6B6B] shadow-2xs group-hover:scale-105 group-hover:shadow-xs transition-all duration-300">
                          <Icon className="w-5 h-5 stroke-[1.75]" aria-hidden="true" />
                        </div>
                        <span className="text-[11px] font-mono font-bold tracking-widest text-[#475569] uppercase bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1 rounded-md shadow-2xs">
                          Step {item.step}
                        </span>
                      </div>
                      <h3 className="text-xl font-bold text-[#0F172A] tracking-[-0.01em] mb-2">
                        {item.title}
                      </h3>
                      <p className="text-sm text-[#475569] leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* =========================================================
            6. CORE VALUES
        ========================================================= */}
        <section
          aria-labelledby="values-heading"
          className="bg-white py-16 sm:py-24 border-b border-[#E7E5E4]"
          id="core-values"
        >
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
            {/* Standard Header Pattern */}
            <div className="text-center max-w-[560px] mx-auto mb-12 sm:mb-16">
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#FF6B6B]">
                Ethical pillars
              </span>
              <h2
                id="values-heading"
                className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F172A] tracking-[-0.01em] mt-2 mb-3"
              >
                Core values
              </h2>
              <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
                The five foundational principles governing our assessments, data governance, and guidance conversations.
              </p>
            </div>

            {/* 5 Values Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
              {values.map((val, idx) => {
                const Icon = val.icon;
                return (
                  <div
                    key={idx}
                    className="bg-[#FAFAF9] rounded-2xl border border-[#E7E5E4] p-6 flex flex-col justify-between hover:bg-white hover:shadow-md transition-all duration-200 group"
                  >
                    <div>
                      <div className={`w-11 h-11 rounded-2xl ${val.bg} ${val.border} border flex items-center justify-center ${val.color} mb-4 shadow-2xs group-hover:scale-105 group-hover:shadow-xs transition-all duration-300`}>
                        <Icon className="w-5 h-5 stroke-[1.75]" aria-hidden="true" />
                      </div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
                        {val.badge}
                      </span>
                      <h3 className="text-lg font-bold text-[#0F172A] tracking-[-0.01em] mb-2">
                        {val.name}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                        {val.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* =========================================================
            7. PRIVACY AND TRUST BAND
        ========================================================= */}
        <section
          aria-labelledby="trust-heading"
          className="py-16 sm:py-24 bg-[#FBFBF9] border-t border-[#E8E6DF] relative overflow-hidden"
          id="privacy"
        >
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
            <div className="bg-gradient-to-br from-white via-[#FCFCFA] to-[#FFF8F6] border border-[#E8E6DF] rounded-3xl p-8 sm:p-12 lg:p-16 shadow-xs relative overflow-hidden text-center">
              {/* Subtle Ambient Glow */}
              <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 bg-[#FF6B6B]/8 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

              <div className="relative z-10 max-w-[720px] mx-auto">
                {/* Trust Seal */}
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-white via-[#FFF8F6] to-[#FFF0EC] border-2 border-[#FED7CC] flex items-center justify-center text-[#FF6B6B] mx-auto mb-6 shadow-sm ring-4 ring-[#FF6B6B]/10">
                  <ShieldCheck className="w-7 h-7 stroke-[1.75]" aria-hidden="true" />
                </div>

                <h2
                  id="trust-heading"
                  className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#0F172A] tracking-tight"
                >
                  Privacy and trust guaranteed
                </h2>
                <p className="mt-3 text-base sm:text-lg text-[#475569] font-medium leading-relaxed max-w-[620px] mx-auto">
                  Student data is collected only with parental consent, kept confidential, and never shared without permission.
                </p>

                {/* 3 Explicit Promises */}
                <div className="mt-8 mb-10 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#E2E8F0] shadow-2xs text-[#0F172A] font-semibold text-xs sm:text-sm">
                    <CheckCircle2 className="w-4 h-4 text-[#FF6B6B] shrink-0" aria-hidden="true" />
                    <span>Parental consent required</span>
                  </div>
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#E2E8F0] shadow-2xs text-[#0F172A] font-semibold text-xs sm:text-sm">
                    <CheckCircle2 className="w-4 h-4 text-[#FF6B6B] shrink-0" aria-hidden="true" />
                    <span>Strictly confidential</span>
                  </div>
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#E2E8F0] shadow-2xs text-[#0F172A] font-semibold text-xs sm:text-sm">
                    <CheckCircle2 className="w-4 h-4 text-[#FF6B6B] shrink-0" aria-hidden="true" />
                    <span>Never shared without permission</span>
                  </div>
                </div>

                {/* CTAs */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <Link
                    href="/packages"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#FF6B6B] hover:bg-[#F95858] text-white text-sm sm:text-base font-bold shadow-xs hover:shadow-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B6B] focus-visible:ring-offset-2"
                  >
                    <span>Explore packages</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/privacy"
                    className="text-sm font-semibold text-[#64748B] hover:text-[#0F172A] underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B6B] rounded-sm py-2 px-3"
                  >
                    Privacy and parental consent
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* =========================================================
          9. MOBILE STICKY BOTTOM BAR (Mobile only, md:hidden)
      ========================================================= */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E7E5E4] p-3 md:hidden shadow-lg">
        <Link
          href="/packages"
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#FF6B6B] hover:bg-[#F95858] text-white text-sm font-bold shadow-xs active:scale-[0.99] transition-all"
        >
          <span>Explore packages</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>

      <Footer />
    </div>
  );
}
