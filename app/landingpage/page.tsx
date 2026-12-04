"use client";

import { ChevronRight, Fuel, Flame, ArrowLeft, Droplet } from "lucide-react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useEffect } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { usePrivilege } from "@/hooks/usePrivilege";
import { getProjectEntryRoute } from "@/lib/project-access";
import ThemeToggle from "@/components/ui/ThemeToggle";

export default function DashboardSelection() {
  const router = useRouter();
  const { isAuthenticated, isLoading, logout } = useAuth();
  const { hasPrivilege } = usePrivilege();
  const gasEntryRoute = getProjectEntryRoute("gas", hasPrivilege);
  const bbmEntryRoute = getProjectEntryRoute("bbm", hasPrivilege);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push("/auth/login");
    }
  }, [isAuthenticated, isLoading, router]);

  // Show loading state while checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-slate-100">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-secondary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Don't render if not authenticated
  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="relative min-h-screen min-h-dvh overflow-x-hidden overflow-y-auto flex flex-col bg-white dark:bg-slate-950">
      {/* Subtle gradient overlay for depth */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950" />

      {/* Animated Pattern Overlay - subtle on white */}
      <div className="absolute inset-0 opacity-30">
        <div className="absolute top-20 left-1/4 w-72 h-72 bg-secondary/10 rounded-full blur-3xl animate-pulse" />
        <div
          className="absolute bottom-20 right-1/4 w-96 h-96 bg-secondary/15 rounded-full blur-3xl animate-pulse"
          style={{ animationDelay: "1s" }}
        />
        <div
          className="absolute top-1/2 left-10 w-48 h-48 bg-primary/10 rounded-full blur-3xl animate-pulse"
          style={{ animationDelay: "2s" }}
        />
      </div>

      {/* Header with logos */}
      <header className="relative z-10 px-3 py-3 sm:px-6 md:px-8 md:py-4">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <button
            onClick={() => logout()}
            className="flex shrink-0 items-center gap-1.5 text-slate-600 hover:text-primary transition-colors group"
          >
            <ArrowLeft
              size={20}
              className="group-hover:-translate-x-1 transition-transform"
            />
            <span className="hidden text-sm font-medium sm:inline">
              Kembali
            </span>
          </button>

          <div className="flex min-w-0 items-center gap-2 sm:gap-3 md:gap-6">
            <ThemeToggle compact />
            <div className="w-12 sm:w-[60px] md:w-[80px] lg:w-[100px]">
              <Image
                src="/logos/danantara.png"
                alt="Danantara logo"
                width={100}
                height={30}
                className="theme-logo-surface h-auto w-full object-contain dark:hidden"
              />
              <Image
                src="/logos/danantara-putih.png"
                alt="Danantara logo"
                width={100}
                height={30}
                className="theme-logo-surface hidden h-auto w-full object-contain dark:block"
              />
            </div>
            <div className="mb-2 w-8 sm:mb-3 sm:w-[40px] md:w-[50px] lg:w-[60px]">
              <Image
                src="/logos/SucofindoIdSurvey.png"
                alt="Sucofindo logo"
                width={60}
                height={25}
                className="theme-logo-surface h-auto w-full object-contain dark:hidden"
              />
              <Image
                src="/logos/sucofindo-putih.png"
                alt="Sucofindo logo"
                width={60}
                height={25}
                className="theme-logo-surface hidden h-auto w-full object-contain dark:block"
              />
            </div>
            <Image
              src="/logos/pln-epi.png"
              alt="PLN EPI logo"
              width={100}
              height={30}
              className="theme-logo-surface object-contain w-[52px] sm:w-[60px] md:w-[80px] lg:w-[100px]"
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-start px-4 py-4 md:justify-center md:py-6">
        {/* Title Section */}
        <div className="text-center mb-5 md:mb-8">
          <div className="w-20 h-1 bg-gradient-to-r from-secondary to-primary/30 rounded-full mx-auto mb-4" />
          <h1 className="text-slate-800 dark:text-slate-100 text-2xl md:text-3xl lg:text-4xl font-bold mb-2 leading-tight tracking-tight">
            Pilih Dashboard
          </h1>
          <p className="text-slate-600 dark:text-slate-300 text-sm md:text-base max-w-md mx-auto leading-relaxed">
            Akses pemantauan{" "}
            <span className="text-primary font-semibold">Gas Pipa</span>
            {", "}
            <span className="text-primary font-semibold">BBM</span> dan{" "}
            <span className="text-primary font-semibold">LNG</span> secara
            real-time
          </p>
        </div>

        {/* Dashboard Cards */}
        <div className="flex w-full max-w-4xl flex-col gap-4 md:flex-row md:gap-6">
          {/* Gas Pipa Card */}
          <div className={`flex-1 group ${!gasEntryRoute ? "opacity-60" : ""}`}>
            <a
              href={gasEntryRoute ?? "#"}
              aria-disabled={!gasEntryRoute}
              onClick={(e) => {
                e.preventDefault();
                if (gasEntryRoute) router.push(gasEntryRoute);
              }}
              className={`relative bg-[var(--surface)] rounded-2xl p-5 md:p-6
                border border-slate-200 dark:border-slate-700
                ${gasEntryRoute ? "hover:border-secondary/50 cursor-pointer hover:shadow-xl hover:shadow-[#14a2bb]/20 hover:scale-[1.02]" : "cursor-not-allowed"}
                transition-all duration-300
                shadow-lg shadow-slate-200/50 block no-underline`}
            >
              {/* Icon */}
              <div
                className="w-12 h-12 rounded-xl bg-gradient-to-br from-secondary to-primary 
                flex items-center justify-center mb-3 shadow-lg shadow-[#14a2bb]/30
                group-hover:scale-110 transition-transform"
              >
                <Flame className="w-6 h-6 text-white" />
              </div>

              {/* Content */}
              <h3 className="text-slate-800 dark:text-slate-100 text-xl md:text-2xl font-bold mb-1 tracking-tight">
                Dashboard
              </h3>
              <h3 className="text-secondary text-xl md:text-2xl font-bold mb-3">
                Gas Pipa
              </h3>
              <p className="text-slate-600 dark:text-slate-300 text-xs md:text-sm mb-4 leading-relaxed">
                Monitoring pasokan dan distribusi gas secara real-time dengan
                visualisasi data interaktif
              </p>

              {/* Button */}
              <div
                className="flex items-center justify-between py-3 px-4 rounded-xl
                bg-gradient-to-r from-secondary/10 to-transparent
                border border-secondary/20 group-hover:border-secondary/40
                transition-all duration-300"
              >
                <span className="text-slate-700 dark:text-slate-200 font-medium">
                  {gasEntryRoute ? "Akses Dashboard" : "Tidak ada akses"}
                </span>
                <ChevronRight className="w-5 h-5 text-secondary group-hover:translate-x-1 transition-transform" />
              </div>
            </a>
          </div>

          {/* BBM Card */}
          <div className={`flex-1 group ${!bbmEntryRoute ? "opacity-60" : ""}`}>
            <a
              href={bbmEntryRoute ?? "#"}
              aria-disabled={!bbmEntryRoute}
              onClick={(e) => {
                e.preventDefault();
                if (bbmEntryRoute) router.push(bbmEntryRoute);
              }}
              className={`relative bg-[var(--surface)] rounded-2xl p-5 md:p-6
                border border-slate-200 dark:border-slate-700
                ${bbmEntryRoute ? "hover:border-[#fb923c]/50 cursor-pointer hover:shadow-xl hover:shadow-[#fb923c]/20 hover:scale-[1.02]" : "cursor-not-allowed"}
                transition-all duration-300
                shadow-lg shadow-slate-200/50 block no-underline`}
            >
              {/* Icon */}
              <div
                className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#fb923c] to-[#ea580c] 
                flex items-center justify-center mb-3 shadow-lg shadow-[#fb923c]/30
                group-hover:scale-110 transition-transform"
              >
                <Fuel className="w-6 h-6 text-white" />
              </div>

              {/* Content */}
              <h3 className="text-slate-800 dark:text-slate-100 text-xl md:text-2xl font-bold mb-1 tracking-tight">
                Dashboard
              </h3>
              <h3 className="text-[#ea580c] text-xl md:text-2xl font-bold mb-3">
                BBM
              </h3>
              <p className="text-slate-600 dark:text-slate-300 text-xs md:text-sm mb-4 leading-relaxed">
                Monitoring stok dan distribusi BBM dengan analitik komprehensif
                dan laporan harian
              </p>

              {/* Button */}
              <div
                className="flex items-center justify-between py-3 px-4 rounded-xl
                bg-gradient-to-r from-[#fb923c]/10 to-transparent
                border border-[#fb923c]/20 group-hover:border-[#fb923c]/40
                transition-all duration-300"
              >
                <span className="text-slate-700 dark:text-slate-200 font-medium">
                  {bbmEntryRoute ? "Akses Dashboard" : "Tidak ada akses"}
                </span>
                <ChevronRight className="w-5 h-5 text-[#fb923c] group-hover:translate-x-1 transition-transform" />
              </div>
            </a>
          </div>
          {/* LNG Card */}
          <div className="flex-1 group">
            <div
              onClick={() =>
                window.open("https://pln-epi.cemapp.com/login", "_blank")
              }
              className="relative bg-[var(--surface)] rounded-2xl p-5 md:p-6
                border border-slate-200 dark:border-slate-700 hover:border-blue-500/50
                cursor-pointer transition-all duration-300
                shadow-lg shadow-slate-200/50 hover:shadow-xl hover:shadow-blue-500/20
                hover:scale-[1.02]"
            >
              {/* Icon */}
              <div
                className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600
                flex items-center justify-center mb-3 shadow-lg shadow-cyan-500/30
                group-hover:scale-110 transition-transform"
              >
                <Droplet className="w-6 h-6 text-white" />
              </div>

              {/* Content */}
              <h3 className="text-slate-800 dark:text-slate-100 text-xl md:text-2xl font-bold mb-1 tracking-tight">
                Dashboard
              </h3>
              <h3 className="text-blue-600 text-xl md:text-2xl font-bold mb-3">
                LNG
              </h3>
              <p className="text-slate-600 dark:text-slate-300 text-xs md:text-sm mb-4 leading-relaxed">
                Pantau proses regasifikasi, jadwal kargo, dan pasokan Liquefied
                Natural Gas secara real-time
              </p>

              {/* Button */}
              <div
                className="flex items-center justify-between py-3 px-4 rounded-xl
                bg-gradient-to-r from-cyan-400/10 to-blue-600/10
                border border-cyan-400/20 group-hover:border-cyan-400/40
                transition-all duration-300"
              >
                <span className="text-slate-700 dark:text-slate-200 font-medium">
                  Akses Dashboard
                </span>
                <ChevronRight className="w-5 h-5 text-blue-600 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom text */}
        <p className="text-slate-500 dark:text-slate-400 text-xs mt-6 text-center">
          Anda dapat berpindah dashboard kapan saja melalui menu sidebar
        </p>
      </main>

      {/* Footer */}
      <footer className="relative z-10 shrink-0 px-4 py-3 text-center sm:px-6">
        <p className="text-slate-400 text-xs">
          © 2026 Sucofindo. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
