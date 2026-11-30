"use client";

import { useMemo } from "react";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Loader2 } from "lucide-react";
import ChartEmptyState from "./ChartEmptyState";
import type { BbmRealizationByModaResponse } from "@/hooks/service/bbm-api";

// ---------------------------------------------------------------------------
// Gas Pipa chart palette, shared visually with RealtimeChart
// ---------------------------------------------------------------------------

const GAS_PIPE_CHART_COLORS = [
  "#f87171",
  "#fb923c",
  "#facc15",
  "#60a5fa",
  "#34d399",
  "#a78bfa",
  "#f472b6",
] as const;

const MODA_COLORS: Record<string, string> = {
  TRUCK: GAS_PIPE_CHART_COLORS[0],
  KAPAL: GAS_PIPE_CHART_COLORS[1],
  VESSEL: GAS_PIPE_CHART_COLORS[1],
  PIPA: GAS_PIPE_CHART_COLORS[3],
  PIPELINE: GAS_PIPE_CHART_COLORS[3],
  LAINNYA: GAS_PIPE_CHART_COLORS[6],
};

const DEFAULT_COLORS = GAS_PIPE_CHART_COLORS;
const CUMULATIVE_COLOR = GAS_PIPE_CHART_COLORS[4];
const NOMINATION_COLOR = GAS_PIPE_CHART_COLORS[5];

function getModaColor(moda: string, index: number): string {
  const upper = moda.trim().toUpperCase();
  return MODA_COLORS[upper] || DEFAULT_COLORS[index % DEFAULT_COLORS.length];
}

function getModaLabel(moda: string): string {
  const labels: Record<string, string> = {
    TRUCK: "Truck",
    KAPAL: "Kapal",
    VESSEL: "Kapal",
    PIPA: "Pipeline",
    PIPELINE: "Pipeline",
    LAINNYA: "Lainnya",
  };
  return labels[moda.trim().toUpperCase()] || moda;
}

// ---------------------------------------------------------------------------
// Custom tooltip
// ---------------------------------------------------------------------------

interface TooltipPayloadEntry {
  name: string;
  value: number;
  color: string;
  dataKey: string;
  payload?: {
    productsByModa?: Record<string, Record<string, number>>;
  };
}

const PRODUCT_COLORS = GAS_PIPE_CHART_COLORS;

