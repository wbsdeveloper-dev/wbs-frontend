"use client";

import React, { useState, useMemo } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Loader2,
  FileSpreadsheet,
  AlertCircle,
  AlertTriangle,
  ExternalLink,
  ToggleLeft,
  ToggleRight,
  ChevronDown,
  ChevronUp,
  Layers,
} from "lucide-react";
import Card from "@/app/components/ui/Card";
import { Modal } from "@/app/components/ui";
import CronScheduleSelector, {
  getCronLabel,
} from "@/app/components/ui/CronScheduleSelector";
import {
  useSpreadsheetSources,
  useCreateSpreadsheetSource,
  useUpdateSpreadsheetSource,
  useDeleteSpreadsheetSource,
  type SpreadsheetSource,
  type CreateSpreadsheetSourcePayload,
  type UpdateSpreadsheetSourcePayload,
} from "@/hooks/service/config-api";
import { usePrivilege } from "@/hooks/usePrivilege";
import { useAuth } from "@/components/providers/auth-provider";
import { useRouter } from "next/navigation";

function extractSpreadsheetId(url: string): string | null {
  const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

function buildSheetUrl(spreadsheetId: string): string {
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
}

interface SourceFormData {
  name: string;
  spreadsheetUrl: string;
  sheetName: string;
  cronSchedule: string;
  dataStartRow: number;
  dataEndRow: number | "";
}

const EMPTY_FORM: SourceFormData = {
  name: "",
  spreadsheetUrl: "",
  sheetName: "",
  cronSchedule: "0 11,23 * * *",
  dataStartRow: 1,
  dataEndRow: "",
};

// ─── Grouped card per spreadsheet ─────────────────────────────────────────

interface SpreadsheetGroup {
  spreadsheetId: string;
  sheets: SpreadsheetSource[];
}

interface GroupedCardProps {
  group: SpreadsheetGroup;
  onEdit: (source: SpreadsheetSource) => void;
  onToggle: (source: SpreadsheetSource) => void;
  onDelete: (id: string) => void;
  onAddSheet: (spreadsheetId: string) => void;
  deleteConfirmId: string | null;
  setDeleteConfirmId: (id: string | null) => void;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

function GroupedSpreadsheetCard({
  group,
  onEdit,
  onToggle,
  onDelete,
  onAddSheet,
  deleteConfirmId,
  setDeleteConfirmId,
  canCreate,
  canUpdate,
  canDelete,
}: GroupedCardProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const { spreadsheetId, sheets } = group;
  const activeCount = sheets.filter((s) => s.isEnabled).length;
  const unassignedCount = sheets.filter(
    (source) => (source.assignedTemplateCount ?? 0) === 0,
  ).length;

  return (
    <Card className="hover:shadow-md transition-shadow duration-200">
      {/* Group header */}
      <div className="flex items-center justify-between gap-4 mb-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="flex-shrink-0 w-9 h-9 bg-secondary/10 rounded-lg flex items-center justify-center">
            <Layers size={18} className="text-secondary" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-gray-400">Spreadsheet ID</span>
              <code className="text-xs text-gray-600 bg-gray-50 px-1.5 py-0.5 rounded font-mono truncate max-w-[220px]">
                {spreadsheetId}
              </code>
              <a
                href={buildSheetUrl(spreadsheetId)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-secondary hover:text-primary"
                title="Buka di Google Sheets"
              >
                <ExternalLink size={12} />
              </a>
            </div>
            <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-gray-500 mt-0.5">
              <span>{sheets.length} sheet</span>
              <span>&middot;</span>
              <span className="text-green-600 font-medium">
                {activeCount} aktif
              </span>
              {unassignedCount > 0 && (
                <>
                  <span>&middot;</span>
                  <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                    <AlertTriangle size={11} />
                    {unassignedCount} belum di-assign
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canCreate && (
            <button
              onClick={() => onAddSheet(spreadsheetId)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-primary bg-primary/10 rounded-lg hover:bg-primary/20 transition-colors"
              title="Tambah sheet baru ke spreadsheet ini"
            >
              <Plus size={13} />
              Tambah Sheet
            </button>
          )}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors text-gray-500"
            title={isExpanded ? "Sembunyikan" : "Tampilkan"}
          >
            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {/* Sheet rows */}
      {isExpanded && (
        <div className="border-t border-gray-100 pt-3 space-y-2">
          {sheets.map((source) => {
            const isUnassigned = (source.assignedTemplateCount ?? 0) === 0;

            return (
              <div
                key={source.id}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-colors ${
                  isUnassigned
                    ? "border-amber-300 bg-amber-50/70 hover:bg-amber-50"
                    : "border-gray-100 bg-gray-50/70 hover:bg-gray-100/60"
                }`}
              >
                {/* Sheet info */}
                <FileSpreadsheet
                  size={16}
                  className="text-secondary shrink-0"
                />
                <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-0.5 text-xs">
                  {/* Name */}
                  <div className="sm:col-span-2 lg:col-span-1">
                    <p className="font-semibold text-gray-900 truncate">
                      {source.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-1 mt-0.5">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded-full ${
                          source.isEnabled
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        <span
                          className={`w-1 h-1 rounded-full ${
                            source.isEnabled ? "bg-green-500" : "bg-gray-400"
                          }`}
                        />
                        {source.isEnabled ? "Aktif" : "Nonaktif"}
                      </span>
                      {isUnassigned && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800"
                          title="Spreadsheet source ini belum di-assign ke template data"
                        >
                          <AlertTriangle size={10} />
                          Belum di-assign ke template
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Sheet tab */}
                  <div>
                    <span className="text-gray-400">Sheet</span>
                    <p className="text-gray-700 font-medium truncate">
                      {source.sheetName}
                    </p>
                  </div>

                  {/* Cron */}
                  <div>
                    <span className="text-gray-400">Jadwal</span>
                    <p
                      className="text-gray-700 truncate"
                      title={source.cronSchedule || undefined}
                    >
                      {getCronLabel(source.cronSchedule)}
                    </p>
                  </div>

                  {/* Start row */}
                  <div>
                    <span className="text-gray-400">Mulai baris</span>
                    <p className="text-gray-700 font-medium">
                      {source.dataStartRow ?? 1}{" "}
                      {source.dataEndRow ? `- ${source.dataEndRow}` : ""}
                    </p>
                  </div>
                </div>

                {/* Per-sheet actions */}
                {(canUpdate || canDelete) && (
                  <div className="flex items-center gap-1 shrink-0">
                    {canUpdate && (
                      <button
                        onClick={() => onToggle(source)}
                        className="p-1.5 rounded-lg hover:bg-white transition-colors"
                        title={source.isEnabled ? "Nonaktifkan" : "Aktifkan"}
                      >
                        {source.isEnabled ? (
                          <ToggleRight size={18} className="text-green-500" />
                        ) : (
                          <ToggleLeft size={18} className="text-gray-400" />
                        )}
                      </button>
                    )}
                    {canUpdate && (
                      <button
                        onClick={() => onEdit(source)}
                        className="p-1.5 rounded-lg hover:bg-white transition-colors"
                        title="Edit"
                      >
                        <Pencil size={14} className="text-gray-500" />
                      </button>
                    )}
                    {canDelete &&
                      (deleteConfirmId === source.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => onDelete(source.id)}
                            className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 transition-colors"
                            title="Konfirmasi hapus"
                          >
                            <Check size={14} className="text-red-600" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(null)}
                            className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                            title="Batal"
                          >
                            <X size={14} className="text-gray-500" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirmId(source.id)}
                          className="p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                          title="Hapus"
                        >
                          <Trash2
                            size={14}
                            className="text-gray-400 hover:text-red-500"
                          />
                        </button>
                      ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────

export default function SpreadsheetSourcePage() {
  const router = useRouter();
  const { hasPrivilege } = usePrivilege();
  const { isLoading: isAuthLoading } = useAuth();

  const canRead = hasPrivilege("spreadsheet_source", "READ");
  const canCreate = hasPrivilege("spreadsheet_source", "CREATE");
  const canUpdate = hasPrivilege("spreadsheet_source", "UPDATE");
  const canDelete = hasPrivilege("spreadsheet_source", "DELETE");

  const {
    data: sources = [],
    isLoading,
    isError,
  } = useSpreadsheetSources("GAS PIPA,LNG");
  const createMutation = useCreateSpreadsheetSource();
  const updateMutation = useUpdateSpreadsheetSource();
  const deleteMutation = useDeleteSpreadsheetSource();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<SpreadsheetSource | null>(
    null,
  );
  const [formData, setFormData] = useState<SourceFormData>(EMPTY_FORM);
  const [lockedSpreadsheetId, setLockedSpreadsheetId] = useState<string | null>(
    null,
  );
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Filter sources client-side to strictly show GAS PIPA and LNG sources
  const filteredSources = useMemo(() => {
    return sources.filter(
      (s) => s.commodity === "GAS PIPA" || s.commodity === "LNG",
    );
  }, [sources]);

  const unassignedSourceCount = useMemo(
    () =>
      filteredSources.filter(
        (source) => (source.assignedTemplateCount ?? 0) === 0,
      ).length,
    [filteredSources],
  );

  // Group sources by spreadsheetId
  const groups = useMemo<SpreadsheetGroup[]>(() => {
    const map = new Map<string, SpreadsheetSource[]>();
    for (const source of filteredSources) {
      const existing = map.get(source.spreadsheetId) ?? [];
      map.set(source.spreadsheetId, [...existing, source]);
    }
    return Array.from(map.entries()).map(([spreadsheetId, sheets]) => ({
      spreadsheetId,
      sheets,
    }));
  }, [filteredSources]);

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  };

  const openCreateModal = (prefillSpreadsheetId?: string) => {
    setEditingSource(null);
    setLockedSpreadsheetId(prefillSpreadsheetId ?? null);
    setFormData({
      ...EMPTY_FORM,
      spreadsheetUrl: prefillSpreadsheetId
        ? buildSheetUrl(prefillSpreadsheetId)
        : "",
    });
    setIsModalOpen(true);
  };

  const openEditModal = (source: SpreadsheetSource) => {
    setEditingSource(source);
    setLockedSpreadsheetId(null);
    setFormData({
      name: source.name,
      spreadsheetUrl: buildSheetUrl(source.spreadsheetId),
      sheetName: source.sheetName,
      cronSchedule: source.cronSchedule || "",
      dataStartRow: source.dataStartRow || 1,
      dataEndRow: source.dataEndRow || "",
    });
    setIsModalOpen(true);
  };

  const handleSubmit = () => {
    if (
      !formData.name.trim() ||
      !formData.spreadsheetUrl.trim() ||
      !formData.sheetName.trim()
    ) {
      showNotification(
        "error",
        "Nama, Spreadsheet URL, dan Sheet Name wajib diisi",
      );
      return;
    }

    const spreadsheetId = extractSpreadsheetId(formData.spreadsheetUrl);
    if (!spreadsheetId) {
      showNotification(
        "error",
        "URL Google Sheets tidak valid. Pastikan format: https://docs.google.com/spreadsheets/d/...",
      );
      return;
    }

    if (editingSource) {
      const payload: UpdateSpreadsheetSourcePayload = {
        name: formData.name,
        spreadsheetId,
        sheetName: formData.sheetName,
        cronSchedule: formData.cronSchedule || undefined,
        dataStartRow: formData.dataStartRow,
        dataEndRow:
          formData.dataEndRow === "" ? undefined : Number(formData.dataEndRow),
        commodity: editingSource.commodity || "GAS PIPA",
      };
      updateMutation.mutate(
        { id: editingSource.id, payload },
        {
          onSuccess: () => {
            showNotification(
              "success",
              "Spreadsheet source berhasil diperbarui",
            );
            setIsModalOpen(false);
          },
          onError: (err) => showNotification("error", err.message),
        },
      );
    } else {
      const payload: CreateSpreadsheetSourcePayload = {
        name: formData.name,
        spreadsheetId,
        sheetName: formData.sheetName,
        cronSchedule: formData.cronSchedule || undefined,
        dataStartRow: formData.dataStartRow,
        dataEndRow:
          formData.dataEndRow === "" ? undefined : Number(formData.dataEndRow),
        commodity: "GAS PIPA",
      };
      createMutation.mutate(payload, {
        onSuccess: () => {
          showNotification("success", "Spreadsheet source berhasil dibuat");
          setIsModalOpen(false);
        },
        onError: (err) => showNotification("error", err.message),
      });
    }
  };

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => {
        showNotification("success", "Spreadsheet source berhasil dihapus");
        setDeleteConfirmId(null);
      },
      onError: (err) => {
        showNotification("error", err.message);
        setDeleteConfirmId(null);
      },
    });
  };

  const handleToggleEnabled = (source: SpreadsheetSource) => {
    updateMutation.mutate(
      { id: source.id, payload: { isEnabled: !source.isEnabled } },
      {
        onSuccess: () => {
          showNotification(
            "success",
            `Source "${source.name}" ${!source.isEnabled ? "diaktifkan" : "dinonaktifkan"}`,
          );
        },
        onError: (err) => showNotification("error", err.message),
      },
    );
  };

  // Redirect if unauthorized
  React.useEffect(() => {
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
    <div className="min-h-screen p-4 md:p-6 lg:p-8">
      {/* Notification */}
      {notification && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg animate-slideIn ${
            notification.type === "success"
              ? "bg-green-50 text-green-800 border border-green-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          {notification.type === "success" ? (
            <Check size={18} />
          ) : (
            <AlertCircle size={18} />
          )}
          <span className="text-sm font-medium">{notification.message}</span>
          <button
            onClick={() => setNotification(null)}
            className="ml-2 hover:opacity-70"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="mb-6 md:mb-8 animate-fadeIn">
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
          <span>Dashboard</span>
          <span className="text-gray-400">/</span>
          <span>Konfigurasi Sistem</span>
          <span className="text-gray-400">/</span>
          <span className="text-primary font-medium">Spreadsheet Source</span>
        </div>
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
          Spreadsheet Source
        </h1>
        <p className="text-gray-600 mt-1 text-sm md:text-base">
          Kelola sumber data Google Sheets untuk ingestion otomatis.
        </p>
      </div>

      {/* Action Bar */}
      <Card className="mb-6 animate-fadeIn" style={{ animationDelay: "100ms" }}>
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500">
            <span>
              {filteredSources.length} sumber data &middot; {groups.length}{" "}
              spreadsheet unik
            </span>
            {unassignedSourceCount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                <AlertTriangle size={13} />
                {unassignedSourceCount} belum di-assign ke template
              </span>
            )}
          </div>
          {canCreate && (
            <button
              onClick={() => openCreateModal()}
              className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-sm font-medium rounded-lg hover:bg-[#0d4a5c] transition-all duration-200 hover:shadow-md active:scale-95"
            >
              <Plus size={18} />
              Tambah Source
            </button>
          )}
        </div>
      </Card>

      {/* Grouped Sources List */}
      <div
        className="space-y-4 animate-fadeIn"
        style={{ animationDelay: "200ms" }}
      >
        {isLoading ? (
          <Card className="flex items-center justify-center py-16">
            <div className="text-center text-gray-500">
              <Loader2 className="w-8 h-8 mx-auto mb-3 animate-spin text-secondary" />
              <p className="text-sm">Memuat spreadsheet sources...</p>
            </div>
          </Card>
        ) : isError ? (
          <Card className="flex items-center justify-center py-16">
            <div className="text-center text-red-500">
              <AlertCircle className="w-8 h-8 mx-auto mb-3" />
              <p className="text-sm">Gagal memuat data</p>
            </div>
          </Card>
        ) : groups.length === 0 ? (
          <Card className="flex items-center justify-center py-16">
            <div className="text-center text-gray-500">
              <FileSpreadsheet className="w-12 h-12 mx-auto mb-3 opacity-40" />
              <p className="text-sm">Belum ada spreadsheet source</p>
              <p className="text-xs mt-1">
                Klik &quot;Tambah Source&quot; untuk membuat yang baru
              </p>
            </div>
          </Card>
        ) : (
          groups.map((group) => (
            <GroupedSpreadsheetCard
              key={group.spreadsheetId}
              group={group}
              onEdit={openEditModal}
              onToggle={handleToggleEnabled}
              onDelete={handleDelete}
              onAddSheet={(id) => openCreateModal(id)}
              deleteConfirmId={deleteConfirmId}
              setDeleteConfirmId={setDeleteConfirmId}
              canCreate={canCreate}
              canUpdate={canUpdate}
              canDelete={canDelete}
            />
          ))
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          editingSource
            ? "Edit Spreadsheet Source"
            : "Tambah Spreadsheet Source"
        }
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Nama <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-secondary focus:border-transparent"
              placeholder="Contoh: SERAPAN GAS 2026 JANUARI"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Google Sheets URL <span className="text-red-500">*</span>
              {lockedSpreadsheetId && (
                <span className="ml-2 text-xs text-secondary font-normal">
                  (dikunci — sheet baru untuk spreadsheet yang sama)
                </span>
              )}
            </label>
            <input
              type="url"
              value={formData.spreadsheetUrl}
              onChange={(e) =>
                !lockedSpreadsheetId &&
                setFormData({ ...formData, spreadsheetUrl: e.target.value })
              }
              readOnly={!!lockedSpreadsheetId}
              className={`w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-secondary focus:border-transparent ${
                lockedSpreadsheetId
                  ? "bg-gray-50 cursor-not-allowed opacity-70"
                  : ""
              }`}
              placeholder="https://docs.google.com/spreadsheets/d/.../edit"
            />
            {formData.spreadsheetUrl && (
              <p className="text-xs text-gray-500 mt-1">
                ID:{" "}
                <code className="bg-gray-50 px-1 rounded">
                  {extractSpreadsheetId(formData.spreadsheetUrl) ||
                    "tidak valid"}
                </code>
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Sheet Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.sheetName}
                onChange={(e) =>
                  setFormData({ ...formData, sheetName: e.target.value })
                }
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-secondary focus:border-transparent"
                placeholder="Contoh: Januari atau 1"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Data Start Row
              </label>
              <input
                type="number"
                min="1"
                value={formData.dataStartRow}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    dataStartRow: parseInt(e.target.value) || 1,
                  })
                }
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-secondary focus:border-transparent"
                placeholder="10"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Data End Row{" "}
                <span className="text-gray-400 font-normal">(Opsional)</span>
              </label>
              <input
                type="number"
                min="1"
                value={formData.dataEndRow}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    dataEndRow:
                      e.target.value === ""
                        ? ""
                        : parseInt(e.target.value) || "",
                  })
                }
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-secondary focus:border-transparent"
                placeholder="Biarkan kosong untuk sampai baris terakhir"
              />
            </div>
          </div>

          <CronScheduleSelector
            value={formData.cronSchedule}
            onChange={(v) => setFormData({ ...formData, cronSchedule: v })}
          />

          <div className="flex gap-3 pt-4 border-t border-gray-200">
            <button
              onClick={() => setIsModalOpen(false)}
              className="flex-1 px-4 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-all duration-200"
            >
              Batal
            </button>
            <button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-primary rounded-lg hover:bg-[#0d4a5c] transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {createMutation.isPending || updateMutation.isPending ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 size={14} className="animate-spin" />
                  Menyimpan...
                </span>
              ) : editingSource ? (
                "Simpan Perubahan"
              ) : (
                "Buat"
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* CSS Animations */}
      <style jsx global>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateX(20px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
        .animate-fadeIn {
          animation: fadeIn 0.4s ease-out forwards;
        }
        .animate-slideIn {
          animation: slideIn 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
