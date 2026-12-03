"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Menu,
  Search,
  Settings,
  ChevronDown,
  PanelLeftOpen,
  X,
  Loader2,
  UserCheck,
  ArrowRight,
  Compass,
} from "lucide-react";
import StaffNotificationDropdown from "./StaffNotificationDropdown";
import SignOutButton from "@/components/SignOutButton";
import {
  searchStaffPortalAction,
  type StaffSearchSubmissionResult,
} from "@/app/actions/staff";

interface StaffHeaderProps {
  staffName?: string;
  staffEmail?: string;
  staffInitials?: string;
  avatarUrl?: string | null;
  role?: string;
  onMenuToggle?: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

const STAFF_SECTIONS = [
  { label: "Live Queue", subtitle: "All candidate submissions", href: "/portal" },
  { label: "Under Review", subtitle: "Active evaluations in progress", href: "/portal/under-review" },
  { label: "Responses & Reports", subtitle: "Evaluate responses & upload PDFs", href: "/portal/review" },
  { label: "Needs Revision", subtitle: "Reports returned by Admin", href: "/portal/needs-revision" },
  { label: "Pending Signoff", subtitle: "Awaiting administrative approval", href: "/portal?status=PENDING_APPROVAL" },
  { label: "Published Reports", subtitle: "Delivered candidate reports", href: "/portal/published" },
  { label: "Workstation Settings", subtitle: "Availability & evaluator profile", href: "/portal/settings" },
];

type SearchEntry =
  | { kind: "SECTION"; label: string; subtitle: string; href: string }
  | { kind: "SUBMISSION"; item: StaffSearchSubmissionResult };

export default function StaffHeader({
  staffName = "Staff Evaluator",
  staffEmail = "staff@alderwoodvantage.com",
  staffInitials = "SE",
  avatarUrl,
  role = "STAFF",
  onMenuToggle,
  isCollapsed = false,
  onToggleCollapse,
}: StaffHeaderProps) {
  const router = useRouter();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [submissions, setSubmissions] = useState<StaffSearchSubmissionResult[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const requestSeqRef = useRef(0);

  // Global keyboard shortcut '/' to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        e.key === "/" &&
        target &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) &&
        !target.isContentEditable
      ) {
        e.preventDefault();
        if (window.innerWidth < 640) {
          setMobileSearchOpen(true);
        } else {
          searchInputRef.current?.focus();
        }
      }
      if (e.key === "Escape") {
        setDropdownOpen(false);
        setUserMenuOpen(false);
        setMobileSearchOpen(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced live DB search
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      requestSeqRef.current++;
      setSubmissions([]);
      setIsSearching(false);
      return;
    }

    const seq = ++requestSeqRef.current;
    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await searchStaffPortalAction(q);
        if (requestSeqRef.current !== seq) return;
        if (res.success && res.data) {
          setSubmissions(res.data.submissions);
        } else {
          setSubmissions([]);
        }
      } catch {
        if (requestSeqRef.current === seq) setSubmissions([]);
      } finally {
        if (requestSeqRef.current === seq) setIsSearching(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const matchingSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return STAFF_SECTIONS.filter(
      (s) => s.label.toLowerCase().includes(q) || s.subtitle.toLowerCase().includes(q)
    ).slice(0, 4);
  }, [searchQuery]);

  const flatResults: SearchEntry[] = useMemo(() => {
    const entries: SearchEntry[] = [];
    for (const s of matchingSections) {
      entries.push({ kind: "SECTION", ...s });
    }
    for (const item of submissions) {
      entries.push({ kind: "SUBMISSION", item });
    }
    return entries;
  }, [matchingSections, submissions]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [searchQuery, flatResults.length]);

  const navigateTo = (href: string) => {
    setDropdownOpen(false);
    setMobileSearchOpen(false);
    setSearchFocused(false);
    router.push(href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!dropdownOpen) setDropdownOpen(true);
      setActiveIndex((prev) => (flatResults.length === 0 ? -1 : (prev + 1) % flatResults.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        flatResults.length === 0 ? -1 : prev <= 0 ? flatResults.length - 1 : prev - 1
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && flatResults[activeIndex]) {
        const chosen = flatResults[activeIndex];
        navigateTo(chosen.kind === "SECTION" ? chosen.href : chosen.item.href);
      } else if (searchQuery.trim().length > 0) {
        navigateTo(`/portal?q=${encodeURIComponent(searchQuery.trim())}`);
      }
    }
  };