function formatVolume(value: number): string {
  return value.toLocaleString("id-ID", {
    maximumFractionDigits: 2,
  });
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  // Separate bars (moda) from lines (cumulative & nomination)
  const bars = payload.filter(
    (p) => p.dataKey !== "cumulative" && p.dataKey !== "nomination",
  );
  const totalVolume = bars.reduce((total, entry) => {
    const value = Number(entry.value);
    return Number.isFinite(value) ? total + value : total;
  }, 0);
  const productsByModa = payload.find((entry) => entry.payload?.productsByModa)
    ?.payload?.productsByModa;
  const productTotals = Object.entries(productsByModa || {}).reduce<
    Record<string, number>
  >((totals, [, products]) => {
    Object.entries(products).forEach(([product, value]) => {
      const numericValue = Number(value);
      if (Number.isFinite(numericValue)) {
        totals[product] = (totals[product] || 0) + numericValue;
      }
    });
    return totals;
  }, {});
  const products = Object.entries(productTotals)
    .filter(([, value]) => value !== 0)
    .sort(([productA], [productB]) => productA.localeCompare(productB));
  const cumulativeEntry = payload.find((p) => p.dataKey === "cumulative");
  const nominationEntry = payload.find((p) => p.dataKey === "nomination");

  return (
    <div className="w-[360px] max-w-[calc(100vw-1rem)] bg-white/95 backdrop-blur rounded-lg shadow-lg border border-gray-200 px-3 py-2.5 text-xs">
      <p className="font-semibold text-gray-900 mb-1.5 border-b border-gray-100 pb-1.5">
        {label}
      </p>
      <div className="space-y-1">
        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
              Per Moda
            </p>
            <div className="space-y-1">
              {bars.map((entry, idx) => (
                <div
                  key={entry.dataKey || idx}
                  className="flex items-center justify-between gap-1.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2 w-2 shrink-0 rounded-sm"
                      style={{ backgroundColor: entry.color }}
                    />
                    <span className="truncate text-gray-600">{entry.name}</span>
                  </div>
                  <span className="shrink-0 font-medium text-gray-900">
                    {formatVolume(Number(entry.value) || 0)} KL
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="min-w-0 border-l border-gray-100 pl-2">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
              Per Produk
            </p>
            <div className="space-y-1">
              {products.length > 0 ? (
                products.map(([product, value], index) => (
                  <div
                    key={product}
                    className="flex items-center justify-between gap-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-sm"
                        style={{
                          backgroundColor:
                            PRODUCT_COLORS[index % PRODUCT_COLORS.length],
                        }}
                      />
                      <span className="truncate text-gray-600">{product}</span>
                    </div>
                    <span className="shrink-0 font-medium text-gray-900">
                      {formatVolume(value)} KL
                    </span>
                  </div>
                ))
              ) : (
                <span className="text-[10px] text-gray-400">
                  Data produk tidak tersedia
                </span>
              )}
            </div>
          </div>
        </div>

        {bars.length > 0 && (
          <div className="flex items-center justify-between gap-3 pt-1.5 mt-1.5 border-t border-gray-100">
            <span className="text-gray-700 font-semibold">Total Volume</span>
            <span className="font-bold text-gray-900">
              {formatVolume(totalVolume)} KL
            </span>
          </div>
        )}
        {cumulativeEntry && (
          <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-gray-100">
            <div className="flex items-center gap-2">
              <span
                className="w-4 h-0.5 rounded"
                style={{ backgroundColor: CUMULATIVE_COLOR }}
              />
              <span className="text-gray-600 font-medium">
                Akumulasi Penyaluran
              </span>
            </div>
            <span className="font-bold" style={{ color: CUMULATIVE_COLOR }}>
              {cumulativeEntry.value?.toLocaleString("id-ID", {
                maximumFractionDigits: 2,
              })}{" "}
              KL
            </span>
          </div>
        )}
        {nominationEntry && nominationEntry.value > 0 && (
          <>
            <div className="flex items-center justify-between gap-3 pt-1 border-t border-gray-100">
              <div className="flex items-center gap-2">
                <span
                  className="w-4 h-0.5 rounded"
                  style={{ borderTop: `2px dashed ${NOMINATION_COLOR}` }}
                />
                <span className="text-gray-600 font-medium">Nominasi</span>
              </div>
              <span className="font-bold" style={{ color: NOMINATION_COLOR }}>
                {nominationEntry.value?.toLocaleString("id-ID", {
                  maximumFractionDigits: 2,
                })}{" "}
                KL
              </span>
            </div>
            {cumulativeEntry && (
              <div className="flex items-center justify-between gap-6 pt-1.5 border-t border-gray-100">
                <span className="text-gray-500 font-medium text-xs">
                  % Capaian (Akumulasi/Nominasi)
                </span>
                <span className="font-bold text-gray-800 text-xs">
                  {(
                    (cumulativeEntry.value / nominationEntry.value) *
                    100
                  ).toLocaleString("id-ID", {
                    maximumFractionDigits: 1,
                  })}
                  %
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

interface BbmCompositeChartProps {
  data: BbmRealizationByModaResponse | undefined;
  isLoading: boolean;
  intervalMode?: string;
  period?: string;
}

export default function BbmCompositeChart({
  data,
  isLoading,
  intervalMode = "Hari",
  period = "1M",
}: BbmCompositeChartProps) {
  const chartData = useMemo(() => {
    if (!data?.chartData) return [];
    return data.chartData.map((entry) => {
      // If it has reportDate, it's time-series data
      if (entry.reportDate) {
        let monthStr = "";
        let yearStr = "";
        const d = new Date(entry.reportDate);
        monthStr = d.toLocaleDateString("id-ID", { month: "short" });
        yearStr = d.getFullYear().toString();

        return {
          ...entry,
          label: formatDayLabel(entry.reportDate, intervalMode),
          monthStr,
          yearStr,
        };
      }

      // If no reportDate, it's categorical (dimension) data
      return {
        ...entry,
        label: entry.name || "Unknown",
        monthStr: "",
        yearStr: "",
      };
    });
  }, [data, intervalMode]);

  const modaKeys = data?.modas || data?.modaKeys || [];

  // Determine if we are rendering time-series or categorical data
  const isTimeSeries = data?.chartData?.[0]?.reportDate !== undefined;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm">
        <Loader2 className="animate-spin mr-2" size={20} />
        Memuat data grafik...
      </div>
    );
  }

  if (chartData.length === 0) {
    return (
      <ChartEmptyState
        title="Belum ada data penyaluran BBM"
        description="Data penyaluran BBM per moda belum tersedia untuk filter dan periode yang dipilih."
      />
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart
        data={chartData}
        margin={{
          top: 10,
          right: 20,
          left: 25,
          bottom: 40,
        }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          vertical={false}
          stroke="var(--border)"
        />
        <XAxis
          dataKey="label"
          axisLine={{ stroke: "var(--border)" }}
          tickLine={false}
          tick={
            <CustomXAxisTick
              chartData={chartData}
              period={period}
              intervalMode={intervalMode}
            />
          }
          interval={
            period === "3Y" && intervalMode === "Bulan" ? 0 : "preserveStartEnd"
          }
          height={80}
        />
        <YAxis
          yAxisId="left"
          tick={{ fill: "var(--text-muted)", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(value) => {
            if (value >= 1000000)
              return `${(value / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
            if (value >= 1000)
              return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
            return value.toString();
          }}
          label={{
            value: "Realisasi (KL)",
            angle: -90,
            position: "insideLeft",
            style: { fontSize: 11, fill: "var(--text-secondary)" },
            offset: -5,
          }}
        />
        {isTimeSeries && (
          <YAxis
            yAxisId="right"
            orientation="right"
            axisLine={false}
            tickLine={false}
            tickFormatter={(value) => {
              if (value >= 1000000)
                return `${(value / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
              if (value >= 1000)
                return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
              return value.toString();
            }}
            label={{
              value: "Akumulasi (KL)",
              angle: 90,
              position: "insideRight",
              style: { fontSize: 11, fill: CUMULATIVE_COLOR },
              offset: 10,
            }}
          />
        )}
        <Tooltip content={<CustomTooltip />} />
        <Legend
          verticalAlign="top"
          height={36}
          iconType="circle"
          formatter={(value: string) => (
            <span className="text-xs text-gray-600">{value}</span>
          )}
        />

        {/* Stacked bars for each moda (daily realization) */}
        {modaKeys.map((moda, index) => (
          <Bar
            key={moda}
            yAxisId="left"
            dataKey={moda}
            name={getModaLabel(moda)}
            stackId="moda"
            fill={getModaColor(moda, index)}
            radius={
              index === modaKeys.length - 1 ? [10, 10, 0, 0] : [0, 0, 0, 0]
            }
            maxBarSize={100}
          />
        ))}

        {isTimeSeries && (
          <>
            {/* Nomination line */}
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="nomination"
              name="Nominasi"
              stroke={NOMINATION_COLOR}
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={false}
              activeDot={{
                r: 4,
                fill: NOMINATION_COLOR,
                stroke: "#fff",
                strokeWidth: 2,
              }}
            />

            {/* Cumulative line */}
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="cumulative"
              name="Akumulasi"
              stroke={CUMULATIVE_COLOR}
              strokeWidth={2.5}
              dot={{
                r: 3,
                fill: CUMULATIVE_COLOR,
                stroke: "#fff",
                strokeWidth: 2,
              }}
              activeDot={{
                r: 6,
                fill: CUMULATIVE_COLOR,
                stroke: "#fff",
                strokeWidth: 2,
              }}
            />
          </>
        )}
      </ComposedChart>
    </ResponsiveContainer>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface CustomXAxisTickProps {
  x?: number;
  y?: number;
  payload?: {
    value: string;
    index?: number;
  };
  index?: number;
  chartData: Array<{
    monthStr?: string;
    yearStr?: string;
  }>;
  period: string;
  intervalMode: string;
}

const CustomXAxisTick = (props: CustomXAxisTickProps) => {
  const {
    x = 0,
    y = 0,
    payload = { value: "" },
    index = 0,
    chartData,
    period,
    intervalMode,
  } = props;
  const originalIndex = payload.index !== undefined ? payload.index : index;
  const item = chartData && chartData[originalIndex];

  const shouldSlope =
    period === "1M" || (period === "3Y" && intervalMode === "Hari");

  if (!item || period !== "3Y" || intervalMode !== "Bulan" || !item.yearStr) {
    return (
      <text
        x={x}
        y={y + (shouldSlope ? 10 : 15)}
        textAnchor={shouldSlope ? "end" : "middle"}
        fill="var(--text-muted)"
        fontSize={11}
        transform={shouldSlope ? `rotate(-45, ${x}, ${y + 10})` : undefined}
      >
        {payload.value}
      </text>
    );
  }

  const isFirstMonth = item.monthStr === "Jan";
  const isMidYear = item.monthStr === "Jul";

  return (
    <g>
      <text
        x={x}
        y={y + 15}
        textAnchor="middle"
        fill="var(--text-muted)"
        fontSize={11}
      >
        {payload.value}
      </text>
      {isMidYear && (
        <text
          x={x}
          y={y + 35}
          textAnchor="middle"
          fill="var(--text-primary)"
          fontSize={12}
          fontWeight="bold"
        >
          {item.yearStr}
        </text>
      )}
      {/* Horizontal line under month */}
      <line
        x1={x - 50}
        y1={y + 22}
        x2={x + 50}
        y2={y + 22}
        stroke="var(--border)"
        strokeWidth={1}
      />
      {/* Vertical separator before Jan */}
      {isFirstMonth && originalIndex !== 0 && (
        <line
          x1={x - 14}
          y1={y}
          x2={x - 14}
          y2={y + 40}
          stroke="var(--border)"
          strokeWidth={1}
        />
      )}
    </g>
  );
};

function formatDayLabel(reportDate: string, intervalMode: string): string {
  // reportDate is "YYYY-MM-DD"
  const parts = reportDate.split("-");
  if (parts.length !== 3) return reportDate;

  if (intervalMode === "Tahun") {
    return parts[0];
  } else if (intervalMode === "Bulan") {
    const date = new Date(reportDate);
    return date.toLocaleDateString("id-ID", { month: "short" });
  } else {
    // Default: Hari
    const day = parseInt(parts[2], 10);
    return String(day);
  }
}
