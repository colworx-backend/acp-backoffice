/**
 * ACPlus Design System tokens — aligned with CMS 2.0 (adminv2).
 */

export const acplusColors = {
  tealDark: "#007a8b",
  teal: "#139cba",
  green: "#3aaf4d",
  lime: "#a8cb38",
  heading: "#111827",
  gradient: {
    primary:
      "linear-gradient(149deg, #007a8b 0%, #3aaf4d 37%, #a8cb38 86%)",
    button: "linear-gradient(90deg, #007a8b 0%, #a8cb38 100%)",
  },
  success: "#3aaf4d",
  warning: "#f59e0b",
  error: "#ef4444",
  info: "#139cba",
} as const;

export const acplusTheme = {
  pageBackground: "#F8FAFC",
  cardHeaderBg: "#E6F6F2",
  title: acplusColors.heading,
  value: acplusColors.tealDark,
  footer: acplusColors.teal,
  subtitle: "#5B7C86",
} as const;

export const acplusUiClasses = {
  pageShell: "space-y-5 rounded-2xl bg-acplus-page p-2",
  pageTitle: "text-2xl font-bold tracking-tight text-acplus-heading",
  pageSubtitle: "text-sm text-slate-500",
  sectionTitle: "text-lg font-semibold text-acplus-heading",
  cardHeader: "bg-gradient-to-r from-[#E6F6F2] via-[#EEF8F6] to-[#E8F2FA]",
  cardTitle:
    "max-w-[80%] text-[12.5px] font-bold uppercase tracking-[0.12em] text-acplus-heading",
  cardValue:
    "text-[2rem] font-semibold leading-none tracking-[-0.04em] text-acplus-teal-dark",
  cardFooter:
    "mt-3.5 border-t border-slate-200 pt-3.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-acplus-teal",
  filterTrigger:
    "flex h-12 cursor-pointer items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 text-left text-sm text-acplus-teal-dark shadow-[0_8px_24px_-18px_rgba(0,122,139,0.45)] transition hover:border-acplus-teal/30 focus:outline-none focus:ring-2 focus:ring-acplus-teal/20",
  primaryButton:
    "cursor-pointer rounded-full bg-gradient-to-r from-acplus-teal-dark via-acplus-green to-acplus-lime text-white shadow-sm transition hover:opacity-90 active:opacity-80 focus-visible:ring-2 focus-visible:ring-acplus-teal/50 disabled:cursor-not-allowed",
  outlinePillButton:
    "cursor-pointer rounded-full border-2 border-gray-300 bg-white text-gray-700 shadow-sm transition hover:bg-gray-50 hover:border-gray-400 disabled:cursor-not-allowed",
  accentBar: "h-1 w-12 rounded bg-acplus-teal",
} as const;
