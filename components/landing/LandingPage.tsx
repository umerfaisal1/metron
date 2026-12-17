"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MotionConfig, motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Calculator,
  Check,
  Database,
  FileSpreadsheet,
  Menu,
  Sparkles,
  Table2,
  X,
} from "lucide-react";
import GlowHorizonFM from "@/components/ui/glow-horizon";

const MetronMark = () => (
  <svg
    width="28"
    height="28"
    viewBox="0 0 36 36"
    fill="none"
    aria-hidden="true"
    className="shrink-0"
  >
    <rect width="36" height="36" rx="9" fill="#DDF7EA" />
    <path d="M14 4V32" stroke="#20B26B" strokeWidth="2.5" />
    <path d="M4 14H32" stroke="#20B26B" strokeWidth="2.5" />
    <path d="M4 24H32" stroke="#20B26B" strokeWidth="2.5" />
    <path d="M7 32V28L12 24V32H7Z" fill="#0D361C" />
    <path d="M14 32V20L21 15V32H14Z" fill="#0D361C" />
    <path d="M23 32V12L29 8V32H23Z" fill="#0D361C" />
  </svg>
);

interface ScenarioRow {
  category: string;
  detail: string;
  budget: number;
  actual: number;
  formula: string;
  cellRef: string;
}

interface ScenarioConfig {
  id: string;
  tabLabel: string;
  fileName: string;
  currency: string;
  rows: ScenarioRow[];
  hasMessToggle?: boolean;
}

const SCENARIOS: ScenarioConfig[] = [
  {
    id: "expense",
    tabLabel: "Monthly Expense Tracker",
    fileName: "Monthly_Expenses_Dec.xlsx",
    currency: "Rs. ",
    hasMessToggle: true,
    rows: [
      {
        category: "Mess Food (Rs. 500/day)",
        detail: "Calendar toggle",
        budget: 10000,
        actual: 6000,
        formula: '=COUNTIF(Cal!A1:G5,"ON")*500',
        cellRef: "D2",
      },
      {
        category: "Transportation",
        detail: "14 rides & fuel",
        budget: 4500,
        actual: 4150,
        formula: '=SUMIF(Log!B:B,"Transport",Log!D:D)',
        cellRef: "D3",
      },
      {
        category: "Groceries & Coffee",
        detail: "9 orders",
        budget: 5000,
        actual: 4820,
        formula: '=SUMIF(Log!B:B,"Groceries",Log!D:D)',
        cellRef: "D4",
      },
      {
        category: "Utilities & Internet",
        detail: "3 monthly bills",
        budget: 3500,
        actual: 3400,
        formula: '=SUMIF(Log!B:B,"Utilities",Log!D:D)',
        cellRef: "D5",
      },
      {
        category: "Entertainment",
        detail: "4 outings",
        budget: 3000,
        actual: 2800,
        formula: '=SUMIF(Log!B:B,"Entertainment",Log!D:D)',
        cellRef: "D6",
      },
    ],
  },
  {
    id: "runway",
    tabLabel: "SaaS Runway Model",
    fileName: "Q1_Runway_Forecast.xlsx",
    currency: "$",
    rows: [
      {
        category: "Engineering Payroll",
        detail: "6 full-time",
        budget: 72000,
        actual: 70500,
        formula: "=SUM(Staff!C2:C7)",
        cellRef: "D2",
      },
      {
        category: "Cloud & AI Inference",
        detail: "AWS + Gemini API",
        budget: 14000,
        actual: 12800,
        formula: "=Infra!B4+Infra!C4",
        cellRef: "D3",
      },
      {
        category: "Go-to-Market",
        detail: "Paid & content",
        budget: 18000,
        actual: 16400,
        formula: '=SUMIF(Spend!A:A,"GTM",Spend!C:C)',
        cellRef: "D4",
      },
      {
        category: "Operations & Legal",
        detail: "Retainers & tools",
        budget: 9500,
        actual: 9100,
        formula: "=Ops!D12",
        cellRef: "D5",
      },
    ],
  },
  {
    id: "sprint",
    tabLabel: "Sprint Capacity",
    fileName: "Sprint_24_Capacity.xlsx",
    currency: "",
    rows: [
      {
        category: "Core Grid Squad",
        detail: "4 engineers · 2 PTO",
        budget: 40,
        actual: 36,
        formula: "=SUM(Grid!E2:E5)-SUM(Grid!F2:F5)",
        cellRef: "D2",
      },
      {
        category: "AI Schema Engine",
        detail: "3 engineers · 0 PTO",
        budget: 30,
        actual: 29,
        formula: "=SUM(AI!E2:E4)",
        cellRef: "D3",
      },
      {
        category: "Charts & Export",
        detail: "2 engineers · 1 PTO",
        budget: 20,
        actual: 17,
        formula: "=SUM(Viz!E2:E3)-Viz!F2",
        cellRef: "D4",
      },
      {
        category: "QA & Reliability",
        detail: "2 engineers · 0 PTO",
        budget: 20,
        actual: 19,
        formula: "=SUM(QA!E2:E3)",
        cellRef: "D5",
      },
    ],
  },
];

