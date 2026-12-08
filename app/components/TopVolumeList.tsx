"use client";

import { useState } from "react";
import { Calendar, ChevronDown, ChevronUp, FileText } from "lucide-react";

interface TopVolumeItem {
  name: string;
  volume: string | number;
}

interface TopVolumeListProps {
  title: string;
  list: TopVolumeItem[];
  unit: string;
  description: string;
  /** Optional date filter support */
  startDate?: string | null;
  endDate?: string | null;
  onStartDateChange?: (value: string) => void;
  onEndDateChange?: (value: string) => void;
  dateFilterMode?: "range" | "month";
  /** Optional product and moda filter support */
  product?: string | null;
  moda?: string | null;
  onProductChange?: (value: string | null) => void;
  onModaChange?: (value: string | null) => void;
  productOptions?: string[];
  modaOptions?: string[];
  /** Contextual copy shown when the filtered list has no results. */
  emptyStateTitle?: string;
  emptyStateDescription?: string;
}

export default function TopVolumeList({
  title,
  list,
  unit,
  description,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  dateFilterMode = "range",
  product,
  moda,
  onProductChange,
  onModaChange,
  productOptions = [],
  modaOptions = [],
  emptyStateTitle = "Belum ada data penyaluran",
  emptyStateDescription = "Data penyaluran belum tersedia untuk filter dan periode yang dipilih.",
}: TopVolumeListProps) {
  const [showDateFilter, setShowDateFilter] = useState(false);
  const [tempStartDate, setTempStartDate] = useState(startDate);
  const [tempEndDate, setTempEndDate] = useState(endDate);
  const [tempMonth, setTempMonth] = useState(startDate?.slice(0, 7) ?? "");
  const [tempProduct, setTempProduct] = useState(product);
  const [tempModa, setTempModa] = useState(moda);

  const handleToggleFilter = () => {
    if (!showDateFilter) {
      setTempStartDate(startDate);
      setTempEndDate(endDate);
      setTempMonth(startDate?.slice(0, 7) ?? "");
      setTempProduct(product);
      setTempModa(moda);
    }
    setShowDateFilter((current) => !current);
  };

  const handleApply = () => {
    if (
      dateFilterMode === "month" &&
      tempMonth &&
      onStartDateChange &&
      onEndDateChange
    ) {
      const [year, month] = tempMonth.split("-").map(Number);
      const lastDay = new Date(year, month, 0).getDate();
      onStartDateChange(`${tempMonth}-01`);
      onEndDateChange(`${tempMonth}-${String(lastDay).padStart(2, "0")}`);
    } else {
      if (onStartDateChange && tempStartDate) onStartDateChange(tempStartDate);
      if (onEndDateChange && tempEndDate) onEndDateChange(tempEndDate);
    }
    if (onProductChange) onProductChange(tempProduct || null);
    if (onModaChange) onModaChange(tempModa || null);
    setShowDateFilter(false);
  };

  const hasDateFilter = !!(onStartDateChange && onEndDateChange);

  return (
    <div className="bg-white rounded-xl p-1 flex min-w-0 flex-col pb-4 sm:pb-6 border border-gray-200 h-full">
      {/* Header */}
      <div className="flex justify-between items-center pr-3 sm:pr-5">
        <h3 className="text-base sm:text-lg font-semibold text-gray-900 py-4 px-3 sm:px-6 truncate flex-1 min-w-0">
          {title}
        </h3>
        {hasDateFilter && (
          <button
            onClick={handleToggleFilter}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 cursor-pointer ${
              showDateFilter
                ? "bg-secondary/10 text-primary border border-secondary/30"
                : "text-gray-500 hover:bg-gray-100 border border-transparent"
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span className="hidden sm:inline">Filter</span>
            {showDateFilter ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Collapsible Filter */}
      {hasDateFilter && showDateFilter && (
        <div className="mx-3 sm:mx-5 mb-3 p-3 bg-gray-50 rounded-lg border border-gray-200 animate-in slide-in-from-top-1">
          {dateFilterMode === "month" ? (
            <div className="mb-3">
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                Bulan
              </label>
              <input
                type="month"
                value={tempMonth}
                onChange={(e) => setTempMonth(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm border border-gray-300
                         bg-white text-gray-700
                         focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary
                         transition-all duration-200"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                  Tanggal Awal
                </label>
                <input
                  type="date"
                  value={tempStartDate ?? ""}
                  onChange={(e) => setTempStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm border border-gray-300
                           bg-white text-gray-700
                           focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary
                           transition-all duration-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                  Tanggal Akhir
                </label>
                <input
                  type="date"
                  value={tempEndDate ?? ""}
                  min={tempStartDate ?? undefined}
                  onChange={(e) => setTempEndDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm border border-gray-300
                           bg-white text-gray-700
                           focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary
                           transition-all duration-200"
                />
              </div>
            </div>
          )}

          {(onProductChange || onModaChange) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              {onProductChange && (
                <div>
                  <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                    Produk
                  </label>
                  <select
                    value={tempProduct || ""}
                    onChange={(e) => setTempProduct(e.target.value || null)}
                    className="w-full px-3 py-2 rounded-lg text-sm border border-gray-300 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary transition-all duration-200"
                  >
                    <option value="">Semua Produk</option>
                    {productOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {onModaChange && (
                <div>
                  <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                    Moda Transportasi
                  </label>
                  <select
                    value={tempModa || ""}
                    onChange={(e) => setTempModa(e.target.value || null)}
                    className="w-full px-3 py-2 rounded-lg text-sm border border-gray-300 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary transition-all duration-200"
                  >
                    <option value="">Semua Moda</option>
                    {modaOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end mt-3 border-t border-gray-200 pt-3">
            <button
              onClick={handleApply}
              className="px-4 py-1.5 bg-primary text-white text-sm font-medium rounded-md hover:brightness-90 transition-colors"
            >
              Terapkan
            </button>
          </div>
        </div>
      )}

      {/* List */}
      <div className="overflow-auto flex-1 p-3 sm:p-5 min-h-[250px]">
        {list.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-3 sm:px-6 py-8 sm:py-12">
            <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-4">
              <FileText className="w-6 h-6 text-gray-400" />
            </div>
            <p className="text-sm font-semibold text-gray-700">
              {emptyStateTitle}
            </p>
            <p className="text-xs text-gray-500 mt-1 max-w-[260px]">
              {emptyStateDescription}
            </p>
          </div>
        ) : (
          list.map((value, index) => (
            <div
              key={index}
              className={`text-gray-900 flex min-w-0 justify-between gap-3 py-1.5 ${
                list.length - 1 != index ? "border-b border-gray-400" : ""
              }`}
            >
              <div className="min-w-0 break-words">{value.name}</div>
              <div className="flex shrink-0 gap-1 whitespace-nowrap text-right font-bold">
                {Number(value.volume).toLocaleString("id-ID")} {unit}
              </div>
            </div>
          ))
        )}
      </div>
      <p className="text-xs text-gray-500 mt-auto pt-4 border-t border-gray-200 mx-3 sm:mx-6 min-h-[32px] break-words">
        {description}
      </p>
    </div>
  );
}