  const renderDropdown = () => {
    const trimmed = searchQuery.trim();
    if (!dropdownOpen || trimmed.length === 0) return null;

    return (
      <div
        role="listbox"
        aria-label="Search results"
        className="absolute left-0 right-0 mt-1.5 bg-white rounded-xl border border-[#E2E8F0] shadow-xl overflow-hidden z-50 max-h-[70vh] overflow-y-auto"
      >
        {isSearching && (
          <div className="px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#64748B] border-b border-[#F1F5F9]">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4F46E5]" />
            <span>Searching submissions...</span>
          </div>
        )}

        {matchingSections.length > 0 && (
          <div className="py-1.5">
            <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Portal Sections
            </div>
            {matchingSections.map((sec, idx) => {
              const isSelected = activeIndex === idx;
              return (
                <button
                  key={sec.href}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => navigateTo(sec.href)}
                  className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected ? "bg-[#EEF2FF] text-[#0F172A]" : "hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Compass className="w-3.5 h-3.5 text-[#4F46E5] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0F172A] truncate">{sec.label}</div>
                      <div className="text-[11px] text-[#64748B] truncate">{sec.subtitle}</div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                </button>
              );
            })}
          </div>
        )}

        {submissions.length > 0 && (
          <div className="py-1.5 border-t border-[#F1F5F9]">
            <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Candidate Submissions
            </div>
            {submissions.map((sub, i) => {
              const entryIdx = matchingSections.length + i;
              const isSelected = activeIndex === entryIdx;
              return (
                <button
                  key={sub.attemptId}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => navigateTo(sub.href)}
                  className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected ? "bg-[#EEF2FF]" : "hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserCheck className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0F172A] truncate">
                        {sub.candidateName}
                      </div>
                      <div className="text-[11px] text-[#64748B] truncate">
                        {sub.schoolGrade} • {sub.assessmentTitle}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 shrink-0">
                    {sub.status.replace(/_/g, " ")}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {!isSearching && trimmed.length >= 2 && flatResults.length === 0 && (
          <div className="px-4 py-5 text-center text-xs text-[#64748B]">
            No matching candidates, schools, or sections for &quot;{trimmed}&quot;.
          </div>
        )}

        {trimmed.length === 1 && matchingSections.length === 0 && (
          <div className="px-4 py-3 text-xs text-[#64748B]">
            Type at least 2 characters to search candidates, schools, or assessments.
          </div>
        )}

        {trimmed.length >= 2 && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => navigateTo(`/portal?q=${encodeURIComponent(trimmed)}`)}
            className="w-full px-3.5 py-2 bg-[#F8FAFC] hover:bg-slate-100 border-t border-[#E2E8F0] text-[11px] font-semibold text-[#4F46E5] flex items-center justify-between cursor-pointer"
          >
            <span>Filter Live Queue by &quot;{trimmed}&quot;</span>
            <span className="text-[10px] font-mono text-[#64748B]">Enter ↵</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 h-14 sm:h-16 w-full flex items-center justify-between gap-3 sm:gap-4 shrink-0">
      {mobileSearchOpen ? (
        <div
          ref={searchContainerRef}
          className="relative flex items-center gap-2 w-full sm:hidden"
        >
          <div className="relative flex-1">
            <input
              ref={mobileSearchInputRef}
              id="staff-mobile-search"
              name="search"
              type="search"
              autoComplete="off"
              autoFocus
              aria-label="Search candidate, school, or assessment"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setDropdownOpen(true);
              }}
              onFocus={() => setDropdownOpen(true)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search candidate, school, or assessment..."
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5]"
            />
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A]"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {renderDropdown()}
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen(false);
              setDropdownOpen(false);
            }}
            className="p-2 text-[#64748B] hover:text-[#0F172A]"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <>
          {/* Left: Mobile Menu, Collapse Toggle & Command Search */}
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-lg">
            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={onMenuToggle}
              className="md:hidden p-2 rounded-xl text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer shrink-0"
              aria-label="Open Navigation Drawer"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Desktop Collapse Toggle in Top Bar if collapsed */}
            {isCollapsed && onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="hidden md:flex p-2 rounded-xl text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer shrink-0"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            {/* Mobile Brand Logo */}
            <Link
              href="/portal"
              className="md:hidden flex items-center gap-2 shrink-0 min-w-0"
              title="Alderwood Vantage - Staff Portal"
            >
              <Image
                src="/AlderwoodVANTAGE.svg"
                alt="Alderwood Vantage Logo"
                width={34}
                height={28}
                draggable={false}
                className="h-7 w-auto object-contain shrink-0"
              />
              <span className="font-[family-name:var(--font-plus-jakarta-sans)] text-sm font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
                Alderwood <span className="text-[#FF6B6B]">Vantage</span>
              </span>
            </Link>

            {/* Command Search Bar (Desktop / Tablet) */}
            <div ref={searchContainerRef} className="relative w-full hidden sm:block">
              <input
                ref={searchInputRef}
                id="staff-search-input"
                name="search"
                type="search"
                autoComplete="off"
                aria-label="Search candidate, school, or assessment"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setDropdownOpen(true);
                }}
                onFocus={() => {
                  setSearchFocused(true);
                  if (searchQuery.trim().length > 0) setDropdownOpen(true);
                }}
                onBlur={() => setSearchFocused(false)}
                onKeyDown={handleInputKeyDown}
                placeholder="Search candidate, school, or assessment..."
                className="w-full pl-9 pr-14 py-1.5 sm:py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all"
              />
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSubmissions([]);
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-[#94A3B8] hover:text-[#0F172A] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded text-[10px] font-mono text-[#94A3B8] border border-[#E2E8F0] bg-white transition-opacity pointer-events-none ${
                    searchFocused ? "opacity-0" : "opacity-100"
                  }`}
                  title="Press / to focus search"
                >
                  /
                </kbd>
              )}
              {renderDropdown()}
            </div>
          </div>

          {/* Right: Mobile Search Trigger, Notifications & Single User Menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              className="sm:hidden p-2 rounded-xl text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              aria-label="Open search"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Notifications Dropdown */}
            <StaffNotificationDropdown />

            {/* Single User Account Popover */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                aria-haspopup="true"
                className="flex items-center gap-2 p-1 sm:p-1.5 rounded-xl hover:bg-[#F1F5F9] transition-colors cursor-pointer group"
              >
                <div className="relative w-8 h-8 rounded-full bg-[#0F172A] text-white font-bold text-xs flex items-center justify-center overflow-hidden ring-1 ring-transparent group-hover:ring-[#4F46E5] transition-all shadow-2xs shrink-0">
                  {avatarUrl ? (
                    <Image
                      src={avatarUrl}
                      alt={staffName}
                      fill
                      sizes="32px"
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <span>{staffInitials}</span>
                  )}
                </div>

                <div className="hidden md:block text-left max-w-[130px]">
                  <div className="text-xs font-semibold text-[#0F172A] leading-tight truncate">
                    {staffName}
                  </div>
                  <div className="text-[11px] text-[#64748B] truncate">
                    {role}
                  </div>
                </div>

                <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8] hidden sm:block group-hover:text-[#0F172A] transition-colors" />
              </button>

              {/* User Menu Dropdown */}
              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-[#E2E8F0] shadow-lg py-2 z-50 animate-in fade-in-0 zoom-in-95 duration-150">
                  <div className="px-4 py-2.5 border-b border-[#F1F5F9]">
                    <div className="text-xs font-bold text-[#0F172A] truncate">
                      {staffName}
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                      {staffEmail}
                    </div>
                    <div className="mt-1.5">
                      <span className="inline-block text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        {role} Evaluator
                      </span>
                    </div>
                  </div>

                  <div className="py-1">
                    <Link
                      href="/portal/settings"
                      onClick={() => setUserMenuOpen(false)}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors"
                    >
                      <Settings className="w-4 h-4 text-[#64748B]" />
                      <span>Workstation Settings</span>
                    </Link>
                  </div>

                  <div className="pt-1 border-t border-[#F1F5F9] px-2">
                    <SignOutButton
                      showLabel={true}
                      className="w-full justify-start px-2 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </header>
  );
}