const INITIAL_MESS_DAYS = [
  true, true, false, true, true, true, false,
  true, false, true, true, false, true, true,
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Plain-English input",
    description:
      "Specify your columns, calculation rules, interactive toggles, and desired charts inside the workspace.",
  },
  {
    step: "02",
    title: "Structured schema generation",
    description:
      "Gemini uses function calling to produce validated rows, cell formats, HyperFormula expressions, and ECharts configs.",
  },
  {
    step: "03",
    title: "Edit cells, recalculate & export",
    description:
      "Modify any value directly in the Handsontable grid. Formulas and charts update instantly, ready for .xlsx export.",
  },
];

const CAPABILITIES = [
  {
    icon: Calculator,
    title: "Live HyperFormula engine",
    description:
      "Real Excel-compatible formulas (SUM, COUNTIF, SUMIF, VLOOKUP) that recalculate automatically as you type.",
  },
  {
    icon: Table2,
    title: "Editable Handsontable grid",
    description:
      "Not a static markdown table. Sort, type, paste, and toggle interactive cells inside a responsive spreadsheet canvas.",
  },
  {
    icon: BarChart3,
    title: "Synced Apache ECharts",
    description:
      "Bar, line, and distribution charts bound directly to your spreadsheet ranges so visuals reflect every edit.",
  },
  {
    icon: FileSpreadsheet,
    title: "SheetJS .xlsx export",
    description:
      "Download your generated workbook as a standard Excel file without losing structure or calculated values.",
  },
  {
    icon: Database,
    title: "Saved to your workspace",
    description:
      "Every generated spreadsheet is persisted in Supabase PostgreSQL so you can revisit and iterate anytime.",
  },
  {
    icon: Sparkles,
    title: "Zero formula syntax required",
    description:
      "Focus on the outcome you want. Metron handles cell references, aggregations, and chart series automatically.",
  },
];

