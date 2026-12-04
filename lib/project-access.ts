import type { Action, Resource } from "@/hooks/usePrivilege";

export type Project = "gas" | "bbm";

type PrivilegeChecker = (resource: Resource, action: Action) => boolean;

interface ProjectEntry {
  resource: Resource;
  path: string;
}

const PROJECT_ENTRIES: Record<Project, readonly ProjectEntry[]> = {
  gas: [
    { resource: "dashboard_gas", path: "/dashboard/gas" },
    { resource: "data_input_gas", path: "/edit" },
    { resource: "data_transportir_gas", path: "/edit/transportir" },
    { resource: "file_berita_acara_gas", path: "/edit/ba-files" },
    { resource: "file_email_gas", path: "/edit/email-files" },
    { resource: "site_management_gas", path: "/site" },
    { resource: "contracts_gas", path: "/kontrak" },
    { resource: "users_gas", path: "/konfigurasi/pengguna" },
    { resource: "email_ingest_gas", path: "/konfigurasi/email-ingest" },
    { resource: "template_group_gas", path: "/konfigurasi/template-grup" },
    {
      resource: "spreadsheet_source_gas",
      path: "/konfigurasi/spreadsheet-source",
    },
    { resource: "api_keys_gas", path: "/konfigurasi/bot/api-keys" },
    { resource: "system_config_gas", path: "/konfigurasi/data-master" },
    { resource: "monitor_rekonsiliasi_gas", path: "/reconciliation-monitor" },
    { resource: "log_riwayat_gas", path: "/konfigurasi/log-riwayat" },
    { resource: "bot_management_gas", path: "/whatsappbot" },
    { resource: "notification_gas", path: "/notification" },
  ],
  bbm: [
    { resource: "dashboard_bbm", path: "/dashboard/bbm" },
    { resource: "data_input_bbm", path: "/edit-bbm" },
    { resource: "kertas_kerja_bbm", path: "/edit-bbm/kertas-kerja" },
    { resource: "site_management_bbm", path: "/site-bbm" },
    { resource: "users_bbm", path: "/konfigurasi-bbm/pengguna" },
    { resource: "system_config_bbm", path: "/konfigurasi-bbm/data-master" },
    { resource: "email_ingest_bbm", path: "/konfigurasi-bbm/email-ingest" },
    {
      resource: "template_group_bbm",
      path: "/konfigurasi-bbm/template-grup",
    },
    {
      resource: "spreadsheet_source_bbm",
      path: "/konfigurasi-bbm/spreadsheet-source",
    },
    { resource: "api_keys_bbm", path: "/konfigurasi-bbm/bot/api-keys" },
    { resource: "bot_management_bbm", path: "/whatsappbot" },
    { resource: "notification_bbm", path: "/notification-bbm" },
  ],
};

/**
 * Returns the first page in a project that the current user may read.
 * Dashboard/Beranda remains the preferred route, but it is not required.
 */
export function getProjectEntryRoute(
  project: Project,
  hasPrivilege: PrivilegeChecker,
): string | null {
  return (
    PROJECT_ENTRIES[project].find(({ resource }) =>
      hasPrivilege(resource, "READ"),
    )?.path ?? null
  );
}
