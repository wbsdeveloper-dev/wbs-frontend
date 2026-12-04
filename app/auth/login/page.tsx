"use client";

import { useState, useEffect } from "react";
import { Eye, EyeOff, LogIn, Loader2, AlertCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { useAppTheme } from "@/components/providers/ThemeProvider";

const REMEMBER_ME_KEY = "wbs_remember_me";
const SAVED_EMAIL_KEY = "wbs_saved_email";
const SAVED_PASSWORD_KEY = "wbs_saved_password";

export default function LoginPage() {
  const { login } = useAuth();
  const { isDark } = useAppTheme();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(false);

  // Load saved credentials from localStorage on mount
  useEffect(() => {
    try {
      const savedRememberMe = localStorage.getItem(REMEMBER_ME_KEY);
      if (savedRememberMe === "true") {
        const savedEmail = localStorage.getItem(SAVED_EMAIL_KEY) || "";
        const savedPassword = localStorage.getItem(SAVED_PASSWORD_KEY) || "";
        setEmail(savedEmail);
        setPassword(savedPassword);
        setRememberMe(true);
      }
    } catch {
      // localStorage not available (e.g. SSR), ignore
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    // Save or clear credentials based on rememberMe
    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBER_ME_KEY, "true");
        localStorage.setItem(SAVED_EMAIL_KEY, email);
        localStorage.setItem(SAVED_PASSWORD_KEY, password);
      } else {
        localStorage.removeItem(REMEMBER_ME_KEY);
        localStorage.removeItem(SAVED_EMAIL_KEY);
        localStorage.removeItem(SAVED_PASSWORD_KEY);
      }
    } catch {
      // localStorage not available, ignore
    }

    try {
      // Get the redirect URL from query params if available
      let redirectUrl: string | undefined = undefined;
      if (typeof window !== "undefined") {
        const searchParams = new URLSearchParams(window.location.search);
        redirectUrl = searchParams.get("redirect") || undefined;
      }

      await login(email, password, redirectUrl);
      // Navigation is handled by the auth context
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Login gagal. Silakan coba lagi.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-white dark:bg-slate-950">
      {/* Left Panel - Login Form */}
      <div className="relative w-full lg:w-2/5 bg-gradient-to-br from-white via-gray-50 to-gray-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex flex-col">
        <ThemeToggle
          compact
          className="absolute right-3 top-3 z-10 sm:right-5 sm:top-5 md:right-8 md:top-8"
        />
        {/* Logos Header */}
        <div className="flex justify-center p-4 pr-20 sm:p-6 sm:pr-20 md:p-8 md:pr-24 lg:p-10 lg:pr-24">
          <div className="flex min-w-0 flex-nowrap items-center justify-center gap-2 sm:gap-4 md:gap-8 lg:justify-start lg:gap-12">
            <Image
              src={
                isDark ? "/logos/danantara-putih.png" : "/logos/danantara.png"
              }
              alt="Danantara logo"
              width={120}
              height={36}
              className="theme-logo-surface h-4 w-auto object-contain sm:h-[20px] md:h-[26px] lg:h-[34px]"
            />
            <Image
              src={
                isDark
                  ? "/logos/sucofindo-putih.png"
                  : "/logos/SucofindoIdSurvey.png"
              }
              alt="Sucofindo logo"
              width={100}
              height={45}
              className="theme-logo-surface h-[22px] w-auto object-contain sm:h-[28px] md:h-[35px] lg:h-[45px]"
            />
            <Image
              src="/logos/pln-epi.png"
              alt="PLN EPI logo"
              width={140}
              height={45}
              className="theme-logo-surface h-[22px] w-auto object-contain sm:h-[28px] md:h-[35px] lg:h-[45px]"
            />
          </div>
        </div>

        {/* Form Container */}
        <div className="flex flex-1 items-center justify-center px-4 pb-8 sm:px-6 sm:pb-12 md:px-12 lg:px-16">
          <div className="w-full max-w-md">
            {/* Welcome Text */}
            <div className="mb-6 text-center md:mb-10 lg:text-left">
              <h1 className="text-primary text-3xl md:text-4xl lg:text-5xl font-bold mb-3 leading-tight">
                Selamat Datang!
              </h1>
              <p className="text-gray-600 dark:text-slate-300 text-sm md:text-base leading-relaxed">
                Sistem monitoring{" "}
                <span className="font-semibold text-primary">Gas Pipa</span> dan{" "}
                <span className="font-semibold text-primary">BBM</span> berbasis
                website
              </p>
            </div>

            {/* Error Display */}
            {error && (
              <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm mb-2">
                <AlertCircle size={18} className="flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Email Field */}
              <div className="space-y-2">
                <label className="block text-gray-700 dark:text-slate-200 text-sm font-medium">
                  Email
                </label>
                <div className="relative group">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Masukkan email"
                    className="w-full px-4 py-3.5 rounded-xl bg-white dark:bg-slate-900 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-500
                      border-2 border-gray-200 dark:border-slate-700
                      focus:border-secondary focus:ring-4 focus:ring-secondary/10
                      transition-all duration-200 outline-none"
                  />
                  <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-secondary/5 to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                </div>
              </div>

              {/* Password Field */}
              <div className="space-y-2">
                <label className="block text-gray-700 dark:text-slate-200 text-sm font-medium">
                  Password
                </label>
                <div className="relative group">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-4 py-3.5 pr-12 rounded-xl bg-white dark:bg-slate-900 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-500
                      border-2 border-gray-200 dark:border-slate-700
                      focus:border-secondary focus:ring-4 focus:ring-secondary/10
                      transition-all duration-200 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-primary transition-colors"
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                  <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-secondary/5 to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                </div>
              </div>

              {/* Remember & Forgot */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <label className="flex items-center gap-2 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-secondary focus:ring-secondary cursor-pointer"
                  />
                  <span className="text-gray-600 dark:text-slate-300 group-hover:text-gray-800 dark:group-hover:text-white transition-colors">
                    Ingat saya
                  </span>
                </label>
                <button
                  type="button"
                  className="text-primary hover:text-secondary font-medium transition-colors"
                >
                  Lupa password?
                </button>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-gradient-to-r from-secondary to-primary hover:from-primary hover:to-[#0e4d5f]
                  text-white font-semibold py-4 rounded-xl
                  transform hover:scale-[1.02] active:scale-[0.98]
                  transition-all duration-200 
                  shadow-lg shadow-[#14a2bb]/25 hover:shadow-xl hover:shadow-[#115d72]/30
                  flex items-center justify-center gap-2
                  disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none"
              >
                {isLoading ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <LogIn size={20} />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>

            {/* Footer Text */}
            <div className="mt-8 text-center text-xs text-gray-500 dark:text-slate-400">
              <div className="mb-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
                <Link
                  href="/privacy-policy"
                  className="font-medium transition-colors hover:text-primary dark:hover:text-cyan-300"
                >
                  Kebijakan Privasi
                </Link>
                <Link
                  href="/terms-of-service"
                  className="font-medium transition-colors hover:text-primary dark:hover:text-cyan-300"
                >
                  Ketentuan Layanan
                </Link>
              </div>
              <p>© 2026 Sucofindo. All rights reserved.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel - Background Image */}
      <div
        className="hidden lg:block lg:w-3/5 relative overflow-hidden"
        style={{
          backgroundImage: "url(/backgroundlp.jpeg)",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        {/* Use a flat dark overlay in dark mode so the image has no bright gradient. */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/90 via-primary/70 to-slate-900/50 dark:bg-none dark:bg-slate-950/80" />

        {/* Animated Pattern Overlay */}
        <div className="absolute inset-0 opacity-10 dark:hidden">
          <div className="absolute top-20 left-20 w-72 h-72 bg-white/20 rounded-full blur-3xl animate-pulse" />
          <div
            className="absolute bottom-20 right-20 w-96 h-96 bg-secondary/20 rounded-full blur-3xl animate-pulse"
            style={{ animationDelay: "1s" }}
          />
        </div>

        {/* Content */}
        <div className="relative h-full flex flex-col items-start justify-center px-12 lg:px-16">
          <div className="max-w-lg">
            <div className="mb-6">
              <div className="w-16 h-1 bg-gradient-to-r from-secondary to-white/50 rounded-full mb-6" />
              <h2 className="text-white text-3xl lg:text-4xl font-bold leading-tight mb-4">
                Monitoring Real-time
                <br />
                <span className="text-[#7dd3fc]">Gas Pipa & BBM</span>
              </h2>
              <p className="text-white/80 text-lg leading-relaxed">
                Pantau distribusi energi secara real-time dengan dashboard yang
                modern dan intuitif
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Gradient */}
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-slate-900/50 to-transparent dark:hidden" />
      </div>
    </div>
  );
}
