"use client";

import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Loader2, MapPin, Shield, X, Save, FileText } from "lucide-react";
import {
  type Role,
  type PrivilegeMapping,
  useRoleResources,
  useRolePrivileges,
  useRoleBbmRegions,
  useRoleKertasKerjaSheets,
  useUpdateRolePrivileges,
  useUpdateRoleBbmRegions,
  useUpdateRoleKertasKerjaSheets,
} from "@/hooks/service/user-api";
import {
  useKertasKerjaMaster,
  useKertasKerjaTemplates,
} from "@/hooks/service/kertas-kerja-api";

interface RolePrivilegeModalProps {
  open: boolean;
  onClose: () => void;
  role: Role | null;
}

export function RolePrivilegeModal({
  open,
  onClose,
  role,
}: RolePrivilegeModalProps) {
  const [mounted, setMounted] = useState(false);

  const { data: resourcesData, isLoading: isLoadingResources } =
    useRoleResources({
      enabled: open,
    });
  const { data: privilegesData, isLoading: isLoadingPrivileges } =
    useRolePrivileges(role?.id || "", {
      enabled: !!role?.id && open,
    });
  const { data: assignedRegions, isLoading: isLoadingAssignedRegions } =
    useRoleBbmRegions(role?.id || "", {
      enabled: !!role?.id && open,
    });
  const { data: assignedSheets, isLoading: isLoadingAssignedSheets } =
    useRoleKertasKerjaSheets(role?.id || "", {
      enabled: !!role?.id && open,
    });
  const { data: availableRegions = [], isLoading: isLoadingRegions } =
    useKertasKerjaMaster("master_region", "BBM", { enabled: open });
  const { data: availableSheets = [], isLoading: isLoadingSheets } =
    useKertasKerjaMaster("master_unit", "BBM", { enabled: open });
  const { data: templates = [], isLoading: isLoadingTemplates } =
    useKertasKerjaTemplates({ enabled: open });
  const updateMutation = useUpdateRolePrivileges();
  const updateRegionsMutation = useUpdateRoleBbmRegions();
  const updateSheetsMutation = useUpdateRoleKertasKerjaSheets();

  // Local state for the checkbox matrix
  // Record<resource, Set<action>>
  const [privilegeMap, setPrivilegeMap] = useState<Record<string, Set<string>>>(
    {},
  );
  const [selectedRegionIds, setSelectedRegionIds] = useState<string[]>([]);
  const [selectedSheetIds, setSelectedSheetIds] = useState<string[]>([]);

  // Sync incoming API data into local state
  useEffect(() => {
    if (privilegesData) {
      const initialMap: Record<string, Set<string>> = {};
      privilegesData.forEach((p) => {
        initialMap[p.resource] = new Set(p.actions);
      });
      setPrivilegeMap(initialMap);
    } else {
      setPrivilegeMap({});
    }
  }, [privilegesData, open]);

  useEffect(() => {
    setSelectedRegionIds((assignedRegions || []).map((region) => region.id));
  }, [assignedRegions, open]);

  useEffect(() => {
    setSelectedSheetIds((assignedSheets || []).map((sheet) => sheet.id));
  }, [assignedSheets, open]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const sheetGroups = useMemo(() => {
    const normalizeName = (value: string) =>
      value.trim().toLocaleLowerCase("id-ID");
    const regionsBySheetName = new Map<string, Set<string>>();

    templates.forEach((template) => {
      if (template.is_active === false) return;
      const sheetName = template.unit_name?.trim();
      const regionName = template.site_region?.trim();
      if (!sheetName || !regionName) return;

      const key = normalizeName(sheetName);
      const regions = regionsBySheetName.get(key) ?? new Set<string>();
      regions.add(regionName);
      regionsBySheetName.set(key, regions);
    });

    const groups = new Map<string, typeof availableSheets>();
    availableSheets.forEach((sheet) => {
      const regions = regionsBySheetName.get(normalizeName(sheet.name));
      const groupNames = regions?.size
        ? Array.from(regions)
        : ["Belum Terpetakan"];

      groupNames.forEach((regionName) => {
        const sheets = groups.get(regionName) ?? [];
        if (!sheets.some((item) => item.id === sheet.id)) {
          sheets.push(sheet);
        }
        groups.set(regionName, sheets);
      });
    });

    return Array.from(groups.entries())
      .map(([regionName, sheets]) => ({
        regionName,
        sheets: [...sheets].sort((first, second) =>
          first.name.localeCompare(second.name, "id"),
        ),
      }))
      .sort((first, second) => {
        if (first.regionName === "Belum Terpetakan") return 1;
        if (second.regionName === "Belum Terpetakan") return -1;
        return first.regionName.localeCompare(second.regionName, "id");
      });
  }, [availableSheets, templates]);

  if (!mounted || !open || !role) return null;

  const isLoading =
    isLoadingResources ||
    isLoadingPrivileges ||
    isLoadingAssignedRegions ||
    isLoadingAssignedSheets ||
    isLoadingRegions ||
    isLoadingSheets ||
    isLoadingTemplates;
  const isSaving =
    updateMutation.isPending ||
    updateRegionsMutation.isPending ||
    updateSheetsMutation.isPending;

  const handleToggle = (resource: string, action: string) => {
    setPrivilegeMap((prev) => {
      const next = { ...prev };
      const currentActions = next[resource]
        ? new Set(next[resource])
        : new Set<string>();

      if (currentActions.has(action)) {
        currentActions.delete(action);
      } else {
        currentActions.add(action);
      }

      next[resource] = currentActions;
      return next;
    });
  };

  const handleToggleRow = (resourceKey: string) => {
    const resourceDef = resourcesData?.find((r) => r.key === resourceKey);
    // If not found in API, assume all actions [CREATE, READ, UPDATE, DELETE]
    let availableActions = resourceDef?.actions || [
      "CREATE",
      "READ",
      "UPDATE",
      "DELETE",
    ];

    if (resourceKey === "external_gas") {
      availableActions = ["READ"];
    }

    setPrivilegeMap((prev) => {
      const next = { ...prev };
      const currentActions = next[resourceKey]
        ? new Set(next[resourceKey])
        : new Set<string>();

      if (currentActions.size === availableActions.length) {
        next[resourceKey] = new Set();
      } else {
        next[resourceKey] = new Set(availableActions);
      }

      return next;
    });
  };

  const allPossibleActions = ["CREATE", "READ", "UPDATE", "DELETE"];

  const toggleRegion = (regionId: string) => {
    setSelectedRegionIds((current) =>
      current.includes(regionId)
        ? current.filter((id) => id !== regionId)
        : [...current, regionId],
    );
  };

  const toggleSheet = (unitId: string) => {
    setSelectedSheetIds((current) =>
      current.includes(unitId)
        ? current.filter((id) => id !== unitId)
        : [...current, unitId],
    );
  };

  const toggleSheetGroup = (unitIds: string[]) => {
    setSelectedSheetIds((current) => {
      const allSelected = unitIds.every((id) => current.includes(id));
      if (allSelected) {
        return current.filter((id) => !unitIds.includes(id));
      }
      return Array.from(new Set([...current, ...unitIds]));
    });
  };

  const handleSave = async () => {
    if (!role.id) return;

    // Transform Set back to Array for API
    // Filter out any legacy resources that are no longer valid (not in resourcesData)
    const validResourceKeys = new Set(resourcesData?.map((r) => r.key) || []);
    const privilegesPayload: PrivilegeMapping[] = Object.entries(privilegeMap)
      .filter(
        ([resource]) =>
          validResourceKeys.size === 0 || validResourceKeys.has(resource),
      )
      .map(([resource, actionsSet]) => ({
        resource,
        actions: Array.from(actionsSet),
      }))
      .filter((p) => p.actions.length > 0);

    try {
      await Promise.all([
        updateMutation.mutateAsync({
          id: role.id,
          payload: { privileges: privilegesPayload },
        }),
        role.name === "SUPERADMIN"
          ? Promise.resolve()
          : updateRegionsMutation.mutateAsync({
              id: role.id,
              regionIds: selectedRegionIds,
            }),
        role.name === "SUPERADMIN"
          ? Promise.resolve()
          : updateSheetsMutation.mutateAsync({
              id: role.id,
              unitIds: selectedSheetIds,
            }),
      ]);
      onClose();
    } catch {
      // Mutation error states are rendered below.
    }
  };

  const BBM_RESOURCES = [
    { key: "dashboard_bbm", label: "Beranda" },
    { key: "data_input_bbm", label: "Data Input" },
    { key: "kertas_kerja_bbm", label: "Kertas Kerja" },
    { key: "site_management_bbm", label: "TBBM & Pembangkit" },
    { key: "users_bbm", label: "Pengguna" },
    { key: "template_group_bbm", label: "Template Grup" },
    { key: "spreadsheet_source_bbm", label: "Spreadsheet" },
    { key: "system_config_bbm", label: "Data Master" },
  ];

  const activeResources = BBM_RESOURCES;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Shield className="text-primary" size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Hak Akses Peran
              </h2>
              <p className="text-sm text-gray-500">
                Edit privileges for:{" "}
                <span className="font-semibold text-primary">{role.name}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-4 border-b border-gray-200 shrink-0 bg-gray-50/50">
          <div className="flex space-x-6">
            <div className="pb-3 text-sm font-medium border-b-2 border-primary text-primary">
              BBM
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1 bg-gray-50/30">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Loader2 className="w-8 h-8 text-secondary animate-spin" />
              <p className="text-gray-500 text-sm">
                Memuat konfigurasi hak akses...
              </p>
            </div>
          ) : updateMutation.isError ||
            updateRegionsMutation.isError ||
            updateSheetsMutation.isError ? (
            <div className="bg-red-50 text-red-700 p-4 rounded-lg text-sm">
              Gagal menyimpan perubahan. Silakan coba lagi.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="border border-gray-200 rounded-xl overflow-hidden shadow-sm bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-primary text-white">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium w-48 border-r border-[#0d4a5c]">
                        Resource / Modul
                      </th>
                      {allPossibleActions.map((action) => (
                        <th
                          key={action}
                          className="px-4 py-3 text-center font-semibold tracking-wider uppercase text-xs border-r border-[#0d4a5c]"
                        >
                          {action}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {activeResources.map((resDef, i) => {
                      const resourceKey = resDef.key;
                      // Usually we get available actions from API, but we know it's CRUD
                      const resourceFromApi = resourcesData?.find(
                        (r) => r.key === resourceKey,
                      );
                      let availableActions =
                        resourceFromApi?.actions || allPossibleActions;

                      // Khusus untuk Eksternal (Non EPI), hanya ada satu aksi (READ)
                      if (resourceKey === "external_gas") {
                        availableActions = ["READ"];
                      }

                      const isEven = i % 2 === 0;
                      const rowSet = privilegeMap[resourceKey] || new Set();
                      const isAllSelected =
                        !!availableActions.length &&
                        rowSet.size === availableActions.length;

                      return (
                        <tr
                          key={resourceKey}
                          className={`hover:bg-secondary/5 transition-colors ${isEven ? "bg-white" : "bg-gray-50/50"}`}
                        >
                          <td className="px-4 py-3 border-r border-gray-200 font-medium text-gray-700 uppercase tracking-wide text-xs">
                            <label className="flex items-center gap-2 cursor-pointer w-full h-full group">
                              <input
                                type="checkbox"
                                checked={isAllSelected}
                                onChange={() => handleToggleRow(resourceKey)}
                                className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary cursor-pointer"
                              />
                              <span className="group-hover:text-primary transition-colors">
                                {resDef.label}
                              </span>
                            </label>
                          </td>
                          {allPossibleActions.map((action) => {
                            if (resourceKey === "external_gas") {
                              return (
                                <td
                                  key={action}
                                  className="px-4 py-3 border-r border-gray-200 text-center bg-gray-50/50"
                                />
                              );
                            }

                            const isAvailable =
                              availableActions.includes(action);
                            const isChecked = rowSet.has(action);

                            if (!isAvailable) {
                              return (
                                <td
                                  key={action}
                                  className="px-4 py-3 border-r border-gray-200 text-center bg-gray-50/50"
                                >
                                  <div className="w-4 h-4 mx-auto border border-gray-200 rounded block bg-gray-100" />
                                </td>
                              );
                            }

                            return (
                              <td
                                key={action}
                                className="px-4 py-3 border-r border-gray-200 text-center"
                              >
                                <label className="flex items-center justify-center w-full h-full cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() =>
                                      handleToggle(resourceKey, action)
                                    }
                                    className="w-4 h-4 text-secondary border-gray-300 rounded focus:ring-secondary cursor-pointer"
                                  />
                                </label>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                      <MapPin size={17} className="text-primary" />
                      Akses Region Kertas Kerja BBM
                    </h3>
                    <p className="mt-1 text-xs text-gray-500">
                      Pengguna memperoleh gabungan region dari seluruh peran
                      yang dimilikinya.
                    </p>
                  </div>
                  {role.name !== "SUPERADMIN" &&
                    availableRegions.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedRegionIds(
                            selectedRegionIds.length === availableRegions.length
                              ? []
                              : availableRegions.map((region) => region.id),
                          )
                        }
                        className="shrink-0 text-xs font-semibold text-primary hover:underline"
                      >
                        {selectedRegionIds.length === availableRegions.length
                          ? "Hapus semua"
                          : "Pilih semua"}
                      </button>
                    )}
                </div>

                {role.name === "SUPERADMIN" ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                    SUPERADMIN otomatis memiliki akses ke seluruh region BBM.
                  </div>
                ) : availableRegions.length === 0 ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
                    Master region BBM belum tersedia.
                  </div>
                ) : (
                  <div className="grid max-h-52 grid-cols-1 gap-2 overflow-y-auto rounded-lg border border-gray-200 p-3 sm:grid-cols-2 lg:grid-cols-3">
                    {availableRegions.map((region) => (
                      <label
                        key={region.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg p-2 hover:bg-gray-50"
                      >
                        <input
                          type="checkbox"
                          checked={selectedRegionIds.includes(region.id)}
                          onChange={() => toggleRegion(region.id)}
                          className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                        />
                        <span className="text-sm text-gray-700">
                          {region.name}
                        </span>
                      </label>
                    ))}
                  </div>
                )}

                {role.name !== "SUPERADMIN" &&
                  selectedRegionIds.length === 0 && (
                    <p className="mt-2 text-xs font-medium text-amber-600">
                      Peran ini tidak akan memberikan akses ke region Kertas
                      Kerja BBM mana pun.
                    </p>
                  )}
              </section>

              <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                      <FileText size={17} className="text-primary" />
                      Sheet Kertas Kerja BBM yang Dapat Diedit
                    </h3>
                    <p className="mt-1 text-xs text-gray-500">
                      Sheet tetap terlihat pada Kertas Kerja, tetapi hanya sheet
                      yang dipilih yang dapat diubah. Sheet dikelompokkan sesuai
                      region template aktifnya.
                    </p>
                  </div>
                  {role.name !== "SUPERADMIN" && availableSheets.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedSheetIds(
                          selectedSheetIds.length === availableSheets.length
                            ? []
                            : availableSheets.map((sheet) => sheet.id),
                        )
                      }
                      className="shrink-0 text-xs font-semibold text-primary hover:underline"
                    >
                      {selectedSheetIds.length === availableSheets.length
                        ? "Hapus semua"
                        : "Pilih semua"}
                    </button>
                  )}
                </div>

                {role.name === "SUPERADMIN" ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                    SUPERADMIN otomatis dapat mengedit seluruh sheet Kertas
                    Kerja BBM.
                  </div>
                ) : availableSheets.length === 0 ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
                    Master unit BBM belum tersedia.
                  </div>
                ) : (
                  <div className="grid max-h-[32rem] grid-cols-1 gap-3 overflow-y-auto pr-1 lg:grid-cols-2">
                    {sheetGroups.map(({ regionName, sheets }) => {
                      const unitIds = sheets.map((sheet) => sheet.id);
                      const selectedCount = unitIds.filter((id) =>
                        selectedSheetIds.includes(id),
                      ).length;
                      const allSelected = selectedCount === unitIds.length;

                      return (
                        <div
                          key={regionName}
                          className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50/60"
                        >
                          <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-3">
                            <div className="min-w-0">
                              <h4 className="flex items-center gap-2 truncate text-sm font-semibold text-gray-900">
                                <MapPin
                                  size={15}
                                  className={
                                    regionName === "Belum Terpetakan"
                                      ? "text-amber-500"
                                      : "text-primary"
                                  }
                                />
                                {regionName}
                              </h4>
                              <p className="mt-0.5 text-xs text-gray-500">
                                {selectedCount} dari {sheets.length} sheet
                                dipilih
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleSheetGroup(unitIds)}
                              className="shrink-0 text-xs font-semibold text-primary hover:underline"
                            >
                              {allSelected ? "Hapus semua" : "Pilih semua"}
                            </button>
                          </div>
                          <div className="grid grid-cols-1 gap-1 p-3 sm:grid-cols-2">
                            {sheets.map((sheet) => (
                              <label
                                key={`${regionName}-${sheet.id}`}
                                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 hover:bg-white"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedSheetIds.includes(sheet.id)}
                                  onChange={() => toggleSheet(sheet.id)}
                                  className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                                />
                                <span className="truncate text-sm text-gray-700">
                                  {sheet.name}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {role.name !== "SUPERADMIN" &&
                  selectedSheetIds.length === 0 && (
                    <p className="mt-2 text-xs font-medium text-amber-600">
                      Peran ini tidak akan dapat mengedit sheet Kertas Kerja BBM
                      mana pun.
                    </p>
                  )}
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex items-center justify-end gap-3 shrink-0 rounded-b-2xl">
          <button
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Batal
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving || isLoading}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg hover:brightness-90 transition-all hover:shadow-md active:scale-95 disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}
            Simpan Perubahan
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