function formatValue(value: number, currency: string) {
  const formatted = value.toLocaleString("en-US");
  return currency ? `${currency}${formatted}` : `${formatted} pts`;
}

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string>("expense");
  const [selectedRowIndex, setSelectedRowIndex] = useState<number>(0);
  const [messDays, setMessDays] = useState<boolean[]>(INITIAL_MESS_DAYS);

  const activeScenario =
    SCENARIOS.find((s) => s.id === activeScenarioId) ?? SCENARIOS[0];

  const activeMessCount = messDays.filter(Boolean).length;
  const computedRows = activeScenario.rows.map((row, idx) => {
    if (activeScenario.hasMessToggle && idx === 0) {
      return {
        ...row,
        detail: `${activeMessCount} of ${messDays.length} days on`,
        actual: activeMessCount * 500,
      };
    }
    return row;
  });

  const totalBudget = computedRows.reduce((acc, r) => acc + r.budget, 0);
  const totalActual = computedRows.reduce((acc, r) => acc + r.actual, 0);
  const maxBarValue = Math.max(...computedRows.map((r) => r.actual), 1);
  const selectedRow = computedRows[selectedRowIndex] ?? computedRows[0];

  const handleSelectScenario = (scenario: ScenarioConfig) => {
    setActiveScenarioId(scenario.id);
    setSelectedRowIndex(0);
  };

  const toggleMessDay = (index: number) => {
    setMessDays((prev) => prev.map((val, i) => (i === index ? !val : val)));
    setSelectedRowIndex(0);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#040D07] text-[#F2FBF6] selection:bg-[#20B26B]/30 selection:text-white">
        {/* Top Navigation */}
        <header className="fixed top-0 inset-x-0 z-50 border-b border-white/[0.08] bg-[#040D07]/75 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20B26B]"
            >
              <MetronMark />
              <span className="text-base font-semibold tracking-tight text-white">
                Metron
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-8 text-sm text-[#9CB8A6]">
              <a
                href="#preview"
                className="transition-colors hover:text-white focus-visible:outline-none focus-visible:text-white"
              >
                Live preview
              </a>
              <a
                href="#workflow"
                className="transition-colors hover:text-white focus-visible:outline-none focus-visible:text-white"
              >
                How it works
              </a>
              <a
                href="#capabilities"
                className="transition-colors hover:text-white focus-visible:outline-none focus-visible:text-white"
              >
                Capabilities
              </a>
            </nav>

            <div className="hidden md:flex items-center gap-3">
              <Link
                href="/login"
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#9CB8A6] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20B26B]"
              >
                Sign in
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#20B26B] px-4 py-2 text-sm font-medium text-[#04140A] transition-all hover:bg-[#28C779] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BCEECD]"
              >
                Open workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="inline-flex md:hidden items-center justify-center rounded-lg border border-white/10 p-2 text-[#9CB8A6] hover:text-white"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>

          {mobileMenuOpen && (
            <div className="md:hidden border-t border-white/[0.08] bg-[#040D07]/95 px-4 py-4 space-y-3">
              <a
                href="#preview"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-1.5 text-sm text-[#9CB8A6] hover:text-white"
              >
                Live preview
              </a>
              <a
                href="#workflow"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-1.5 text-sm text-[#9CB8A6] hover:text-white"
              >
                How it works
              </a>
              <a
                href="#capabilities"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-1.5 text-sm text-[#9CB8A6] hover:text-white"
              >
                Capabilities
              </a>
              <div className="pt-2 flex flex-col gap-2 border-t border-white/[0.08]">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg border border-white/10 px-4 py-2.5 text-center text-sm font-medium text-white"
                >
                  Sign in
                </Link>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg bg-[#20B26B] px-4 py-2.5 text-center text-sm font-medium text-[#04140A]"
                >
                  Open workspace
                </Link>
              </div>
            </div>
          )}
        </header>

        {/* HERO SECTION — Powered by GlowHorizonFM */}
        <section className="relative min-h-[84vh] w-full overflow-hidden bg-[#040D07] pt-28 pb-20 sm:pt-36 sm:pb-24 flex flex-col justify-center">
          {/* Glow Horizon Background */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <GlowHorizonFM variant="top" />
            <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#040D07] via-[#040D07]/85 to-transparent" />
          </div>

          <div className="relative z-10 mx-auto w-full max-w-4xl px-4 sm:px-6 text-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
            >
              <h1 className="mx-auto max-w-3xl text-4xl font-semibold tracking-[-0.03em] text-white sm:text-6xl sm:leading-[1.05]">
                Spreadsheets that build and calculate themselves.
              </h1>

              <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[#B8D4C2] sm:text-lg">
                Metron generates interactive workbooks with live HyperFormula
                calculations, editable cells, and synced Apache ECharts—ready to
                use and export.
              </p>

              <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#20B26B] px-6 py-3 text-sm font-semibold text-[#04140A] shadow-[0_0_32px_rgba(32,178,107,0.35)] transition-all hover:bg-[#28C779] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BCEECD]"
                >
                  Open workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#preview"
                  className="inline-flex items-center rounded-xl border border-white/15 bg-[#06190C]/80 px-6 py-3 text-sm font-medium text-[#F2FBF6] backdrop-blur-md transition-colors hover:bg-[#0D361C]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20B26B]"
                >
                  Explore live preview
                </a>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-[#89A895]">
                <span>HyperFormula engine</span>
                <span>Handsontable grid</span>
                <span>Apache ECharts</span>
                <span>.xlsx export</span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* INTERACTIVE LIVE PREVIEW */}
        <section id="preview" className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 pb-24">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Interactive output, not a static table
              </h2>
              <p className="mt-1.5 max-w-xl text-sm text-[#9CB8A6]">
                Click any row to inspect its formula, or toggle mess food days
                below to watch totals and charts recalculate live.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {SCENARIOS.map((scenario) => {
                const isActive = scenario.id === activeScenarioId;
                return (
                  <button
                    key={scenario.id}
                    type="button"
                    onClick={() => handleSelectScenario(scenario)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#20B26B] text-[#04140A]"
                        : "border border-white/10 bg-[#06190C]/70 text-[#9CB8A6] hover:text-white"
                    }`}
                  >
                    {scenario.tabLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Workspace Window */}
          <div className="overflow-hidden rounded-2xl border border-[#20B26B]/20 bg-[#06140B] shadow-[0_32px_90px_rgba(0,0,0,0.65)]">
            {/* Window Chrome & Formula Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#081A0E] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                </div>
                <span className="ml-2 font-mono text-xs text-[#9CB8A6]">
                  {activeScenario.fileName}
                </span>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#040D07] px-3 py-1.5 font-mono text-xs">
                <span className="text-[#BCEECD] font-semibold">
                  {selectedRow.cellRef}
                </span>
                <span className="text-white/20">|</span>
                <span className="text-[#20B26B]">fx</span>
                <span className="text-[#DDF7EA] truncate max-w-[260px] sm:max-w-md">
                  {selectedRow.formula}
                </span>
              </div>
            </div>

            {/* Grid + Chart Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left: Spreadsheet Grid */}
              <div className="lg:col-span-7 border-b lg:border-b-0 lg:border-r border-white/[0.08]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-white/[0.08] bg-white/[0.02] text-xs text-[#89A895]">
                        <th className="w-10 px-3 py-2.5 font-mono font-normal border-r border-white/[0.06] text-center">
                          #
                        </th>
                        <th className="px-4 py-2.5 font-medium border-r border-white/[0.06]">
                          Category
                        </th>
                        <th className="px-4 py-2.5 font-medium border-r border-white/[0.06]">
                          Notes
                        </th>
                        <th className="px-4 py-2.5 font-medium border-r border-white/[0.06] text-right">
                          Budget
                        </th>
                        <th className="px-4 py-2.5 font-medium text-right">
                          Actual
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {computedRows.map((row, idx) => {
                        const isSelected = idx === selectedRowIndex;
                        return (
                          <tr
                            key={row.category}
                            onClick={() => setSelectedRowIndex(idx)}
                            className={`cursor-pointer border-b border-white/[0.06] transition-colors ${
                              isSelected
                                ? "bg-[#20B26B]/15"
                                : "hover:bg-white/[0.025]"
                            }`}
                          >
                            <td className="px-3 py-3 font-mono text-xs text-[#6B8776] border-r border-white/[0.06] text-center">
                              {idx + 2}
                            </td>
                            <td className="px-4 py-3 font-medium text-white border-r border-white/[0.06]">
                              {row.category}
                            </td>
                            <td className="px-4 py-3 text-xs text-[#9CB8A6] border-r border-white/[0.06]">
                              {row.detail}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-[#9CB8A6] border-r border-white/[0.06] text-right tabular-nums">
                              {formatValue(row.budget, activeScenario.currency)}
                            </td>
                            <td
                              className={`px-4 py-3 font-mono text-xs text-right tabular-nums ${
                                isSelected
                                  ? "text-[#BCEECD] font-semibold"
                                  : "text-white"
                              }`}
                            >
                              {formatValue(row.actual, activeScenario.currency)}
                            </td>
                          </tr>
                        );
                      })}

                      {/* Totals Row */}
                      <tr className="bg-white/[0.03] font-medium">
                        <td className="px-3 py-3 font-mono text-xs text-[#6B8776] border-r border-white/[0.06] text-center">
                          Σ
                        </td>
                        <td className="px-4 py-3 text-white border-r border-white/[0.06]">
                          Total
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#20B26B] border-r border-white/[0.06]">
                          =SUM(D2:D{computedRows.length + 1})
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#9CB8A6] border-r border-white/[0.06] text-right tabular-nums">
                          {formatValue(totalBudget, activeScenario.currency)}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#20B26B] text-right font-semibold tabular-nums">
                          {formatValue(totalActual, activeScenario.currency)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Interactive Mess Food Calendar Toggle */}
                {activeScenario.hasMessToggle && (
                  <div className="border-t border-white/[0.08] bg-[#040F08] px-4 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-medium text-white">
                        Interactive mess food calendar (Rs. 500 / selected day)
                      </span>
                      <span className="font-mono text-xs text-[#20B26B]">
                        {activeMessCount} days = Rs.{" "}
                        {(activeMessCount * 500).toLocaleString("en-US")}
                      </span>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-14">
                      {messDays.map((isOn, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => toggleMessDay(idx)}
                          aria-pressed={isOn}
                          className={`flex flex-col items-center justify-center rounded-md border py-1.5 text-[11px] font-mono transition-all cursor-pointer ${
                            isOn
                              ? "border-[#20B26B]/60 bg-[#20B26B]/15 text-white"
                              : "border-white/[0.08] bg-white/[0.02] text-[#6B8776] hover:border-white/20 hover:text-white"
                          }`}
                        >
                          <span>D{idx + 1}</span>
                          <span className="mt-0.5 h-3 flex items-center">
                            {isOn ? (
                              <Check className="h-3 w-3 text-[#20B26B]" />
                            ) : (
                              "—"
                            )}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Live Synced Chart Panel */}
              <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between bg-[#051109]">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-white">
                      Category breakdown
                    </h3>
                    <span className="font-mono text-xs text-[#89A895]">
                      Synced to D2:D{computedRows.length + 1}
                    </span>
                  </div>

                  <div className="mt-6 space-y-4">
                    {computedRows.map((row, idx) => {
                      const pct = Math.round((row.actual / maxBarValue) * 100);
                      const isSelected = idx === selectedRowIndex;
                      return (
                        <div
                          key={row.category}
                          onClick={() => setSelectedRowIndex(idx)}
                          className="cursor-pointer group"
                        >
                          <div className="flex items-center justify-between text-xs mb-1.5">
                            <span
                              className={`transition-colors ${
                                isSelected
                                  ? "text-white font-medium"
                                  : "text-[#9CB8A6] group-hover:text-white"
                              }`}
                            >
                              {row.category}
                            </span>
                            <span className="font-mono text-[#DDF7EA] tabular-nums">
                              {formatValue(row.actual, activeScenario.currency)}
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                background: isSelected
                                  ? "linear-gradient(90deg, #144D28 0%, #20B26B 100%)"
                                  : "rgba(32, 178, 107, 0.45)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-8 grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-5">
                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                    <div className="text-xs text-[#9CB8A6]">Total actual</div>
                    <div className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                      {formatValue(totalActual, activeScenario.currency)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                    <div className="text-xs text-[#9CB8A6]">Variance</div>
                    <div className="mt-1 font-mono text-lg font-semibold text-[#20B26B] tabular-nums">
                      {totalBudget >= totalActual ? "-" : "+"}
                      {formatValue(
                        Math.abs(totalBudget - totalActual),
                        activeScenario.currency
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* WORKFLOW SEQUENCE */}
        <section
          id="workflow"
          className="border-t border-white/[0.08] bg-[#040D07] py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-xl">
              <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                How Metron works
              </h2>
              <p className="mt-2 text-sm text-[#9CB8A6]">
                Every generated sheet runs on a deterministic schema—no fragile
                code generation, just real spreadsheet primitives.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="border-t border-[#20B26B]/30 pt-5"
                >
                  <span className="font-mono text-xs text-[#20B26B]">
                    {item.step}
                  </span>
                  <h3 className="mt-2 text-base font-medium text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#9CB8A6]">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CAPABILITIES */}
        <section
          id="capabilities"
          className="border-t border-white/[0.08] bg-[#05120A] py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-xl">
              <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Built like a real spreadsheet application
              </h2>
              <p className="mt-2 text-sm text-[#9CB8A6]">
                Under the hood, Metron pairs Gemini tool calling with
                industry-standard grid, formula, and charting engines.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.08] sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.title}
                    className="bg-[#06140B] p-6 sm:p-7 flex flex-col justify-between"
                  >
                    <div>
                      <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#20B26B]/25 bg-[#0D361C]/50 text-[#20B26B]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="mt-4 text-base font-medium text-white">
                        {cap.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#9CB8A6]">
                        {cap.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* BOTTOM CTA WITH GLOW HORIZON */}
        <section className="relative overflow-hidden border-t border-white/[0.08] bg-[#040D07] py-24 sm:py-32">
          <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-75">
            <GlowHorizonFM variant="bottom" />
            <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#040D07] to-transparent" />
          </div>

          <div className="relative z-10 mx-auto max-w-2xl px-4 sm:px-6 text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Start building your workbook
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#B8D4C2]">
              Open the Metron workspace to generate, edit, chart, and export
              spreadsheets in seconds.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#20B26B] px-5 py-2.5 text-sm font-semibold text-[#04140A] transition-all hover:bg-[#28C779] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BCEECD]"
              >
                Open workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center rounded-xl border border-white/15 bg-[#06190C]/80 px-5 py-2.5 text-sm font-medium text-white backdrop-blur-md transition-colors hover:bg-[#0D361C]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20B26B]"
              >
                Create account
              </Link>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="border-t border-white/[0.08] bg-[#040D07] py-8">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 text-xs text-[#89A895]">
            <div className="flex items-center gap-2 text-white font-medium">
              <MetronMark />
              <span>Metron</span>
            </div>
            <div className="flex items-center gap-6">
              <Link href="/login" className="hover:text-white transition-colors">
                Sign in
              </Link>
              <Link href="/signup" className="hover:text-white transition-colors">
                Sign up
              </Link>
              <Link
                href="/dashboard"
                className="hover:text-white transition-colors"
              >
                Dashboard
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
