"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { acplusUiClasses } from "@/lib/design-system";
import { cn } from "@/lib/utils";

export function LoginForm() {
  const router = useRouter();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-acplus-card-header p-3 sm:p-4">
      <div className="flex h-[min(32rem,calc(100dvh-1.5rem))] w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl md:flex-row">
        <div className="relative hidden h-full w-[52%] shrink-0 overflow-hidden bg-[#0c5c66] md:block">
          {/* Plain img avoids next/image optimizer blank failures */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/login-cover.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-left"
          />
          <div
            className="absolute inset-0 opacity-30 mix-blend-soft-light"
            style={{
              backgroundImage: "url('/login-pattern.png')",
              backgroundSize: "360px",
              backgroundRepeat: "repeat",
            }}
            aria-hidden
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#007a8b]/85 via-[#007a8b]/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 px-7 pb-7 pt-20 text-white">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/85">
              ACPlus
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight lg:text-3xl">
              Backoffice
            </h1>
            <p className="mt-2 max-w-xs text-sm leading-snug text-white/90">
              Interconnected Care for Better Outcomes
            </p>
          </div>
        </div>

        <div className="flex h-full w-full flex-col justify-center bg-white px-6 py-5 sm:px-8 md:w-[48%]">
          <div className="mx-auto w-full max-w-sm space-y-5">
            <div className="relative mx-auto h-12 w-44 md:mx-0">
              <Image
                src="/acplus-logo.jpg"
                alt="ACPlus"
                fill
                className="object-contain object-left"
                priority
              />
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-acplus-teal">
                Backoffice
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-gray-900">
                Welcome
              </h2>
              <p className="text-sm leading-snug text-gray-500">
                Activity, Health, and Support — demo access, auth off for now.
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.replace("/activity")}
              className={cn(
                acplusUiClasses.primaryButton,
                "flex h-11 w-full items-center justify-center text-sm font-semibold",
              )}
            >
              Continue as demo
            </button>
            <p className="text-center text-xs text-gray-400">
              © 2026 ACPlus ® · Backoffice demo
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
