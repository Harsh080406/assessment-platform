"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import {
  Menu,
  Search,
  X,
  User,
  Shield,
  ChevronDown,
  Loader2,
  Compass,
  Users,
  FileCheck,
  Layers,
  ArrowRight,
} from "lucide-react";
import SignOutButton from "@/components/SignOutButton";
import AdminNotificationBell from "./AdminNotificationBell";
import {
  searchAdminConsoleAction,
  type AdminSearchResultItem,
} from "@/app/actions/admin";

interface AdminHeaderProps {
  adminName?: string;
  adminEmail?: string;
  adminInitials?: string;
  avatarUrl?: string | null;
  onMenuToggle?: () => void;
}

// Map pathname to readable page title for mobile top bar
const PAGE_TITLES: Record<string, string> = {
  "/console": "Overview",
  "/console/reports": "Report Approvals",
  "/console/sla": "SLA Monitoring",
  "/console/users": "User Governance",
  "/console/staff": "Staff & Workload",
  "/console/assessments": "Assessments",
  "/console/notifications": "Email Templates",
  "/console/audit-logs": "Audit Trail",
  "/console/security": "Security Center",
  "/console/settings": "System Settings",
};

const CONSOLE_SECTIONS = [
  { label: "Overview", subtitle: "Executive operations dashboard", href: "/console" },
  { label: "Report approvals", subtitle: "Inspect & publish candidate PDFs", href: "/console/reports" },
  { label: "SLA monitoring", subtitle: "Turnaround times & overdue cases", href: "/console/sla" },
  { label: "User governance", subtitle: "Candidate accounts & access", href: "/console/users" },
  { label: "Staff & workload", subtitle: "Evaluators, permissions & caseload", href: "/console/staff" },
  { label: "Assessments", subtitle: "Modules & question versioning", href: "/console/assessments" },
  { label: "Email templates", subtitle: "Notification subjects & copy", href: "/console/notifications" },
  { label: "Audit trail", subtitle: "Cryptographic security & event logs", href: "/console/audit-logs" },
  { label: "Security center", subtitle: "MFA posture & session revocation", href: "/console/security" },
  { label: "System settings", subtitle: "Platform SLA & operational config", href: "/console/settings" },
];

type AdminSearchEntry =
  | { kind: "SECTION"; label: string; subtitle: string; href: string }
  | { kind: "RECORD"; item: AdminSearchResultItem };

