"use client";

import { useState } from "react";
import { acplusUiClasses } from "@/lib/design-system";
import { cn } from "@/lib/utils";

export default function SupportPage() {
  const [ticket, setTicket] = useState("");
  const [platform, setPlatform] = useState("CMS / Admin");
  const [draft, setDraft] = useState("");

  function buildDraft() {
    const trimmed = ticket.trim();
    if (!trimmed) {
      setDraft("");
      return;
    }
    setDraft(
      [
        `Thanks for reaching out — we've reviewed this under ${platform}.`,
        "",
        "Issue summary:",
        trimmed.slice(0, 400) + (trimmed.length > 400 ? "…" : ""),
        "",
        "What we're doing:",
        "Our team is checking the related systems and will update you as soon as we have a clear next step.",
        "",
        "If you can share facility name, approximate time (with timezone), and any screenshot/error text, that helps us move faster.",
        "",
        "Thank you,",
        "ACPlus Support",
      ].join("\n"),
    );
  }

  async function copyDraft() {
    if (!draft) return;
    await navigator.clipboard.writeText(draft);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_24px_-18px_rgba(0,122,139,0.35)]">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-acplus-teal">
            Ticket
          </p>
          <h3 className={cn(acplusUiClasses.sectionTitle, "mt-1")}>
            Paste Zendesk (+ notes)
          </h3>
        </div>
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-gray-700">Content</span>
          <textarea
            value={ticket}
            onChange={(e) => setTicket(e.target.value)}
            rows={12}
            placeholder="Paste ticket body here…"
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-acplus-green focus:ring-2 focus:ring-acplus-teal/20"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-gray-700">Platform</span>
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className="h-11 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm outline-none focus:border-acplus-green focus:ring-2 focus:ring-acplus-teal/20"
          >
            <option>CMS / Admin</option>
            <option>Facility Portal</option>
            <option>ACPlus app</option>
            <option>ATA</option>
          </select>
        </label>
        <button
          type="button"
          onClick={buildDraft}
          className={cn(
            acplusUiClasses.primaryButton,
            "h-11 px-6 text-sm font-semibold transition-all duration-300",
          )}
        >
          Draft reply
        </button>
      </section>

      <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_24px_-18px_rgba(0,122,139,0.35)]">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-acplus-teal">
              Reply
            </p>
            <h3 className={cn(acplusUiClasses.sectionTitle, "mt-1")}>
              Customer draft
            </h3>
          </div>
          <button
            type="button"
            onClick={copyDraft}
            disabled={!draft}
            className={cn(
              acplusUiClasses.outlinePillButton,
              "h-10 px-4 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40",
            )}
          >
            Copy draft
          </button>
        </div>
        <pre className="min-h-72 flex-1 whitespace-pre-wrap rounded-2xl bg-acplus-page p-4 text-sm leading-relaxed text-slate-700 ring-1 ring-slate-200/80">
          {draft || "Draft appears here after you click Draft reply."}
        </pre>
        <p className="mt-3 text-xs text-slate-500">
          Later: CMS-matched support tone playbooks + Zendesk list/detail.
        </p>
      </section>
    </div>
  );
}
