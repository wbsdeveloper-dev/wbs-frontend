"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import KertasKerjaTable from "@/app/components/KertasKerjaTable";
import RingkasanTable from "@/app/components/RingkasanTable";
import {
  ArrowLeft,
  FileText,
  PieChart,
  ChevronDown,
  Check,
  Search,
  Loader2,
  Upload,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import BulkUploadKertasKerjaModal from "@/app/components/BulkUploadKertasKerjaModal";
import { getActiveKertasKerjaRegions } from "@/app/components/kertas-kerja-filter-options";
import {
  useKertasKerjaMaster,
  useKertasKerjaTemplates,
  useKertasKerjaRecords,
  useKertasKerjaEditableSheetScope,
  type MasterGeneric,
} from "@/hooks/service/kertas-kerja-api";
import { usePrivilege } from "@/hooks/usePrivilege";
import { useAuth } from "@/components/providers/auth-provider";
import { useRouter } from "next/navigation";

export default function KertasKerjaPage() {
  const [activeTab, setActiveTab] = useState("kertas-kerja");
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState("");
  const [selectedUnit, setSelectedUnit] = useState("");
  const [selectedUnitPelaksana, setSelectedUnitPelaksana] = useState("");
  const [selectedPembangkit, setSelectedPembangkit] = useState("");
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const { data: regions = [] } = useKertasKerjaMaster("master_region", "BBM");
  const { data: units = [] } = useKertasKerjaMaster("master_unit");
  const { data: upks = [] } = useKertasKerjaMaster("master_unit_pelaksana");

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const fullscreenRef = useRef<HTMLDivElement>(null);
  const {
    data: templates = [],
    isLoading: templatesLoading,
    isError: templatesError,
  } = useKertasKerjaTemplates();
  const { refetch: refetchRecords } = useKertasKerjaRecords();
  const { data: editableSheetScope, isLoading: editableSheetScopeLoading } =
    useKertasKerjaEditableSheetScope();

  const router = useRouter();
  const { hasPrivilege } = usePrivilege();
  const { user, isLoading: isAuthLoading } = useAuth();

  const canRead = hasPrivilege("kertas_kerja_bbm", "READ");
  const canUpdate = hasPrivilege("kertas_kerja_bbm", "UPDATE");
  const canUploadToAnySheet =
    canUpdate &&
    !editableSheetScopeLoading &&
    (editableSheetScope?.allSheets === true ||
      (editableSheetScope?.sheetNames.length ?? 0) > 0);

  const [isRegionDropdownOpen, setIsRegionDropdownOpen] = useState(false);
  const [regionSearch, setRegionSearch] = useState("");
  const regionRef = useRef<HTMLDivElement>(null);

  const [isUnitDropdownOpen, setIsUnitDropdownOpen] = useState(false);
  const [unitSearch, setUnitSearch] = useState("");
  const unitRef = useRef<HTMLDivElement>(null);

  const [isUpkDropdownOpen, setIsUpkDropdownOpen] = useState(false);
  const [upkSearch, setUpkSearch] = useState("");
  const upkRef = useRef<HTMLDivElement>(null);

  const [isPembangkitDropdownOpen, setIsPembangkitDropdownOpen] =
    useState(false);
  const [pembangkitSearch, setPembangkitSearch] = useState("");
  const pembangkitRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === fullscreenRef.current);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }

      await fullscreenRef.current?.requestFullscreen();
    } catch (error) {
      console.error("Gagal mengubah mode fullscreen:", error);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        regionRef.current &&
        !regionRef.current.contains(event.target as Node)
      ) {
        setIsRegionDropdownOpen(false);
      }
      if (unitRef.current && !unitRef.current.contains(event.target as Node)) {
        setIsUnitDropdownOpen(false);
      }
      if (upkRef.current && !upkRef.current.contains(event.target as Node)) {
        setIsUpkDropdownOpen(false);
      }
      if (
        pembangkitRef.current &&
        !pembangkitRef.current.contains(event.target as Node)
      ) {
        setIsPembangkitDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const activeRegions = useMemo(
    () => getActiveKertasKerjaRegions(regions, templates),
    [regions, templates],
  );

  const filteredRegions = activeRegions.filter((r: MasterGeneric) =>
    r.name.toLowerCase().includes(regionSearch.toLowerCase()),
  );

  const effectiveSelectedRegion = activeRegions.some(
    (region) => region.name === selectedRegion,
  )
    ? selectedRegion
    : "";

  const filteredUnits = units.filter((u: MasterGeneric) =>
    u.name.toLowerCase().includes(unitSearch.toLowerCase()),
  );

  const filteredUpks = upks.filter((u: MasterGeneric) =>
    u.name.toLowerCase().includes(upkSearch.toLowerCase()),
  );

  const availablePembangkit = useMemo(() => {
    return Array.from(
      new Set(
        templates
          .filter((template) => {
            if (template.is_active === false) return false;
            if (
              effectiveSelectedRegion &&
              template.site_region !== effectiveSelectedRegion
            ) {
              return false;
            }
            if (selectedUnit && template.unit_name !== selectedUnit)
              return false;
            if (
              selectedUnitPelaksana &&
              template.upk_name !== selectedUnitPelaksana
            ) {
              return false;
            }
            return Boolean(template.site_name?.trim());
          })
          .map((template) => template.site_name?.trim() || ""),
      ),
    ).sort((first, second) => first.localeCompare(second, "id"));
  }, [templates, effectiveSelectedRegion, selectedUnit, selectedUnitPelaksana]);

  const effectiveSelectedPembangkit = availablePembangkit.includes(
    selectedPembangkit,
  )
    ? selectedPembangkit
    : "";

  const filteredPembangkit = availablePembangkit.filter((pembangkit) =>
    pembangkit.toLowerCase().includes(pembangkitSearch.toLowerCase()),
  );

  // Redirect if unauthorized
  useEffect(() => {
    if (!isAuthLoading && !canRead) {
      router.push("/landingpage");
    }
  }, [isAuthLoading, canRead, router]);

  if (isAuthLoading || !canRead) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <Loader2 className="animate-spin text-secondary" size={32} />
      </div>
    );
  }

  return (
    <div
      ref={fullscreenRef}
      className="relative flex h-screen overflow-hidden bg-gray-50"
    >
      <main className="flex h-full flex-1 flex-col overflow-hidden">
        <div
          className={`flex h-full flex-col overflow-hidden ${
            isFullscreen ? "p-0" : "p-4 md:p-6 lg:p-8"
          }`}
        >
          {!isFullscreen && (
            <div className="mb-4 flex shrink-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-2">
                <Link
                  href="/edit-bbm"
                  className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition-colors w-fit"
                >
                  <ArrowLeft size={16} />
                  Kembali ke Manajemen Data
                </Link>

                <div>
                  <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
                    <span>Dashboard</span>
                    <span className="text-gray-400">/</span>
                    <span>Manajemen Data BBM</span>
                    <span className="text-gray-400">/</span>
                    <span className="text-primary font-medium">
                      Kertas Kerja
                    </span>
                  </div>
                  <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                    Kertas Kerja BBM
                  </h1>
                  <p className="text-gray-600 mt-1 text-sm md:text-base">
                    Tabel rekapitulasi kertas kerja rakor BBM
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label="Buka layar penuh"
                  title="Buka layar penuh"
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-100"
                >
                  <Maximize2 size={16} aria-hidden="true" />
                  Full Screen
                </button>
                {canUpdate && (
                  <button
                    onClick={() => setIsUploadOpen(true)}
                    disabled={
                      templatesLoading ||
                      templatesError ||
                      editableSheetScopeLoading ||
                      !canUploadToAnySheet
                    }
                    title={
                      templatesLoading || editableSheetScopeLoading
                        ? "Menunggu konfigurasi Kertas Kerja selesai dimuat"
                        : templatesError
                          ? "Master Kertas Kerja gagal dimuat. Muat ulang halaman."
                          : !canUploadToAnySheet
                            ? "Tidak ada sheet Kertas Kerja yang ditugaskan untuk diedit"
                            : undefined
                    }
                    className="px-4 py-2 bg-primary text-white rounded-lg flex items-center gap-2 text-sm font-medium hover:brightness-90 transition-colors cursor-pointer shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {templatesLoading || editableSheetScopeLoading ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Upload size={16} />
                    )}
                    {templatesLoading || editableSheetScopeLoading
                      ? "Memuat Konfigurasi Kertas Kerja..."
                      : templatesError
                        ? "Master Kertas Kerja Gagal Dimuat"
                        : !canUploadToAnySheet
                          ? "Tidak Ada Sheet yang Dapat Diedit"
                          : "Upload Kertas Kerja Rakor BBM"}
                  </button>
                )}
              </div>
            </div>
          )}

          <div
            className={`flex min-h-0 flex-1 flex-col overflow-hidden bg-white ${
              isFullscreen
                ? "rounded-none border-0 p-3 shadow-none sm:p-4"
                : "rounded-xl border border-gray-100 p-4 shadow-sm"
            }`}
          >
            {/* Controls Header */}
            <div
              className={`mb-4 flex shrink-0 flex-wrap items-center gap-3 border-b border-gray-100 pb-4 ${
                isFullscreen ? "pr-12" : ""
              }`}
            >
              <div
                id="kertas-kerja-filters"
                className={`${isFiltersOpen ? "flex" : "hidden"} order-2 basis-full flex-col gap-4 rounded-xl border border-gray-200 bg-gray-50/80 p-4 sm:flex-row sm:flex-wrap sm:items-center`}
              >
                {/* Year Filter */}
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-gray-700 whitespace-nowrap">
                    Tahun:
                  </span>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                    className="pl-3 pr-8 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all duration-200 cursor-pointer appearance-none"
                    style={{
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%236b7280'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`,
                      backgroundRepeat: "no-repeat",
                      backgroundPosition: "right 0.5rem center",
                      backgroundSize: "1.25em 1.25em",
                    }}
                  >
                    {Array.from({ length: 11 }).map((_, i) => {
                      const year = new Date().getFullYear() - 5 + i;
                      return (
                        <option key={year} value={year}>
                          {year}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Region Filter */}
                <div
                  className="flex items-center gap-3 relative"
                  ref={regionRef}
                >
                  <span className="text-sm font-medium text-gray-700 whitespace-nowrap">
                    Filter Region:
                  </span>
                  <div className="relative">
                    <button
                      onClick={() =>
                        setIsRegionDropdownOpen(!isRegionDropdownOpen)
                      }
                      className="flex items-center justify-between pl-3 pr-2 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all duration-200 min-w-[160px]"
                    >
                      <span
                        className={
                          effectiveSelectedRegion
                            ? "text-gray-900"
                            : "text-gray-500"
                        }
                      >
                        {effectiveSelectedRegion || "Semua Region"}
                      </span>
                      <ChevronDown
                        size={16}
                        className={`text-gray-500 transition-transform ${isRegionDropdownOpen ? "rotate-180" : ""}`}
                      />
                    </button>

                    {isRegionDropdownOpen && (
                      <div className="absolute top-full left-0 mt-1 w-full min-w-[220px] bg-white rounded-lg shadow-lg border border-gray-100 z-50 overflow-hidden flex flex-col">
                        <div className="p-2 border-b border-gray-100 sticky top-0 bg-white">
                          <div className="relative">
                            <Search
                              size={14}
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                              type="text"
                              placeholder="Cari region..."
                              value={regionSearch}
                              onChange={(e) => setRegionSearch(e.target.value)}
                              className="w-full pl-8 pr-3 py-1.5 text-sm text-gray-900 placeholder:text-gray-500 bg-white border border-gray-300 focus:border-primary focus:ring-1 focus:ring-primary rounded-md outline-none transition-all shadow-sm"
                              autoFocus
                            />
                          </div>
                        </div>
                        <div className="max-h-[240px] overflow-y-auto p-1 custom-scrollbar">
                          <button
                            onClick={() => {
                              setSelectedRegion("");
                              setIsRegionDropdownOpen(false);
                              setRegionSearch("");
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors ${!effectiveSelectedRegion ? "bg-primary/10 text-primary font-medium" : "text-gray-700 hover:bg-gray-100"}`}
                          >
                            Semua Region
                            {!effectiveSelectedRegion && <Check size={14} />}
                          </button>
                          {filteredRegions.length === 0 ? (
                            <div className="px-3 py-4 text-center text-sm text-gray-500">
                              Region tidak ditemukan
                            </div>
                          ) : (
                            filteredRegions.map((r: MasterGeneric) => (
                              <button
                                key={r.id}
                                onClick={() => {
                                  setSelectedRegion(r.name);
                                  setIsRegionDropdownOpen(false);
                                  setRegionSearch("");
                                }}
                                className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors ${effectiveSelectedRegion === r.name ? "bg-primary/10 text-primary font-medium" : "text-gray-700 hover:bg-gray-100"}`}
                              >
                                {r.name}
                                {effectiveSelectedRegion === r.name && (
                                  <Check size={14} />
                                )}
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Unit Induk Filter */}
                <div className="flex items-center gap-3 relative" ref={unitRef}>
                  <span className="text-sm font-medium text-gray-700 whitespace-nowrap">
                    Unit Induk:
                  </span>
                  <div className="relative">
                    <button
                      onClick={() => setIsUnitDropdownOpen(!isUnitDropdownOpen)}
                      className="flex items-center justify-between pl-3 pr-2 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all duration-200 min-w-[160px]"
                    >
                      <span
                        className={
                          selectedUnit ? "text-gray-900" : "text-gray-500"
                        }
                      >
                        {selectedUnit || "Semua Unit"}
                      </span>
                      <ChevronDown
                        size={16}
                        className={`text-gray-500 transition-transform ${isUnitDropdownOpen ? "rotate-180" : ""}`}
                      />
                    </button>

                    {isUnitDropdownOpen && (
                      <div className="absolute top-full left-0 mt-1 w-full min-w-[220px] bg-white rounded-lg shadow-lg border border-gray-100 z-50 overflow-hidden flex flex-col">
                        <div className="p-2 border-b border-gray-100 sticky top-0 bg-white">
                          <div className="relative">
                            <Search
                              size={14}
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                              type="text"
                              placeholder="Cari unit induk..."
                              value={unitSearch}
                              onChange={(e) => setUnitSearch(e.target.value)}
                              className="w-full pl-8 pr-3 py-1.5 text-sm text-gray-900 placeholder:text-gray-500 bg-white border border-gray-300 focus:border-primary focus:ring-1 focus:ring-primary rounded-md outline-none transition-all shadow-sm"
                              autoFocus
                            />
                          </div>
                        </div>
                        <div className="max-h-[240px] overflow-y-auto p-1 custom-scrollbar">
                          <button
                            onClick={() => {
                              setSelectedUnit("");
                              setIsUnitDropdownOpen(false);
                              setUnitSearch("");
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors ${!selectedUnit ? "bg-primary/10 text-primary font-medium" : "text-gray-700 hover:bg-gray-100"}`}
                          >
                            Semua Unit
                            {!selectedUnit && <Check size={14} />}
                          </button>
                          {filteredUnits.length === 0 ? (
                            <div className="px-3 py-4 text-center text-sm text-gray-500">
                              Unit tidak ditemukan
                            </div>
                          ) : (
                            filteredUnits.map((u: MasterGeneric) => (
                              <button
                                key={u.id}
                                onClick={() => {
                                  setSelectedUnit(u.name);
                                  setIsUnitDropdownOpen(false);
                                  setUnitSearch("");
                                }}
                                className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors ${selectedUnit === u.name ? "bg-primary/10 text-primary font-medium" : "text-gray-700 hover:bg-gray-100"}`}
                              >
                                {u.name}
                                {selectedUnit === u.name && <Check size={14} />}
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Unit Pelaksana Filter */}
                <div className="flex items-center gap-3 relative" ref={upkRef}>
                  <span className="text-sm font-medium text-gray-700 whitespace-nowrap">
                    Unit Pelaksana:
                  </span>
                  <div className="relative">
                    <button
                      onClick={() => setIsUpkDropdownOpen(!isUpkDropdownOpen)}
                      className="flex items-center justify-between pl-3 pr-2 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all duration-200 min-w-[160px]"
                    >
                      <span
                        className={
                          selectedUnitPelaksana
                            ? "text-gray-900"
                            : "text-gray-500"
                        }
                      >
                        {selectedUnitPelaksana || "Semua Pelaksana"}
                      </span>
                      <ChevronDown
                        size={16}
                        className={`text-gray-500 transition-transform ${isUpkDropdownOpen ? "rotate-180" : ""}`}
                      />
                    </button>

                    {isUpkDropdownOpen && (
                      <div className="absolute top-full left-0 mt-1 w-full min-w-[220px] bg-white rounded-lg shadow-lg border border-gray-100 z-50 overflow-hidden flex flex-col">
                        <div className="p-2 border-b border-gray-100 sticky top-0 bg-white">
                          <div className="relative">
                            <Search
                              size={14}
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                              type="text"
                              placeholder="Cari unit pelaksana..."
                              value={upkSearch}
                              onChange={(e) => setUpkSearch(e.target.value)}
                              className="w-full pl-8 pr-3 py-1.5 text-sm text-gray-900 placeholder:text-gray-500 bg-white border border-gray-300 focus:border-primary focus:ring-1 focus:ring-primary rounded-md outline-none transition-all shadow-sm"
                              autoFocus
                            />
                          </div>
                        </div>
                        <div className="max-h-[240px] overflow-y-auto p-1 custom-scrollbar">
                          <button
                            onClick={() => {
                              setSelectedUnitPelaksana("");
                              setIsUpkDropdownOpen(false);
                              setUpkSearch("");
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors ${!selectedUnitPelaksana ? "bg-primary/10 text-primary font-medium" : "text-gray-700 hover:bg-gray-100"}`}
                          >
                            Semua Pelaksana
                            {!selectedUnitPelaksana && <Check size={14} />}
                          </button>
                          {filteredUpks.length === 0 ? (
                            <div className="px-3 py-4 text-center text-sm text-gray-500">
                              Unit pelaksana tidak ditemukan
                            </div>
                          ) : (
                            filteredUpks.map((u: MasterGeneric) => (
                              <button
                                key={u.id}
                                onClick={() => {
                                  setSelectedUnitPelaksana(u.name);
                                  setIsUpkDropdownOpen(false);
                                  setUpkSearch("");
                                }}
                                className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors ${selectedUnitPelaksana === u.name ? "bg-primary/10 text-primary font-medium" : "text-gray-700 hover:bg-gray-100"}`}
                              >
                                {u.name}
                                {selectedUnitPelaksana === u.name && (
                                  <Check size={14} />
                                )}
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Pembangkit Filter */}
                <div
                  className="flex items-center gap-3 relative"
                  ref={pembangkitRef}
                >
                  <span className="text-sm font-medium text-gray-700 whitespace-nowrap">
                    Pembangkit:
                  </span>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setIsPembangkitDropdownOpen(!isPembangkitDropdownOpen)
                      }
                      className="flex items-center justify-between pl-3 pr-2 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all duration-200 min-w-[190px]"
                    >
                      <span
                        className={
                          effectiveSelectedPembangkit
                            ? "text-gray-900"
                            : "text-gray-500"
                        }
                      >
                        {effectiveSelectedPembangkit || "Semua Pembangkit"}
                      </span>
                      <ChevronDown
                        size={16}
                        className={`text-gray-500 transition-transform ${isPembangkitDropdownOpen ? "rotate-180" : ""}`}
                      />
                    </button>

                    {isPembangkitDropdownOpen && (
                      <div className="absolute top-full left-0 mt-1 w-full min-w-[260px] bg-white rounded-lg shadow-lg border border-gray-100 z-50 overflow-hidden flex flex-col">
                        <div className="p-2 border-b border-gray-100 sticky top-0 bg-white">
                          <div className="relative">
                            <Search
                              size={14}
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                              type="text"
                              placeholder="Cari pembangkit..."
                              value={pembangkitSearch}
                              onChange={(event) =>
                                setPembangkitSearch(event.target.value)
                              }
                              className="w-full pl-8 pr-3 py-1.5 text-sm text-gray-900 placeholder:text-gray-500 bg-white border border-gray-300 focus:border-primary focus:ring-1 focus:ring-primary rounded-md outline-none transition-all shadow-sm"
                              autoFocus
                            />
                          </div>
                        </div>
                        <div className="max-h-[240px] overflow-y-auto p-1 custom-scrollbar">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPembangkit("");
                              setIsPembangkitDropdownOpen(false);
                              setPembangkitSearch("");
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors ${!effectiveSelectedPembangkit ? "bg-primary/10 text-primary font-medium" : "text-gray-700 hover:bg-gray-100"}`}
                          >
                            Semua Pembangkit
                            {!effectiveSelectedPembangkit && (
                              <Check size={14} />
                            )}
                          </button>
                          {filteredPembangkit.length === 0 ? (
                            <div className="px-3 py-4 text-center text-sm text-gray-500">
                              Pembangkit tidak ditemukan
                            </div>
                          ) : (
                            filteredPembangkit.map((pembangkit) => (
                              <button
                                type="button"
                                key={pembangkit}
                                onClick={() => {
                                  setSelectedPembangkit(pembangkit);
                                  setIsPembangkitDropdownOpen(false);
                                  setPembangkitSearch("");
                                }}
                                className={`w-full flex items-center justify-between px-3 py-2 text-left text-sm rounded-md transition-colors ${effectiveSelectedPembangkit === pembangkit ? "bg-primary/10 text-primary font-medium" : "text-gray-700 hover:bg-gray-100"}`}
                              >
                                {pembangkit}
                                {effectiveSelectedPembangkit === pembangkit && (
                                  <Check size={14} />
                                )}
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="order-1 flex bg-gray-100 p-1 rounded-lg w-fit">
                <button
                  onClick={() => setActiveTab("kertas-kerja")}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-md text-sm font-medium transition-all ${
                    activeTab === "kertas-kerja"
                      ? "bg-white text-primary shadow-sm"
                      : "text-gray-600 hover:text-gray-900 hover:bg-gray-200/50"
                  }`}
                >
                  <FileText size={16} />
                  Kertas Kerja
                </button>
                <button
                  onClick={() => setActiveTab("ringkasan")}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-md text-sm font-medium transition-all ${
                    activeTab === "ringkasan"
                      ? "bg-white text-primary shadow-sm"
                      : "text-gray-600 hover:text-gray-900 hover:bg-gray-200/50"
                  }`}
                >
                  <PieChart size={16} />
                  Ringkasan
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsFiltersOpen((isOpen) => {
                    if (isOpen) {
                      setIsRegionDropdownOpen(false);
                      setIsUnitDropdownOpen(false);
                      setIsUpkDropdownOpen(false);
                      setIsPembangkitDropdownOpen(false);
                    }
                    return !isOpen;
                  });
                }}
                aria-expanded={isFiltersOpen}
                aria-controls="kertas-kerja-filters"
                className={`order-1 ml-auto flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold shadow-sm transition-colors ${
                  isFiltersOpen
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                }`}
              >
                <SlidersHorizontal size={16} aria-hidden="true" />
                {isFiltersOpen ? "Sembunyikan Filter" : "Tampilkan Filter"}
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={`transition-transform ${isFiltersOpen ? "rotate-180" : ""}`}
                />
              </button>
            </div>

            {activeTab === "kertas-kerja" && (
              <KertasKerjaTable
                selectedRegion={effectiveSelectedRegion}
                selectedUnit={selectedUnit}
                selectedUnitPelaksana={selectedUnitPelaksana}
                selectedPembangkit={effectiveSelectedPembangkit}
                selectedYear={selectedYear}
                canUpdate={canUpdate}
                isSuperAdmin={
                  user?.roles.some(
                    (role) => role.trim().toUpperCase() === "SUPERADMIN",
                  ) ?? false
                }
                editableSheetScope={editableSheetScope}
                isEditableSheetScopeLoading={editableSheetScopeLoading}
              />
            )}
            {activeTab === "ringkasan" && (
              <RingkasanTable
                selectedRegion={effectiveSelectedRegion}
                selectedUnit={selectedUnit}
                selectedUnitPelaksana={selectedUnitPelaksana}
                selectedPembangkit={effectiveSelectedPembangkit}
                selectedYear={selectedYear}
              />
            )}
          </div>
        </div>
      </main>

      {isFullscreen && (
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label="Keluar dari layar penuh"
          title="Keluar dari layar penuh"
          className="absolute right-3 top-3 z-[60] flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 shadow-lg transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <Minimize2 size={18} aria-hidden="true" />
        </button>
      )}

      {isUploadOpen && editableSheetScope && canUploadToAnySheet && (
        <BulkUploadKertasKerjaModal
          templates={templates}
          editableSheetScope={editableSheetScope}
          setOpenModal={setIsUploadOpen}
          onSuccess={() => refetchRecords()}
        />
      )}
    </div>
  );
}
