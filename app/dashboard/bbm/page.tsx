"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import {
  Loader2,
  BarChart3,
  Download,
  Image as ImageIcon,
  FileText,
} from "lucide-react";
import * as htmlToImage from "html-to-image";
import jsPDF from "jspdf";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Rectangle,
} from "recharts";

// Shared hooks
import { useModal } from "@/app/_hooks";
import { usePrivilege } from "@/hooks/usePrivilege";
import { useAuth } from "@/components/providers/auth-provider";
import { getProjectEntryRoute } from "@/lib/project-access";
import { useRouter } from "next/navigation";

// Component imports
import FuelTypeDonutChart from "@/app/components/FuelTypeDonutChart";
import TopVolumeList from "@/app/components/TopVolumeList";
import ChartEmptyState from "@/app/components/ChartEmptyState";
import FilterAutocomplete from "@/app/components/FilterAutocomplete";
import EditBbmDataTable from "@/app/components/EditBbmDataTable";
import BbmCompositeChart from "@/app/components/BbmCompositeChart";
import PieChartDetailModal from "@/app/components/PieChartDetailModal";
import DateRangeFilter from "@/app/components/DateRangeFilter";
import NominationAchievementChart from "@/app/components/NominationAchievementChart";
import type { Periode } from "@/app/components/RealtimeChart";

// API services
import {
  useTopTbbm,
  useTopPembangkit,
  useRealizationByModa,
  useBbmMonthly,
  useNationalTrend,
} from "@/hooks/service/bbm-api";
import { useSites, type Site } from "@/hooks/service/site-api";
import { useKertasKerjaMaster } from "@/hooks/service/kertas-kerja-api";
import { getBbmMasterRegionOptions } from "./bbm-chart-filter-options";
import { NationalTrendChart } from "./components/NationalTrendChart";

// Dynamic map import
const MapBBM = dynamic(() => import("@/app/components/MapBBM"), { ssr: false });

// Chart view mode type
type ChartMode = "akumulasi" | "realisasi-moda" | "nasional";

// Helper to format date as YYYY-MM-DD in local time
function formatLocalISODate(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(date: string) {
  const [year, month, day] = date.split("-");
  return `${day}-${month}-${year}`;
}

// Helper to get current month date range
function getCurrentMonthRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    startDate: formatLocalISODate(start),
    endDate: formatLocalISODate(end),
  };
}

// Helper to get current year start date
function getCurrentYearStart() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  return formatLocalISODate(start);
}

// ---------------------------------------------------------------------------

const EmptyChartState = ({ type }: { type: "supplier" | "plant" }) => (
  <div className="flex flex-col items-center justify-center h-full text-center p-6 bg-gray-50/50 rounded-xl border border-dashed border-gray-200">
    <div className="w-12 h-12 rounded-full bg-secondary/10 flex items-center justify-center mb-4">
      <BarChart3 className="text-secondary" size={24} />
    </div>
    <h4 className="text-sm font-semibold text-gray-900 mb-1">
      {type === "supplier" ? "Pilih Pemasok" : "Pilih Pembangkit"}
    </h4>
    <p className="text-xs text-gray-500 max-w-[280px]">
      Silakan pilih {type === "supplier" ? "Pemasok (TBBM)" : "Pembangkit"}{" "}
      terlebih dahulu pada panel filter untuk menampilkan visualisasi data
      grafik.
    </p>
  </div>
);

// ---------------------------------------------------------------------------
// Custom Tooltip for Grafik Akumulasi
// ---------------------------------------------------------------------------

const CustomRoundedTopBar = (props: any) => {
  const { x, y, width, height, fill, payload, dataKey, productOptions } = props;

  if (!height || height === 0) return null;

  const metric = dataKey.split("_")[1];
  let isTop = false;

  for (let i = productOptions.length - 1; i >= 0; i--) {
    const prod = productOptions[i];
    const val = payload[`${prod}_${metric}`];
    if (val && val > 0) {
      if (`${prod}_${metric}` === dataKey) {
        isTop = true;
      }
      break;
    }
  }

  const radius: [number, number, number, number] = isTop
    ? [6, 6, 0, 0]
    : [0, 0, 0, 0];

  return (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={height}
      fill={fill}
      radius={radius}
    />
  );
};

const CustomXAxisTick = ({ x, y, payload }: any) => {
  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={0}
        y={15}
        fontSize={11}
        textAnchor="end"
        fill="#6b7280"
        className="font-medium"
        transform="rotate(-45)"
      >
        {payload.value}
      </text>
    </g>
  );
};

const getProductColor = (product: string) => {
  const colors: Record<string, string> = {
    HSD: "#3b82f6", // blue
    B35: "#10b981", // emerald
    B30: "#84cc16", // lime
    B40: "#22c55e", // green
    MFO: "#f97316", // orange, matching Grafik Penyaluran
    LSFO: "#f59e0b", // amber
    HSFO: "#db2777", // pink
    IDO: "#8b5cf6", // purple
  };
  return colors[product.toUpperCase()] || "#6b7280";
};

interface AccumulationTooltipPayloadEntry {
  name: string;
  value: number;
  color: string;
  dataKey: string;
  payload: any;
}

function AccumulationTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: AccumulationTooltipPayloadEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  const activeEntry = payload[0];
  const data = activeEntry.payload;
  const metric = activeEntry.dataKey.split("_").pop();
  const activeDataType =
    metric === "nominasi"
      ? "Nominasi"
      : metric === "realisasi"
        ? "Penyaluran"
        : metric === "penerimaan"
          ? "Penerimaan"
          : metric === "renominasi"
            ? "Renominasi"
            : metric === "pemakaian"
              ? "Pemakaian"
              : null;

  return (
    <div className="bg-white/95 backdrop-blur rounded-lg shadow-lg border border-gray-200 px-4 py-3 text-sm min-w-[300px]">
      <p className="font-semibold text-gray-900 mb-3 border-b border-gray-100 pb-2">
        {label}
      </p>

      <div className="grid grid-cols-2 gap-4">
        {/* Nominasi */}
        {activeDataType === "Nominasi" && (
          <div>
            <p className="text-xs font-bold text-gray-500 mb-1">Nominasi</p>
            <div className="space-y-1">
              {Object.keys(data)
                .filter((k) => k.endsWith("_nominasi") && data[k] > 0)
                .map((k) => {
                  const product = k.replace("_nominasi", "");
                  return (
                    <div
                      key={k}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: getProductColor(product) }}
                        />
                        <span className="text-gray-600">{product}</span>
                      </div>
                      <span className="font-semibold text-gray-900">
                        {data[k].toLocaleString("id-ID", {
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  );
                })}
              <div className="pt-1 mt-1 border-t border-gray-100 flex justify-between text-xs font-bold text-gray-800">
                <span>Total</span>
                <span>
                  {data.nominasi.toLocaleString("id-ID", {
                    maximumFractionDigits: 2,
                  })}{" "}
                  KL
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Penyaluran */}
        {activeDataType === "Penyaluran" && (
          <div>
            <p className="text-xs font-bold text-gray-500 mb-1">Penyaluran</p>
            <div className="space-y-1">
              {Object.keys(data)
                .filter((k) => k.endsWith("_realisasi") && data[k] > 0)
                .map((k) => {
                  const product = k.replace("_realisasi", "");
                  return (
                    <div
                      key={k}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: getProductColor(product) }}
                        />
                        <span className="text-gray-600">{product}</span>
                      </div>
                      <span className="font-semibold text-gray-900">
                        {data[k].toLocaleString("id-ID", {
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  );
                })}
              <div className="pt-1 mt-1 border-t border-gray-100 flex justify-between text-xs font-bold text-gray-800">
                <span>Total</span>
                <span>
                  {data.realisasi.toLocaleString("id-ID", {
                    maximumFractionDigits: 2,
                  })}{" "}
                  KL
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Penerimaan */}
        {activeDataType === "Penerimaan" && (
          <div>
            <p className="text-xs font-bold text-gray-500 mb-1">Penerimaan</p>
            <div className="space-y-1">
              {Object.keys(data)
                .filter((k) => k.endsWith("_penerimaan") && data[k] > 0)
                .map((k) => {
                  const product = k.replace("_penerimaan", "");
                  return (
                    <div
                      key={k}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: getProductColor(product) }}
                        />
                        <span className="text-gray-600">{product}</span>
                      </div>
                      <span className="font-semibold text-gray-900">
                        {data[k].toLocaleString("id-ID", {
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  );
                })}
              <div className="pt-1 mt-1 border-t border-gray-100 flex justify-between text-xs font-bold text-gray-800">
                <span>Total</span>
                <span>
                  {data.penerimaan.toLocaleString("id-ID", {
                    maximumFractionDigits: 2,
                  })}{" "}
                  KL
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Renominasi */}
        {activeDataType === "Renominasi" && (
          <div>
            <p className="text-xs font-bold text-gray-500 mb-1">Renominasi</p>
            <div className="space-y-1">
              {Object.keys(data)
                .filter((k) => k.endsWith("_renominasi") && data[k] > 0)
                .map((k) => {
                  const product = k.replace("_renominasi", "");
                  return (
                    <div
                      key={k}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: getProductColor(product) }}
                        />
                        <span className="text-gray-600">{product}</span>
                      </div>
                      <span className="font-semibold text-gray-900">
                        {data[k].toLocaleString("id-ID", {
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  );
                })}
              <div className="pt-1 mt-1 border-t border-gray-100 flex justify-between text-xs font-bold text-gray-800">
                <span>Total</span>
                <span>
                  {(data.renominasi || 0).toLocaleString("id-ID", {
                    maximumFractionDigits: 2,
                  })}{" "}
                  KL
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Pemakaian */}
        {activeDataType === "Pemakaian" && (
          <div>
            <p className="text-xs font-bold text-gray-500 mb-1">Pemakaian</p>
            <div className="space-y-1">
              {Object.keys(data)
                .filter((k) => k.endsWith("_pemakaian") && data[k] > 0)
                .map((k) => {
                  const product = k.replace("_pemakaian", "");
                  return (
                    <div
                      key={k}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: getProductColor(product) }}
                        />
                        <span className="text-gray-600">{product}</span>
                      </div>
                      <span className="font-semibold text-gray-900">
                        {data[k].toLocaleString("id-ID", {
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  );
                })}
              <div className="pt-1 mt-1 border-t border-gray-100 flex justify-between text-xs font-bold text-gray-800">
                <span>Total</span>
                <span>
                  {data.pemakaian.toLocaleString("id-ID", {
                    maximumFractionDigits: 2,
                  })}{" "}
                  KL
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export default function Home() {
  const router = useRouter();
  const { hasPrivilege } = usePrivilege();
  const { isLoading: isAuthLoading } = useAuth();

  const canRead = hasPrivilege("dashboard", "READ");
  const fallbackRoute = getProjectEntryRoute("bbm", hasPrivilege);

  const { isOpen, open, close } = useModal();
  const [filterType, setFilterType] = useState<string | null>("TBBM");
  const chartRef = useRef<HTMLDivElement>(null);

  const handleExportImage = async () => {
    if (!chartRef.current) return;
    try {
      const dataUrl = await htmlToImage.toPng(chartRef.current, {
        backgroundColor: "#ffffff",
        pixelRatio: 2,
      });
      const link = document.createElement("a");
      link.download = `grafik-bbm-${formatLocalISODate(new Date())}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("Failed to export image", err);
    }
  };

  const handleExportPDF = async () => {
    if (!chartRef.current) return;
    try {
      const canvas = await htmlToImage.toCanvas(chartRef.current, {
        backgroundColor: "#ffffff",
        pixelRatio: 2,
      });
      const imgData = canvas.toDataURL("image/png");

      const pdf = new jsPDF("l", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

      pdf.addImage(imgData, "PNG", 0, 10, pdfWidth, pdfHeight);
      pdf.save(`grafik-bbm-${formatLocalISODate(new Date())}.pdf`);
    } catch (err) {
      console.error("Failed to export PDF", err);
    }
  };

  // Chart mode toggle
  const [chartMode, setChartMode] = useState<ChartMode>("akumulasi");
  const [nationalTrendType, setNationalTrendType] = useState<
    "penyaluran" | "pemakaian"
  >("penyaluran");
  const [nationalCategory, setNationalCategory] =
    useState<string>("BBM Per Year");
  const [nationalModeGrafik, setNationalModeGrafik] = useState<string | null>(
    "Region",
  );

  // Date range states
  const { startDate: initialStart, endDate: initialEnd } = useMemo(
    () => getCurrentMonthRange(),
    [],
  );
  const initialYearStart = useMemo(() => getCurrentYearStart(), []);

  const [distributionStartDate, setDistributionStartDate] =
    useState(initialStart);
  const [distributionEndDate, setDistributionEndDate] = useState(initialEnd);
  const [distributionModa, setDistributionModa] = useState<string | null>(null);

  const [nominationStartDate, setNominationStartDate] = useState(initialStart);
  const [nominationEndDate, setNominationEndDate] = useState(initialEnd);

  const [topSuppliersStart, setTopSuppliersStart] = useState(initialStart);
  const [topSuppliersEnd, setTopSuppliersEnd] = useState(initialEnd);
  const [topSuppliersProduct, setTopSuppliersProduct] = useState<string | null>(
    null,
  );
  const [topSuppliersModa, setTopSuppliersModa] = useState<string | null>(null);

  const [topPlantsStart, setTopPlantsStart] = useState(initialStart);
  const [topPlantsEnd, setTopPlantsEnd] = useState(initialEnd);
  const [topPlantsProduct, setTopPlantsProduct] = useState<string | null>(null);
  const [topPlantsModa, setTopPlantsModa] = useState<string | null>(null);

  const formattedNominationPeriod = useMemo(() => {
    try {
      if (!nominationStartDate || !nominationEndDate) return "";
      const formatMonth = (value: string) =>
        new Date(`${value.substring(0, 7)}-01T00:00:00`).toLocaleDateString(
          "id-ID",
          { month: "long", year: "numeric" },
        );
      const start = formatMonth(nominationStartDate);
      const end = formatMonth(nominationEndDate);
      return start === end ? start : `${start} - ${end}`;
    } catch {
      const start = nominationStartDate.substring(0, 7);
      const end = nominationEndDate.substring(0, 7);
      return start === end ? start : `${start} - ${end}`;
    }
  }, [nominationStartDate, nominationEndDate]);

  const formattedTopSuppliersPeriod = useMemo(() => {
    try {
      if (!topSuppliersStart || !topSuppliersEnd) return "";
      const start = new Date(
        topSuppliersStart + "T00:00:00",
      ).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
      const end = new Date(topSuppliersEnd + "T00:00:00").toLocaleDateString(
        "id-ID",
        {
          day: "numeric",
          month: "short",
          year: "numeric",
        },
      );
      return `${start} - ${end}`;
    } catch {
      return `${topSuppliersStart} - ${topSuppliersEnd}`;
    }
  }, [topSuppliersStart, topSuppliersEnd]);

  const formattedTopPlantsPeriod = useMemo(() => {
    try {
      if (!topPlantsStart || !topPlantsEnd) return "";
      const start = new Date(topPlantsStart + "T00:00:00").toLocaleDateString(
        "id-ID",
        {
          day: "numeric",
          month: "short",
          year: "numeric",
        },
      );
      const end = new Date(topPlantsEnd + "T00:00:00").toLocaleDateString(
        "id-ID",
        {
          day: "numeric",
          month: "short",
          year: "numeric",
        },
      );
      return `${start} - ${end}`;
    } catch {
      return `${topPlantsStart} - ${topPlantsEnd}`;
    }
  }, [topPlantsStart, topPlantsEnd]);
  // Filter Grafik states
  const [graphicRegion, setGraphicRegion] = useState<string[]>([]);
  const [graphicUnit, setGraphicUnit] = useState<string[]>([]);
  const [graphicUpk, setGraphicUpk] = useState<string[]>([]);
  const [graphicKit, setGraphicKit] = useState<string[]>([]);
  const [graphicPlant, setGraphicPlant] = useState<string[]>([]);
  const [graphicSupplier, setGraphicSupplier] = useState<string[]>([]);
  const [graphicStart, setGraphicStart] = useState<string>(initialStart);
  const [graphicEnd, setGraphicEnd] = useState<string>(initialEnd);
  const [graphicProduct, setGraphicProduct] = useState<string[]>([]);
  const [graphicModa, setGraphicModa] = useState<string[]>([]);
  const [graphicJenisData, setGraphicJenisData] = useState<string[]>([]);

  type GraphicXAxisMode =
    | "Waktu"
    | "Pembangkit"
    | "Pemasok"
    | "Jenis KIT"
    | "Instansi/Unit"
    | "UPK"
    | "Region"
    | "Moda Transportasi";
  const [graphicXAxisMode, setGraphicXAxisMode] =
    useState<GraphicXAxisMode>("Waktu");

  // Interval and Period for Realisasi per Moda
  const [graphicPeriod, setGraphicPeriod] = useState<Periode>("1M");
  const [graphicIntervalMode, setGraphicIntervalMode] = useState<
    "Hari" | "Bulan" | "Tahun"
  >("Hari");

  // 2. Fetch Top 5 TBBM Performer List
  const { data: topTbbmData = [] } = useTopTbbm({
    startDate: topSuppliersStart,
    endDate: topSuppliersEnd,
    product: topSuppliersProduct || undefined,
    moda: topSuppliersModa || undefined,
  });

  const topSuppliersList = useMemo(() => {
    return topTbbmData.map((item) => ({
      name: item.name,
      volume: item.totalVolume,
    }));
  }, [topTbbmData]);

  // 3. Fetch Top 5 Pembangkit Performer List
  const { data: topPembangkitData = [] } = useTopPembangkit({
    startDate: topPlantsStart,
    endDate: topPlantsEnd,
    product: topPlantsProduct || undefined,
    moda: topPlantsModa || undefined,
  });

  const topPembangkitList = useMemo(() => {
    return topPembangkitData.map((item) => ({
      name: item.name,
      volume: item.totalVolume,
    }));
  }, [topPembangkitData]);

  // Fetch reports data for bottom table
  const { data: bbmMonthlyData, isLoading: isBbmMonthlyLoading } =
    useBbmMonthly();

  const { data: nationalTrendData, isLoading: isNationalTrendLoading } =
    useNationalTrend(
      graphicJenisData.length > 0 ? graphicJenisData : undefined,
      nationalCategory || "BBM Per Year",
      graphicStart,
      graphicEnd,
      graphicRegion.length > 0 ? graphicRegion.join(",") : null,
      graphicUnit.length > 0 ? graphicUnit.join(",") : null,
      graphicUpk.length > 0 ? graphicUpk.join(",") : null,
      graphicModa.length > 0 ? graphicModa.join(",") : null,
      graphicXAxisMode === "Instansi/Unit" ? "Instansi" : graphicXAxisMode,
      graphicKit.length > 0 ? graphicKit.join(",") : null,
      graphicPlant.length > 0 ? graphicPlant.join(",") : null,
      graphicSupplier.length > 0 ? graphicSupplier.join(",") : null,
      graphicProduct.length > 0 ? graphicProduct.join(",") : null,
    );

  // 1. Card Volume BBM Donut Chart from Kertas Kerja Rakor receipts
  const dataPieChart = useMemo(() => {
    if (!bbmMonthlyData) return [];

    const startMonth = distributionStartDate
      ? distributionStartDate.substring(0, 7)
      : null;
    const endMonth = distributionEndDate
      ? distributionEndDate.substring(0, 7)
      : null;

    const filtered = bbmMonthlyData.filter((record) => {
      const recordMonth = record.reportDate
        ? record.reportDate.substring(0, 7)
        : null;
      if (startMonth && recordMonth && recordMonth < startMonth) return false;
      if (endMonth && recordMonth && recordMonth > endMonth) return false;
      if (distributionModa && record.moda !== distributionModa) return false;
      return true;
    });

    const groups: Record<
      string,
      { value: number; modaPenerimaan: Record<string, number> }
    > = {};

    filtered.forEach((record) => {
      // Group Kertas Kerja Rakor receipts by TBBM or Pembangkit.
      const key =
        filterType === "TBBM"
          ? record.tbbm || "Tidak Tersedia Data"
          : record.pembangkit || "Tidak Tersedia Data";

      const value = record.receipt || 0;
      const moda = record.moda || "Lainnya";

      if (!groups[key]) {
        groups[key] = { value: 0, modaPenerimaan: {} };
      }
      groups[key].value += value;

      if (!groups[key].modaPenerimaan[moda]) {
        groups[key].modaPenerimaan[moda] = 0;
      }
      groups[key].modaPenerimaan[moda] += value;
    });

    return Object.entries(groups)
      .map(([name, data]) => ({
        name,
        value: data.value,
        modaPenerimaan: data.modaPenerimaan,
      }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value); // Sort descending
  }, [
    bbmMonthlyData,
    filterType,
    distributionStartDate,
    distributionEndDate,
    distributionModa,
  ]);

  // Data for Pencapaian Nominasi from Kertas Kerja Rakor
  const nominationData = useMemo(() => {
    if (!bbmMonthlyData) return { nominasi: 0, penerimaan: 0, pemakaian: 0 };

    const startMonth = nominationStartDate
      ? nominationStartDate.substring(0, 7)
      : null;
    const endMonth = nominationEndDate
      ? nominationEndDate.substring(0, 7)
      : null;

    let nominasi = 0;
    let penerimaan = 0;
    let pemakaian = 0;

    const filtered = bbmMonthlyData.filter((record) => {
      const recordMonth = record.reportDate
        ? record.reportDate.substring(0, 7)
        : null;
      if (startMonth && recordMonth && recordMonth < startMonth) return false;
      if (endMonth && recordMonth && recordMonth > endMonth) return false;
      return true;
    });

    filtered.forEach((record) => {
      nominasi += record.nomination || 0;
      penerimaan += record.receipt || 0;
      pemakaian += record.usage || 0;
    });

    return { nominasi, penerimaan, pemakaian };
  }, [bbmMonthlyData, nominationStartDate, nominationEndDate]);

  const { data: tbbmData } = useSites({ type: "PEMASOK", commodity: "BBM" });
  const { data: pembangkitData } = useSites({
    type: "PEMBANGKIT",
    commodity: "BBM",
  });

  const { data: masterRegionData } = useKertasKerjaMaster(
    "master_region",
    "BBM",
  );
  const { data: masterUnitData } = useKertasKerjaMaster("master_unit");
  const { data: masterUpkData } = useKertasKerjaMaster("master_unit_pelaksana");
  const { data: masterKitData } = useKertasKerjaMaster("master_jenis_kit");
  const { data: masterProductData } = useKertasKerjaMaster(
    "master_product",
    "BBM",
  );
  const { data: masterModaData } = useKertasKerjaMaster("master_moda");

  // Region options must come only from Data Master > Master Region BBM.
  const filterRegionOptions = useMemo(
    () => getBbmMasterRegionOptions(masterRegionData),
    [masterRegionData],
  );

  const filterPlantOptions = useMemo(() => {
    if (!pembangkitData) return [];
    let data = pembangkitData;
    if (graphicRegion.length > 0)
      data = data.filter((p) => graphicRegion.includes(p.region || ""));

    const selectedUnitIds =
      graphicUnit.length > 0
        ? masterUnitData
            ?.filter((u) => graphicUnit.includes(u.name))
            .map((u) => u.id) || []
        : [];
    const selectedUpkIds =
      graphicUpk.length > 0
        ? masterUpkData
            ?.filter((u) => graphicUpk.includes(u.name))
            .map((u) => u.id) || []
        : [];
    const selectedKitIds =
      graphicKit.length > 0
        ? masterKitData
            ?.filter((k) => graphicKit.includes(k.name))
            .map((k) => k.id) || []
        : [];

    if (selectedUnitIds.length > 0)
      data = data.filter((p) => selectedUnitIds.includes(p.unit_id || ""));
    if (selectedUpkIds.length > 0)
      data = data.filter((p) => selectedUpkIds.includes(p.upk_id || ""));
    if (selectedKitIds.length > 0)
      data = data.filter((p) => selectedKitIds.includes(p.kit_id || ""));

    return Array.from(new Set(data.map((p) => p.name))).sort();
  }, [
    pembangkitData,
    graphicRegion,
    graphicUnit,
    graphicUpk,
    graphicKit,
    masterUnitData,
    masterUpkData,
    masterKitData,
  ]);

  const filterSupplierOptions = useMemo(() => {
    if (!tbbmData || !bbmMonthlyData) return [];

    const hasPlantFilters =
      graphicRegion.length > 0 ||
      graphicUnit.length > 0 ||
      graphicUpk.length > 0 ||
      graphicKit.length > 0 ||
      graphicPlant.length > 0;

    if (!hasPlantFilters) {
      return Array.from(
        new Set(tbbmData.map((supplier) => supplier.name)),
      ).sort();
    }

    const selectedPlants =
      graphicPlant.length > 0 ? graphicPlant : filterPlantOptions;
    const selectedPlantSet = new Set(selectedPlants);
    const validSuppliers = new Set<string>();

    bbmMonthlyData.forEach((record) => {
      if (selectedPlantSet.has(record.pembangkit) && record.tbbm) {
        validSuppliers.add(record.tbbm);
      }
    });

    return Array.from(validSuppliers).sort();
  }, [
    tbbmData,
    bbmMonthlyData,
    graphicRegion,
    graphicUnit,
    graphicUpk,
    graphicKit,
    graphicPlant,
    filterPlantOptions,
  ]);

  const filterProductOptions = useMemo(() => {
    if (!masterProductData) return [];
    return masterProductData.map((p) => p.name).sort();
  }, [masterProductData]);

  // Moda options must come only from Data Master > Master Moda.
  const filterModaOptions = useMemo(() => {
    if (!masterModaData) return [];
    return masterModaData.map((moda) => moda.name).sort();
  }, [masterModaData]);

  const filterUnitOptions = useMemo(() => {
    if (!masterUnitData || !pembangkitData) return [];
    const plantUnitIds = new Set(
      pembangkitData.map((plant) => plant.unit_id).filter(Boolean),
    );
    return masterUnitData
      .filter((unit) => plantUnitIds.has(unit.id))
      .map((unit) => unit.name)
      .sort();
  }, [masterUnitData, pembangkitData]);

  const filterUpkOptions = useMemo(() => {
    if (!masterUpkData || !pembangkitData) return [];
    const plantUpkIds = new Set(
      pembangkitData.map((plant) => plant.upk_id).filter(Boolean),
    );
    return masterUpkData
      .filter((upk) => plantUpkIds.has(upk.id))
      .map((upk) => upk.name)
      .sort();
  }, [masterUpkData, pembangkitData]);

  const filterKitOptions = useMemo(() => {
    if (!masterKitData || !pembangkitData) return [];
    const plantKitIds = new Set(
      pembangkitData.map((plant) => plant.kit_id).filter(Boolean),
    );
    return masterKitData
      .filter((kit) => plantKitIds.has(kit.id))
      .map((kit) => kit.name)
      .sort();
  }, [masterKitData, pembangkitData]);

  // 4. Grafik BBM Bar Chart (Real Data)
  const barChartData = useMemo(() => {
    if (!bbmMonthlyData) return [];

    const plantLookup = new Map<string, Site>();
    if (pembangkitData) {
      pembangkitData.forEach((p) => plantLookup.set(p.name, p));
    }
    const selectedUnitIds =
      graphicUnit.length > 0
        ? masterUnitData
            ?.filter((u) => graphicUnit.includes(u.name))
            .map((u) => u.id) || []
        : [];
    const selectedUpkIds =
      graphicUpk.length > 0
        ? masterUpkData
            ?.filter((u) => graphicUpk.includes(u.name))
            .map((u) => u.id) || []
        : [];
    const selectedKitIds =
      graphicKit.length > 0
        ? masterKitData
            ?.filter((k) => graphicKit.includes(k.name))
            .map((k) => k.id) || []
        : [];

    const filtered = bbmMonthlyData.filter((record) => {
      if (
        graphicRegion.length > 0 &&
        !filterPlantOptions.includes(record.pembangkit)
      )
        return false;
      if (
        selectedUnitIds.length > 0 ||
        selectedUpkIds.length > 0 ||
        selectedKitIds.length > 0
      ) {
        const plantInfo = plantLookup.get(record.pembangkit);
        if (!plantInfo) return false;
        if (
          selectedUnitIds.length > 0 &&
          !selectedUnitIds.includes(plantInfo.unit_id || "")
        )
          return false;
        if (
          selectedUpkIds.length > 0 &&
          !selectedUpkIds.includes(plantInfo.upk_id || "")
        )
          return false;
        if (
          selectedKitIds.length > 0 &&
          !selectedKitIds.includes(plantInfo.kit_id || "")
        )
          return false;
      }
      if (graphicSupplier.length > 0 && !graphicSupplier.includes(record.tbbm))
        return false;
      if (graphicPlant.length > 0 && !graphicPlant.includes(record.pembangkit))
        return false;
      if (graphicProduct.length > 0 && !graphicProduct.includes(record.product))
        return false;
      if (graphicModa.length > 0 && !graphicModa.includes(record.moda || ""))
        return false;

      const startMonth = graphicStart ? graphicStart.substring(0, 7) : null;
      const endMonth = graphicEnd ? graphicEnd.substring(0, 7) : null;
      const recordMonth = record.reportDate
        ? record.reportDate.substring(0, 7)
        : null;

      if (startMonth && recordMonth && recordMonth < startMonth) return false;
      if (endMonth && recordMonth && recordMonth > endMonth) return false;

      return true;
    });

    const monthlyGroups: Record<
      string,
      {
        reportDate: string;
        tbbm: string;
        pembangkit: string;
        product: string;
        jenis_kit: string;
        instansi_unit: string;
        upk: string;
        region: string;
        nominasi: number;
        realisasi: number;
        penerimaan: number;
        renominasi: number;
        pemakaian: number;
        modaRealisasi: Record<string, number>;
      }
    > = {};

    filtered.forEach((record) => {
      const groupKey = `${record.reportDate}|${record.tbbm}|${record.pembangkit}|${record.product}`;
      const moda = record.moda || "Lainnya";
      const realization = record.realization || 0;

      if (!monthlyGroups[groupKey]) {
        monthlyGroups[groupKey] = {
          reportDate: record.reportDate,
          tbbm: record.tbbm || "",
          pembangkit: record.pembangkit || "",
          product: record.product || "",
          jenis_kit: record.jenis_kit || "",
          instansi_unit: record.instansi_unit || "",
          upk: record.upk || "",
          region: record.region || "",
          nominasi: record.nomination || 0,
          realisasi: record.realization || 0,
          penerimaan: record.receipt || 0,
          renominasi: record.renomination || 0,
          pemakaian: record.usage || 0,
          modaRealisasi: { [moda]: realization },
        };
      } else {
        monthlyGroups[groupKey].nominasi = Math.max(
          monthlyGroups[groupKey].nominasi,
          record.nomination || 0,
        );
        monthlyGroups[groupKey].realisasi += record.realization || 0;
        monthlyGroups[groupKey].penerimaan = Math.max(
          monthlyGroups[groupKey].penerimaan,
          record.receipt || 0,
        );
        monthlyGroups[groupKey].renominasi = Math.max(
          monthlyGroups[groupKey].renominasi,
          record.renomination || 0,
        );
        monthlyGroups[groupKey].pemakaian = Math.max(
          monthlyGroups[groupKey].pemakaian,
          record.usage || 0,
        );
        if (!monthlyGroups[groupKey].modaRealisasi[moda]) {
          monthlyGroups[groupKey].modaRealisasi[moda] = 0;
        }
        monthlyGroups[groupKey].modaRealisasi[moda] += realization;
      }
    });

    const chartGroups: Record<
      string,
      {
        name: string;
        supplier: string;
        plant: string;
        nominasi: number;
        realisasi: number;
        penerimaan: number;
        renominasi: number;
        pemakaian: number;
        modaRealisasi: Record<string, number>;
        [key: string]: any;
      }
    > = {};

    if (graphicXAxisMode === "Moda Transportasi") {
      filtered.forEach((record) => {
        const name = record.moda || "Lainnya";
        if (!chartGroups[name]) {
          chartGroups[name] = {
            name,
            supplier: record.tbbm || "",
            plant: record.pembangkit || "",
            nominasi: 0,
            realisasi: 0,
            penerimaan: 0,
            renominasi: 0,
            pemakaian: 0,
            modaRealisasi: {},
          };
        }
        chartGroups[name].nominasi += record.nomination || 0;
        chartGroups[name].realisasi += record.realization || 0;
        chartGroups[name].penerimaan += record.receipt || 0;
        chartGroups[name].renominasi += record.renomination || 0;
        chartGroups[name].pemakaian += record.usage || 0;

        const pNom = `${record.product}_nominasi`;
        const pReal = `${record.product}_realisasi`;
        const pPen = `${record.product}_penerimaan`;
        const pRen = `${record.product}_renominasi`;
        const pPem = `${record.product}_pemakaian`;

        chartGroups[name][pNom] =
          (chartGroups[name][pNom] || 0) + (record.nomination || 0);
        chartGroups[name][pReal] =
          (chartGroups[name][pReal] || 0) + (record.realization || 0);
        chartGroups[name][pPen] =
          (chartGroups[name][pPen] || 0) + (record.receipt || 0);
        chartGroups[name][pRen] =
          (chartGroups[name][pRen] || 0) + (record.renomination || 0);
        chartGroups[name][pPem] =
          (chartGroups[name][pPem] || 0) + (record.usage || 0);
      });
    } else {
      Object.values(monthlyGroups).forEach((record) => {
        let name = "Tidak Tersedia Data";
        if (graphicXAxisMode === "Waktu") {
          name = record.reportDate || "Tidak Tersedia Data";
        } else if (graphicXAxisMode === "Pembangkit") {
          name = record.pembangkit || "Tidak Tersedia Data";
        } else if (graphicXAxisMode === "Pemasok") {
          name = record.tbbm || "Tidak Tersedia Data";
        } else if (graphicXAxisMode === "Jenis KIT") {
          name = record.jenis_kit || "Tidak Tersedia Data";
        } else if (graphicXAxisMode === "Instansi/Unit") {
          name = record.instansi_unit || "Tidak Tersedia Data";
        } else if (graphicXAxisMode === "UPK") {
          name = record.upk || "Tidak Tersedia Data";
        } else if (graphicXAxisMode === "Region") {
          name = record.region || "Tidak Tersedia Data";
        }

        if (!chartGroups[name]) {
          chartGroups[name] = {
            name,
            supplier: record.tbbm,
            plant: record.pembangkit,
            nominasi: 0,
            realisasi: 0,
            penerimaan: 0,
            renominasi: 0,
            pemakaian: 0,
            modaRealisasi: {},
          };
        }

        chartGroups[name].nominasi += record.nominasi;
        chartGroups[name].realisasi += record.realisasi;
        chartGroups[name].penerimaan += record.penerimaan;
        chartGroups[name].renominasi += record.renominasi;
        chartGroups[name].pemakaian += record.pemakaian;

        Object.entries(record.modaRealisasi).forEach(([m, val]) => {
          chartGroups[name].modaRealisasi[m] =
            (chartGroups[name].modaRealisasi[m] || 0) + val;
        });

        const pNom = `${record.product}_nominasi`;
        const pReal = `${record.product}_realisasi`;
        const pPen = `${record.product}_penerimaan`;
        const pRen = `${record.product}_renominasi`;
        const pPem = `${record.product}_pemakaian`;

        chartGroups[name][pNom] =
          (chartGroups[name][pNom] || 0) + record.nominasi;
        chartGroups[name][pReal] =
          (chartGroups[name][pReal] || 0) + record.realisasi;
        chartGroups[name][pPen] =
          (chartGroups[name][pPen] || 0) + record.penerimaan;
        chartGroups[name][pRen] =
          (chartGroups[name][pRen] || 0) + record.renominasi;
        chartGroups[name][pPem] =
          (chartGroups[name][pPem] || 0) + record.pemakaian;
      });
    }

    const sortedData = Object.values(chartGroups).sort((a, b) => {
      if (a.name === "Tidak Tersedia Data") return 1;
      if (b.name === "Tidak Tersedia Data") return -1;
      return a.name.localeCompare(b.name);
    });

    return sortedData;
  }, [
    bbmMonthlyData,
    graphicXAxisMode,
    graphicSupplier,
    graphicPlant,
    graphicStart,
    graphicEnd,
    graphicRegion,
    graphicProduct,
    graphicModa,
    graphicUnit,
    graphicUpk,
    graphicKit,
    masterUnitData,
    masterUpkData,
    masterKitData,
    pembangkitData,
    filterPlantOptions,
  ]);

  // 5. Composite chart data (realization by moda)
  const { data: realizationByModaData, isLoading: isRealizationByModaLoading } =
    useRealizationByModa(
      {
        startDate: graphicStart,
        endDate: graphicEnd,
        product:
          graphicProduct.length > 0 ? graphicProduct.join(",") : undefined,
        moda: graphicModa.length > 0 ? graphicModa.join(",") : undefined,
        tbbm:
          graphicSupplier.length > 0 ? graphicSupplier.join(",") : undefined,
        pembangkit:
          graphicPlant.length > 0
            ? graphicPlant.join(",")
            : graphicRegion.length > 0 ||
                graphicUnit.length > 0 ||
                graphicUpk.length > 0 ||
                graphicKit.length > 0
              ? filterPlantOptions.join(",")
              : undefined,
        interval:
          graphicIntervalMode === "Hari"
            ? "day"
            : graphicIntervalMode === "Bulan"
              ? "month"
              : "year",
        groupBy:
          graphicXAxisMode === "Waktu"
            ? "time"
            : graphicXAxisMode === "Jenis KIT"
              ? "jenis_kit"
              : graphicXAxisMode === "Pembangkit"
                ? "pembangkit"
                : graphicXAxisMode === "Instansi/Unit"
                  ? "instansi_unit"
                  : graphicXAxisMode === "UPK"
                    ? "upk"
                    : graphicXAxisMode === "Region"
                      ? "region"
                      : graphicXAxisMode === "Moda Transportasi"
                        ? "moda"
                        : graphicXAxisMode === "Pemasok"
                          ? "pemasok"
                          : "time",
      },
      {
        enabled:
          chartMode === "realisasi-moda"
            ? true
            : graphicSupplier.length > 0 || graphicPlant.length > 0,
      },
    );

  const isBarChartEmpty = useMemo(() => {
    if (barChartData.length === 0) return true;
    if (
      barChartData.length === 1 &&
      barChartData[0].name === "Tidak Tersedia Data"
    )
      return true;

    const selectedTypes =
      graphicJenisData.length > 0
        ? graphicJenisData
        : ["Nominasi", "Penyaluran", "Penerimaan", "Renominasi", "Pemakaian"];

    let totalValue = 0;
    for (const item of barChartData) {
      if (selectedTypes.includes("Nominasi")) totalValue += item.nominasi || 0;
      if (selectedTypes.includes("Penyaluran"))
        totalValue += item.realisasi || 0;
      if (selectedTypes.includes("Penerimaan"))
        totalValue += item.penerimaan || 0;
      if (selectedTypes.includes("Renominasi"))
        totalValue += item.renominasi || 0;
      if (selectedTypes.includes("Pemakaian"))
        totalValue += item.pemakaian || 0;
    }

    return totalValue === 0;
  }, [barChartData, graphicJenisData]);

  // Redirect to the first BBM page the user may read when Beranda is unavailable.
  useEffect(() => {
    if (!isAuthLoading && !canRead) {
      router.replace(fallbackRoute ?? "/landingpage");
    }
  }, [isAuthLoading, canRead, fallbackRoute, router]);

  // Reset X-Axis mode to Waktu if switching to Nasional (Grafik Tren)
  useEffect(() => {
    if (chartMode === "nasional" && graphicXAxisMode !== "Waktu") {
      setGraphicXAxisMode("Waktu");
    }
  }, [chartMode, graphicXAxisMode]);

  if (isAuthLoading || !canRead) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <Loader2 className="animate-spin text-secondary" size={32} />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      <main className="flex-1 overflow-auto">
        <div className="p-4 md:p-6 lg:p-8">
          {/* Header */}
          <div className="mb-6 md:mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
                <span>Dashboard</span>
                <span className="text-gray-400">/</span>
                <span className="text-primary font-medium">BBM</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                Dashboard BBM
              </h1>
              <p className="text-gray-600 mt-1 text-sm md:text-base">
                Dashboard untuk monitoring data realtime BBM dan Pembangkit PLN
                EPI
              </p>
            </div>
          </div>

          {/* Section: Map */}
          <div className="mb-6 md:mb-8">
            <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-4">
              Monitoring BBM PLN EPI
            </h2>
            <MapBBM />
          </div>

          {/* Section: Donut Chart & Top Performers */}
          <div className="flex max-w-full snap-x snap-mandatory overflow-x-auto gap-4 mb-6 pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <div className="w-[calc(100vw-2rem)] min-w-[calc(100vw-2rem)] sm:w-[360px] sm:min-w-[360px] md:w-[420px] md:min-w-[420px] flex-shrink-0 snap-start">
              <FuelTypeDonutChart
                openModalFunction={open}
                data={dataPieChart}
                changeFilterType={setFilterType}
                filterType={filterType}
                startDate={distributionStartDate}
                endDate={distributionEndDate}
                onStartDateChange={setDistributionStartDate}
                onEndDateChange={setDistributionEndDate}
                title="Volume BBM"
                descriptionPrefix="Visualisasi volume penerimaan BBM dari Kertas Kerja Rakor"
                tabs={["TBBM", "Pembangkit"]}
                moda={distributionModa}
                onModaChange={setDistributionModa}
                modaOptions={filterModaOptions}
                unit="KL"
                emptyStateTitle="Belum ada data penerimaan BBM"
                emptyStateDescription="Data penerimaan BBM dari Kertas Kerja Rakor belum tersedia untuk filter dan periode yang dipilih."
                isLoading={isBbmMonthlyLoading}
              />
            </div>

            <div className="w-[calc(100vw-2rem)] min-w-[calc(100vw-2rem)] sm:w-[360px] sm:min-w-[360px] md:w-[420px] md:min-w-[420px] flex-shrink-0 snap-start">
              <NominationAchievementChart
                nominasi={nominationData.nominasi}
                penerimaan={nominationData.penerimaan}
                pemakaian={nominationData.pemakaian}
                startDate={nominationStartDate}
                endDate={nominationEndDate}
                onStartDateChange={setNominationStartDate}
                onEndDateChange={setNominationEndDate}
                description={`Visualisasi persentase pencapaian nominasi terhadap penerimaan dan pemakaian BBM dari Kertas Kerja Rakor${nominationStartDate && nominationEndDate ? ` periode ${formattedNominationPeriod}` : ""}`}
              />
            </div>

            <div className="w-[calc(100vw-2rem)] min-w-[calc(100vw-2rem)] sm:w-[400px] sm:min-w-[400px] md:w-[450px] md:min-w-[450px] flex-shrink-0 snap-start">
              <TopVolumeList
                title="Top 5 Penyaluran Ke Pembangkit"
                list={topPembangkitList}
                unit="KL"
                description={`List top 5 performa pembangkit BBM dengan volume tertinggi${topPlantsStart && topPlantsEnd ? ` per tanggal ${formattedTopPlantsPeriod}` : ""}`}
                startDate={topPlantsStart}
                endDate={topPlantsEnd}
                onStartDateChange={setTopPlantsStart}
                onEndDateChange={setTopPlantsEnd}
                product={topPlantsProduct}
                moda={topPlantsModa}
                onProductChange={setTopPlantsProduct}
                onModaChange={setTopPlantsModa}
                productOptions={filterProductOptions}
                modaOptions={filterModaOptions}
                emptyStateTitle="Belum ada data penyaluran ke pembangkit"
                emptyStateDescription="Data penyaluran ke pembangkit belum tersedia untuk filter dan periode yang dipilih."
              />
            </div>

            <div className="w-[calc(100vw-2rem)] min-w-[calc(100vw-2rem)] sm:w-[360px] sm:min-w-[360px] md:w-[420px] md:min-w-[420px] flex-shrink-0 snap-start">
              <TopVolumeList
                title="Top 5 Penyaluran TBBM"
                list={topSuppliersList}
                unit="KL"
                description={`List top 5 performa TBBM dengan volume tertinggi${topSuppliersStart && topSuppliersEnd ? ` per tanggal ${formattedTopSuppliersPeriod}` : ""}`}
                startDate={topSuppliersStart}
                endDate={topSuppliersEnd}
                onStartDateChange={setTopSuppliersStart}
                onEndDateChange={setTopSuppliersEnd}
                product={topSuppliersProduct}
                moda={topSuppliersModa}
                onProductChange={setTopSuppliersProduct}
                onModaChange={setTopSuppliersModa}
                productOptions={filterProductOptions}
                modaOptions={filterModaOptions}
                emptyStateTitle="Belum ada data penyaluran TBBM"
                emptyStateDescription="Data penyaluran TBBM belum tersedia untuk filter dan periode yang dipilih."
              />
            </div>
          </div>

          {/* Section: Custom Bar Chart & Graphic Filter Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8 lg:h-[650px]">
            <div className="lg:col-span-3 min-w-0 bg-white rounded-xl border border-gray-200 p-4 sm:p-6 flex flex-col shadow-sm">
              <div className="flex-shrink-0">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-1">
                  <h3 className="text-lg font-semibold text-gray-900">
                    Grafik BBM
                  </h3>

                  <div className="flex max-w-full flex-wrap items-center gap-2 sm:gap-3">
                    {/* Export Buttons */}
                    <div className="flex items-center bg-gray-100 rounded-lg p-0.5">
                      <button
                        onClick={handleExportImage}
                        className="px-3 py-1.5 rounded-md text-xs font-medium text-emerald-500 hover:bg-emerald-50 flex items-center gap-1.5 transition-all duration-200"
                        title="Export as Image (PNG)"
                      >
                        <ImageIcon size={14} />
                        PNG
                      </button>
                      <button
                        onClick={handleExportPDF}
                        className="px-3 py-1.5 rounded-md text-xs font-medium text-rose-400 hover:bg-rose-50 flex items-center gap-1.5 transition-all duration-200"
                        title="Export as PDF"
                      >
                        <FileText size={14} />
                        PDF
                      </button>
                    </div>

                    {/* Main Toggle Switch */}
                    <div className="flex max-w-full items-center overflow-x-auto bg-gray-100 rounded-lg p-0.5">
                      <button
                        onClick={() => {
                          if (
                            chartMode !== "akumulasi" &&
                            chartMode !== "nasional"
                          ) {
                            setChartMode("akumulasi");
                          }
                        }}
                        className={`shrink-0 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200 ${
                          chartMode === "akumulasi" || chartMode === "nasional"
                            ? "bg-white text-gray-900 shadow-sm"
                            : "text-gray-500 hover:text-gray-700"
                        }`}
                      >
                        Grafik Akumulasi
                      </button>
                      <button
                        onClick={() => setChartMode("realisasi-moda")}
                        className={`shrink-0 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200 ${
                          chartMode === "realisasi-moda"
                            ? "bg-white text-gray-900 shadow-sm"
                            : "text-gray-500 hover:text-gray-700"
                        }`}
                      >
                        Grafik Penyaluran
                      </button>
                    </div>
                  </div>
                </div>
                <p
                  className={`text-xs text-gray-500 ${graphicStart || graphicEnd || graphicRegion.length > 0 || graphicUnit.length > 0 || graphicUpk.length > 0 || graphicKit.length > 0 || graphicPlant.length > 0 || graphicSupplier.length > 0 || graphicProduct.length > 0 || graphicModa.length > 0 ? "mb-3" : "mb-6"}`}
                >
                  {chartMode === "akumulasi"
                    ? "Visualisasi perbandingan Rencana/Nominasi, Penyaluran, dan Pemakaian per Unit Pembangkit"
                    : chartMode === "realisasi-moda"
                      ? "Visualisasi Penyaluran volume BBM per moda transportasi"
                      : "Visualisasi tren BBM Nasional"}
                </p>
                {(graphicStart ||
                  graphicEnd ||
                  graphicRegion.length > 0 ||
                  graphicUnit.length > 0 ||
                  graphicUpk.length > 0 ||
                  graphicKit.length > 0 ||
                  graphicPlant.length > 0 ||
                  graphicSupplier.length > 0 ||
                  graphicProduct.length > 0 ||
                  graphicModa.length > 0) && (
                  <div className="flex flex-wrap gap-1.5 mb-6 max-w-xl">
                    {graphicStart && graphicEnd && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-100">
                        Periode: {formatDisplayDate(graphicStart)} s/d{" "}
                        {formatDisplayDate(graphicEnd)}
                      </span>
                    )}
                    {graphicRegion.length > 0 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                        Region: {graphicRegion.join(", ")}
                      </span>
                    )}
                    {graphicUnit.length > 0 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                        Instansi/Unit: {graphicUnit.join(", ")}
                      </span>
                    )}
                    {graphicUpk.length > 0 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                        Unit Pelaksana: {graphicUpk.join(", ")}
                      </span>
                    )}
                    {graphicKit.length > 0 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                        Jenis Kit: {graphicKit.join(", ")}
                      </span>
                    )}
                    {graphicSupplier.length > 0 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">
                        Pemasok: {graphicSupplier.join(", ")}
                      </span>
                    )}
                    {graphicPlant.length > 0 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-orange-50 text-orange-700 border border-orange-100">
                        Pembangkit: {graphicPlant.join(", ")}
                      </span>
                    )}
                    {graphicProduct.length > 0 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-purple-50 text-purple-700 border border-purple-100">
                        Produk: {graphicProduct.join(", ")}
                      </span>
                    )}
                    {graphicModa.length > 0 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-pink-50 text-pink-700 border border-pink-100">
                        Moda: {graphicModa.join(", ")}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Secondary Toggle (Grafik Akumulasi vs Grafik Tren) */}
              {(chartMode === "akumulasi" || chartMode === "nasional") && (
                <div className="flex items-center gap-6 mb-2 border-b border-gray-100">
                  <button
                    onClick={() => setChartMode("akumulasi")}
                    className={`pb-3 text-sm font-medium transition-all duration-200 relative ${chartMode === "akumulasi" ? "text-primary" : "text-gray-500 hover:text-gray-700"}`}
                  >
                    Bar chart
                    {chartMode === "akumulasi" && (
                      <span className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-t-full" />
                    )}
                  </button>
                  <button
                    onClick={() => {
                      setChartMode("nasional");
                      setGraphicPeriod("3Y");
                      setGraphicIntervalMode("Tahun");
                      const now = new Date();
                      const start = new Date(now.getFullYear() - 2, 0, 1);
                      const end = new Date(now.getFullYear(), 11, 31);
                      setGraphicStart(formatLocalISODate(start));
                      setGraphicEnd(formatLocalISODate(end));
                    }}
                    className={`pb-3 text-sm font-medium transition-all duration-200 relative ${chartMode === "nasional" ? "text-primary" : "text-gray-500 hover:text-gray-700"}`}
                  >
                    Line chart
                    {chartMode === "nasional" && (
                      <span className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-t-full" />
                    )}
                  </button>
                </div>
              )}

              <div
                className="w-full flex-1 min-h-0 mt-4 bg-white"
                ref={chartRef}
              >
                {chartMode === "akumulasi" ? (
                  /* ── Existing: Grafik Akumulasi ─────────────── */
                  isBbmMonthlyLoading ? (
                    <div className="flex items-center justify-center h-full text-gray-400 text-sm">
                      <Loader2 className="animate-spin mr-2" size={20} />
                      Memuat data grafik...
                    </div>
                  ) : isBarChartEmpty ? (
                    <ChartEmptyState
                      title="Belum ada data Grafik BBM"
                      description="Data akumulasi BBM belum tersedia untuk filter dan periode yang dipilih."
                    />
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={barChartData}
                        margin={{ top: 10, right: 10, left: 10, bottom: 40 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="var(--border)"
                        />
                        <XAxis
                          dataKey="name"
                          tick={<CustomXAxisTick />}
                          axisLine={{ stroke: "var(--border)" }}
                          tickLine={false}
                          height={80}
                        />
                        <YAxis
                          tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(value) => {
                            if (value >= 1000)
                              return `${(value / 1000).toFixed(1).replace(/\\.0$/, "")}k`;
                            return value.toString();
                          }}
                        />
                        <Tooltip
                          shared={false}
                          content={<AccumulationTooltip />}
                        />
                        <Legend
                          verticalAlign="top"
                          height={64}
                          content={() => {
                            let orderLabels = [];
                            if (
                              graphicJenisData.length === 0 ||
                              graphicJenisData.includes("Nominasi")
                            )
                              orderLabels.push("Nominasi");
                            if (
                              graphicJenisData.length === 0 ||
                              graphicJenisData.includes("Penyaluran")
                            )
                              orderLabels.push("Penyaluran");
                            if (
                              graphicJenisData.length === 0 ||
                              graphicJenisData.includes("Penerimaan")
                            )
                              orderLabels.push("Penerimaan");
                            if (
                              graphicJenisData.length === 0 ||
                              graphicJenisData.includes("Renominasi")
                            )
                              orderLabels.push("Renominasi");
                            if (
                              graphicJenisData.length === 0 ||
                              graphicJenisData.includes("Pemakaian")
                            )
                              orderLabels.push("Pemakaian");

                            return (
                              <div className="flex flex-col items-center gap-2 mb-4">
                                <div className="flex justify-center items-center flex-wrap gap-4">
                                  {filterProductOptions.map((product) => (
                                    <div
                                      key={product}
                                      className="flex items-center gap-2"
                                    >
                                      <span
                                        className="w-2.5 h-2.5 rounded-full"
                                        style={{
                                          backgroundColor:
                                            getProductColor(product),
                                        }}
                                      />
                                      <span className="text-xs font-medium text-gray-600">
                                        {product}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                                <div className="text-[10px] text-gray-500 bg-gray-50 px-3 py-1 rounded-full border border-gray-100">
                                  Urutan Kolom (kiri ke kanan):{" "}
                                  <span className="font-semibold text-gray-700">
                                    {orderLabels.join(" • ")}
                                  </span>
                                </div>
                              </div>
                            );
                          }}
                        />
                        {/* Nominasi */}
                        {(graphicJenisData.length === 0 ||
                          graphicJenisData.includes("Nominasi")) &&
                          filterProductOptions.map((product) => (
                            <Bar
                              key={`${product}_nominasi`}
                              dataKey={`${product}_nominasi`}
                              name={`${product} Nominasi`}
                              fill={getProductColor(product)}
                              stackId="nominasi"
                              maxBarSize={40}
                              shape={(props: any) => (
                                <CustomRoundedTopBar
                                  {...props}
                                  productOptions={filterProductOptions}
                                />
                              )}
                            />
                          ))}
                        {/* Penyaluran */}
                        {(graphicJenisData.length === 0 ||
                          graphicJenisData.includes("Penyaluran")) &&
                          filterProductOptions.map((product) => (
                            <Bar
                              key={`${product}_realisasi`}
                              dataKey={`${product}_realisasi`}
                              name={`${product} Penyaluran`}
                              fill={getProductColor(product)}
                              stackId="realisasi"
                              maxBarSize={40}
                              shape={(props: any) => (
                                <CustomRoundedTopBar
                                  {...props}
                                  productOptions={filterProductOptions}
                                />
                              )}
                            />
                          ))}
                        {/* Penerimaan */}
                        {(graphicJenisData.length === 0 ||
                          graphicJenisData.includes("Penerimaan")) &&
                          filterProductOptions.map((product) => (
                            <Bar
                              key={`${product}_penerimaan`}
                              dataKey={`${product}_penerimaan`}
                              name={`${product} Penerimaan`}
                              fill={getProductColor(product)}
                              stackId="penerimaan"
                              maxBarSize={40}
                              shape={(props: any) => (
                                <CustomRoundedTopBar
                                  {...props}
                                  productOptions={filterProductOptions}
                                />
                              )}
                            />
                          ))}
                        {/* Renominasi */}
                        {(graphicJenisData.length === 0 ||
                          graphicJenisData.includes("Renominasi")) &&
                          filterProductOptions.map((product) => (
                            <Bar
                              key={`${product}_renominasi`}
                              dataKey={`${product}_renominasi`}
                              name={`${product} Renominasi`}
                              fill={getProductColor(product)}
                              stackId="renominasi"
                              maxBarSize={40}
                              shape={(props: any) => (
                                <CustomRoundedTopBar
                                  {...props}
                                  productOptions={filterProductOptions}
                                />
                              )}
                            />
                          ))}
                        {/* Pemakaian */}
                        {(graphicJenisData.length === 0 ||
                          graphicJenisData.includes("Pemakaian")) &&
                          filterProductOptions.map((product) => (
                            <Bar
                              key={`${product}_pemakaian`}
                              dataKey={`${product}_pemakaian`}
                              name={`${product} Pemakaian`}
                              fill={getProductColor(product)}
                              stackId="pemakaian"
                              maxBarSize={40}
                              shape={(props: any) => (
                                <CustomRoundedTopBar
                                  {...props}
                                  productOptions={filterProductOptions}
                                />
                              )}
                            />
                          ))}
                      </BarChart>
                    </ResponsiveContainer>
                  )
                ) : chartMode === "realisasi-moda" ? (
                  /* ── Existing: Realisasi per Moda ────────────────── */
                  <BbmCompositeChart
                    data={realizationByModaData}
                    isLoading={isRealizationByModaLoading}
                    intervalMode={graphicIntervalMode}
                    period={graphicPeriod}
                  />
                ) : (
                  /* ── New: Tren Nasional ────────────────── */
                  <NationalTrendChart
                    data={nationalTrendData || []}
                    isLoading={isNationalTrendLoading}
                    type={nationalTrendType}
                    category={nationalCategory || "BBM Per Year"}
                  />
                )}
              </div>
            </div>

            {/* Filter Grafik Panel */}
            <div className="lg:col-span-1 bg-white rounded-xl border border-gray-200 p-5 shadow-sm flex flex-col overflow-hidden">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 pb-2 border-b border-gray-100 flex-shrink-0">
                Filter Grafik
              </h3>

              <div className="space-y-4 overflow-y-auto flex-1 pr-2 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-gray-200 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-gray-300">
                {/* Mode Tampilan X-Axis Select */}
                <FilterAutocomplete
                  label="Mode Tampilan Grafik"
                  options={
                    chartMode === "nasional"
                      ? ["Waktu"]
                      : [
                          "Waktu",
                          "Pembangkit",
                          "Pemasok",
                          "Jenis KIT",
                          "Instansi/Unit",
                          "UPK",
                          "Region",
                          "Moda Transportasi",
                        ]
                  }
                  value={graphicXAxisMode}
                  onChange={(val) => {
                    if (val) setGraphicXAxisMode(val as GraphicXAxisMode);
                  }}
                  placeholder="Pilih Mode X-Axis"
                />

                {/* Region Select */}
                <FilterAutocomplete
                  label="Region"
                  options={filterRegionOptions}
                  value={graphicRegion}
                  multiple={true}
                  onChange={(val) => {
                    setGraphicRegion(val || []);
                    setGraphicPlant([]);
                    setGraphicSupplier([]);
                  }}
                  placeholder="Semua Region"
                />

                {/* Instansi / Unit Select */}
                <FilterAutocomplete
                  label="Instansi / Unit"
                  options={filterUnitOptions}
                  value={graphicUnit}
                  multiple={true}
                  onChange={(val) => {
                    setGraphicUnit(val || []);
                    setGraphicPlant([]);
                    setGraphicUpk([]);
                  }}
                  placeholder="Semua Instansi / Unit"
                />

                {/* Unit Pelaksana Select */}
                <FilterAutocomplete
                  label="Unit Pelaksana"
                  options={filterUpkOptions}
                  value={graphicUpk}
                  multiple={true}
                  onChange={(val) => {
                    setGraphicUpk(val || []);
                    setGraphicPlant([]);
                  }}
                  placeholder="Semua Unit Pelaksana"
                />

                {/* Jenis Kit Select */}
                <FilterAutocomplete
                  label="Jenis Kit"
                  options={filterKitOptions}
                  value={graphicKit}
                  multiple={true}
                  onChange={(val) => {
                    setGraphicKit(val || []);
                    setGraphicPlant([]);
                  }}
                  placeholder="Semua Jenis Kit"
                />

                {/* Pembangkit Select */}
                <FilterAutocomplete
                  label="Pembangkit"
                  options={filterPlantOptions}
                  value={graphicPlant}
                  multiple={true}
                  onChange={(val) => setGraphicPlant(val || [])}
                  placeholder="Semua Pembangkit"
                />

                {/* TBBM/Pemasok Select */}
                <FilterAutocomplete
                  label="TBBM / Pemasok"
                  options={filterSupplierOptions}
                  value={graphicSupplier}
                  multiple={true}
                  onChange={(val) => setGraphicSupplier(val || [])}
                  placeholder="Semua Pemasok"
                />

                {/* Produk Select */}
                <FilterAutocomplete
                  label="Produk"
                  options={filterProductOptions}
                  value={graphicProduct}
                  multiple={true}
                  onChange={(val) => setGraphicProduct(val || [])}
                  placeholder="Semua Produk"
                />

                {/* Moda Transportasi Select */}
                <FilterAutocomplete
                  label="Moda Transportasi"
                  options={filterModaOptions}
                  value={graphicModa}
                  multiple={true}
                  onChange={(val) => setGraphicModa(val || [])}
                  placeholder="Semua Moda Transportasi"
                />

                {/* Jenis Data Select */}
                {(chartMode === "akumulasi" || chartMode === "nasional") && (
                  <FilterAutocomplete
                    label="Jenis data"
                    options={[
                      "Nominasi",
                      "Penyaluran",
                      "Penerimaan",
                      "Renominasi",
                      "Pemakaian",
                    ]}
                    value={graphicJenisData}
                    multiple={true}
                    onChange={(val) => setGraphicJenisData(val || [])}
                    placeholder="Semua Jenis Data"
                  />
                )}

                {/* Tanggal Filter */}
                <>
                  {/* Period Selectors */}
                  <p className="block text-sm font-medium text-gray-700 mt-2 mb-2">
                    Periode
                  </p>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {[
                      { label: "1 Minggu", val: "1W", interval: "Hari" },
                      { label: "1 Bulan", val: "1M", interval: "Hari" },
                      { label: "1 Tahun", val: "1Y", interval: "Bulan" },
                      { label: "3 Tahun", val: "3Y", interval: "Tahun" },
                    ].map((item) => (
                      <button
                        key={item.label}
                        className={`px-3 py-2 text-sm font-medium rounded-md transition-colors text-center ${
                          graphicPeriod === item.val
                            ? "bg-primary text-white shadow-sm"
                            : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                        }`}
                        onClick={() => {
                          setGraphicPeriod(item.val as Periode);
                          setGraphicIntervalMode(item.interval as any);

                          const now = new Date();
                          let newStart = "";
                          let newEnd = "";

                          if (item.val === "1W") {
                            const start = new Date(now);
                            start.setDate(now.getDate() - 7);
                            newStart = formatLocalISODate(start);
                            newEnd = formatLocalISODate(now);
                          } else if (item.val === "1M") {
                            const start = new Date(
                              now.getFullYear(),
                              now.getMonth(),
                              1,
                            );
                            newStart = formatLocalISODate(start);
                            newEnd = formatLocalISODate(now);
                          } else if (item.val === "1Y") {
                            const start = new Date(now.getFullYear(), 0, 1);
                            const end = new Date(now.getFullYear(), 11, 31);
                            newStart = formatLocalISODate(start);
                            newEnd = formatLocalISODate(end);
                          } else if (item.val === "3Y") {
                            const start = new Date(now.getFullYear() - 2, 0, 1);
                            const end = new Date(now.getFullYear(), 11, 31);
                            newStart = formatLocalISODate(start);
                            newEnd = formatLocalISODate(end);
                          }

                          if (newStart && newEnd) {
                            setGraphicStart(newStart);
                            setGraphicEnd(newEnd);
                          }
                        }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  {/* Interval Selectors */}
                  {chartMode === "realisasi-moda" && (
                    <>
                      <p className="block text-sm font-medium text-gray-700 mb-2">
                        Interval
                      </p>
                      <div className="flex flex-wrap gap-2 mb-4">
                        {(["Tahun", "Bulan", "Hari"] as const).map((mode) => {
                          if (
                            graphicPeriod === "1W" &&
                            (mode === "Tahun" || mode === "Bulan")
                          )
                            return null;
                          if (graphicPeriod === "1M" && mode === "Tahun")
                            return null;

                          return (
                            <button
                              key={mode}
                              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                                graphicIntervalMode === mode
                                  ? "bg-primary text-white shadow-sm"
                                  : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                              }`}
                              onClick={() => setGraphicIntervalMode(mode)}
                            >
                              {mode}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  <DateRangeFilter
                    startDate={graphicStart}
                    endDate={graphicEnd}
                    setStartDate={setGraphicStart}
                    setEndDate={setGraphicEnd}
                    periode={graphicPeriod}
                    isSingleDate={false}
                    mode={
                      graphicPeriod === "3Y" ? "Tahun" : graphicIntervalMode
                    }
                  />
                </>
              </div>
            </div>
          </div>

          {/* Section: BBM Data Table */}
          <div className="mt-25">
            <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-4">
              Daftar Realisasi Pengiriman BBM
            </h2>
            <EditBbmDataTable
              records={bbmMonthlyData || []}
              isLoading={isBbmMonthlyLoading}
              hideActions={true}
            />
          </div>
        </div>
      </main>

      <PieChartDetailModal
        isOpen={isOpen}
        onClose={close}
        data={dataPieChart}
        filterType={filterType}
        onFilterTypeChange={setFilterType}
        startDate={distributionStartDate}
        endDate={distributionEndDate}
        onStartDateChange={setDistributionStartDate}
        onEndDateChange={setDistributionEndDate}
        title="Volume BBM"
        tabs={["TBBM", "Pembangkit"]}
        descriptionPrefix="Visualisasi volume penerimaan BBM dari Kertas Kerja Rakor"
        unit="KL"
        moda={distributionModa}
        onModaChange={setDistributionModa}
        modaOptions={filterModaOptions}
      />
    </div>
  );
}