export default function AdminHeader({
  adminName = "Admin Governor",
  adminEmail = "admin@alderwoodvantage.com",
  adminInitials = "AG",
  avatarUrl,
  onMenuToggle,
}: AdminHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [records, setRecords] = useState<AdminSearchResultItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const requestSeqRef = useRef(0);

  const currentPageTitle =
    PAGE_TITLES[pathname] ||
    Object.entries(PAGE_TITLES).find(([route]) => pathname.startsWith(route))?.[1] ||
    "Admin Console";

  // Global "/" keyboard shortcut to focus search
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
        setUserMenuOpen(false);
        setMobileSearchOpen(false);
        setDropdownOpen(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Click outside to close menus
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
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
      setRecords([]);
      setIsSearching(false);
      return;
    }

    const seq = ++requestSeqRef.current;
    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await searchAdminConsoleAction(q);
        if (requestSeqRef.current !== seq) return;
        if (res.success && res.data) {
          setRecords(res.data.results);
        } else {
          setRecords([]);
        }
      } catch {
        if (requestSeqRef.current === seq) setRecords([]);
      } finally {
        if (requestSeqRef.current === seq) setIsSearching(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const matchingSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return CONSOLE_SECTIONS.filter(
      (s) => s.label.toLowerCase().includes(q) || s.subtitle.toLowerCase().includes(q)
    ).slice(0, 4);
  }, [searchQuery]);

  const flatResults: AdminSearchEntry[] = useMemo(() => {
    const list: AdminSearchEntry[] = [];
    for (const s of matchingSections) {
      list.push({ kind: "SECTION", ...s });
    }
    for (const r of records) {
      list.push({ kind: "RECORD", item: r });
    }
    return list;
  }, [matchingSections, records]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [searchQuery, flatResults.length]);

  const navigateTo = (href: string) => {
    setDropdownOpen(false);
    setMobileSearchOpen(false);
    setSearchFocused(false);
    router.push(href);
    window.dispatchEvent(new CustomEvent("console-search-select", { detail: { href } }));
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
        navigateTo(`/console/users?q=${encodeURIComponent(searchQuery.trim())}`);
      }
    }
  };

  const renderCategoryIcon = (category: AdminSearchResultItem["category"]) => {
    switch (category) {
      case "USER":
        return <Users className="w-3.5 h-3.5 text-[#4F46E5] shrink-0" />;
      case "REPORT":
        return <FileCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
      case "ASSESSMENT":
        return <Layers className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
    }
  };

  const renderDropdown = () => {
    const trimmed = searchQuery.trim();
    if (!dropdownOpen || trimmed.length === 0) return null;

    return (
      <div
        role="listbox"
        aria-label="Admin search results"
        className="absolute left-0 right-0 mt-1.5 bg-white rounded-xl border border-[#E2E8F0] shadow-xl overflow-hidden z-50 max-h-[70vh] overflow-y-auto"
      >
        {isSearching && (
          <div className="px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#64748B] border-b border-[#F1F5F9]">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4F46E5]" />
            <span>Searching users, reports, and assessments...</span>
          </div>
        )}

        {matchingSections.length > 0 && (
          <div className="py-1.5">
            <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Console Sections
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
                    isSelected ? "bg-[#EEF2FF]" : "hover:bg-[#F8FAFC]"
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

        {records.length > 0 && (
          <div className="py-1.5 border-t border-[#F1F5F9]">
            <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Matching Records
            </div>
            {records.map((rec, i) => {
              const entryIdx = matchingSections.length + i;
              const isSelected = activeIndex === entryIdx;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => navigateTo(rec.href)}
                  className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected ? "bg-[#EEF2FF]" : "hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {renderCategoryIcon(rec.category)}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0F172A] truncate">{rec.title}</div>
                      <div className="text-[11px] text-[#64748B] truncate">{rec.subtitle}</div>
                    </div>
                  </div>
                  {rec.badge && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 shrink-0">
                      {rec.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {!isSearching && trimmed.length >= 2 && flatResults.length === 0 && (
          <div className="px-4 py-5 text-center text-xs text-[#64748B]">
            No matching sections, users, reports, or assessments for &quot;{trimmed}&quot;.
          </div>
        )}

        {trimmed.length === 1 && matchingSections.length === 0 && (
          <div className="px-4 py-3 text-xs text-[#64748B]">
            Type at least 2 characters to search users, reports, and assessments.
          </div>
        )}

        {trimmed.length >= 2 && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => navigateTo(`/console/users?q=${encodeURIComponent(trimmed)}`)}
            className="w-full px-3.5 py-2 bg-[#F8FAFC] hover:bg-slate-100 border-t border-[#E2E8F0] text-[11px] font-semibold text-[#4F46E5] flex items-center justify-between cursor-pointer"
          >
            <span>Search User Governance for &quot;{trimmed}&quot;</span>
            <span className="text-[10px] font-mono text-[#64748B]">Enter ↵</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 w-full flex items-center justify-between gap-3">
      {/* Mobile Search Overlay */}
      {mobileSearchOpen ? (
        <div
          ref={searchContainerRef}
          className="relative flex items-center gap-2 w-full animate-in fade-in-0 duration-150 sm:hidden"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
            <input
              ref={mobileSearchInputRef}
              id="admin-mobile-search"
              name="search"
              type="search"
              autoComplete="off"
              aria-label="Search resources, users, reports"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setDropdownOpen(true);
              }}
              onFocus={() => setDropdownOpen(true)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search resources, users, reports..."
              suppressHydrationWarning
              className="w-full pl-9 pr-8 py-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-indigo-500"
              autoFocus
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-2.5 text-[#94A3B8] hover:text-[#0F172A]"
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
          {/* Left: Mobile Menu Toggle & Title / Search */}
          <div className="flex items-center gap-3 flex-1 min-w-0 max-w-xl">
            {/* Mobile Hamburger Toggle */}
            <button
              type="button"
              onClick={onMenuToggle}
              className="lg:hidden p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors shrink-0"
              aria-label="Open Navigation Drawer"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Mobile Title View */}
            <div className="lg:hidden flex items-center gap-2 min-w-0">
              <Link href="/console" className="shrink-0">
                <Image
                  src="/AlderwoodVANTAGE.svg"
                  alt="Alderwood Vantage Logo"
                  width={24}
                  height={20}
                  className="h-5 w-auto object-contain"
                />
              </Link>
              <h1 className="text-sm font-bold text-[#0F172A] truncate">
                {currentPageTitle}
              </h1>
            </div>

            {/* Desktop Search Bar with "/" hint */}
            <div ref={searchContainerRef} className="relative w-full hidden sm:block max-w-md">
              <input
                ref={searchInputRef}
                id="admin-desktop-search"
                name="search"
                type="search"
                autoComplete="off"
                aria-label="Search resources, users, reports"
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
                placeholder="Search resources, users, reports..."
                suppressHydrationWarning
                className="w-full pl-9 pr-14 py-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-2.5" />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setRecords([]);
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2.5 top-2 p-0.5 text-[#94A3B8] hover:text-[#0F172A] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd
                  className={`absolute right-2.5 top-2 px-1.5 py-0.5 text-[10px] font-semibold text-[#94A3B8] bg-white border border-[#E2E8F0] rounded shadow-2xs pointer-events-none transition-opacity ${
                    searchFocused ? "opacity-0" : "opacity-100"
                  }`}
                >
                  /
                </kbd>
              )}
              {renderDropdown()}
            </div>
          </div>

          {/* Right: Search (mobile trigger), Quiet Admin Pill, Bell, and User Menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Mobile Search Button */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              className="sm:hidden p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
              aria-label="Open search"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Quiet Outlined Neutral Label */}
            <div className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#475569]">
              <Shield className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Admin</span>
            </div>

            {/* Notification Bell Dropdown */}
            <AdminNotificationBell />

            {/* ONE User Menu (Dropdown) */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                suppressHydrationWarning
                className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-[#F1F5F9] transition-colors group cursor-pointer"
                aria-expanded={userMenuOpen}
                aria-haspopup="true"
                aria-label="User profile menu"
              >
                <div className="relative w-8 h-8 rounded-full bg-[#0F172A] text-white font-bold text-xs flex items-center justify-center overflow-hidden border border-[#E2E8F0]">
                  {avatarUrl ? (
                    <Image
                      src={avatarUrl}
                      alt={adminName}
                      fill
                      sizes="32px"
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <span>{adminInitials}</span>
                  )}
                </div>

                <div className="hidden sm:flex flex-col text-left leading-tight">
                  <span className="text-xs font-bold text-[#0F172A] truncate max-w-[120px]">
                    {adminName}
                  </span>
                  <span className="text-[10px] text-[#64748B]">Admin</span>
                </div>

                <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8] hidden sm:block group-hover:text-[#0F172A] transition-colors" />
              </button>

              {/* Profile Dropdown Menu */}
              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-[#E2E8F0] shadow-lg py-1.5 z-50 animate-in fade-in-0 duration-150">
                  <div className="px-3.5 py-2.5 border-b border-[#F1F5F9]">
                    <div className="text-xs font-bold text-[#0F172A] truncate">
                      {adminName}
                    </div>
                    <div className="text-[11px] text-[#64748B] font-mono truncate">
                      {adminEmail}
                    </div>
                    <div className="mt-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569]">
                      Role: Admin
                    </div>
                  </div>

                  <div className="py-1">
                    <Link
                      href="/console/settings"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
                    >
                      <User className="w-3.5 h-3.5" />
                      <span>Console Settings</span>
                    </Link>
                  </div>

                  <div className="pt-1 border-t border-[#F1F5F9] px-2">
                    <SignOutButton className="w-full py-1.5 px-2.5 text-xs text-red-600 hover:bg-red-50 hover:text-red-700 rounded-lg justify-start" />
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
