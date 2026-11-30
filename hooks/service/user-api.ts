// User API service — wraps all user-related endpoints
// from WBS Platform Backend API.

import { getAccessToken } from "@/lib/auth";
import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseQueryOptions,
  type UseMutationOptions,
} from "@tanstack/react-query";

export const USER_API_HOST =
  process.env.NEXT_PUBLIC_API_HOST || "http://localhost:3005/api";

// ---------------------------------------------------------------------------
// Standard API envelope
// ---------------------------------------------------------------------------

interface ApiResponse<T = unknown> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  meta?: {
    requestId?: string;
    timestamp?: string;
  };
}

class UserApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "UserApiError";
  }
}

// ---------------------------------------------------------------------------
// Base fetcher (with automatic auth header injection)
// ---------------------------------------------------------------------------

async function userFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<{
  data: T;
  meta?: ApiResponse["meta"];
  pagination?: ApiResponse["pagination"];
}> {
  const url = `${USER_API_HOST}${path}`;
  const accessToken = getAccessToken();

  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...options.headers,
    },
  });

  if (!res.ok) {
    let msg = res.statusText;
    try {
      const body = (await res.json()) as ApiResponse;
      if (body.error) msg = body.error;
      else if (body.message) msg = body.message;
    } catch {
      /* ignore parse errors */
    }
    throw new UserApiError(res.status, msg);
  }

  const body = (await res.json()) as ApiResponse<T>;

  if (!body.success) {
    throw new UserApiError(
      res.status,
      body.error || body.message || "Unknown API error",
    );
  }

  // Support paginated responses
  return { data: body.data, meta: body.meta, pagination: body.pagination };
}

// Helper to extract just the data for non-paginated hooks
async function userFetchData<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const { data } = await userFetch<T>(path, options);
  return data;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Role {
  id: string;
  name: string;
  description: string;
}

export interface RoleBbmRegionScope {
  id: string;
  name: string;
}

export interface RoleKertasKerjaSheetScope {
  id: string;
  name: string;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  status: "ACTIVE" | "DISABLED";
  lastLoginAt?: string;
  createdAt?: string;
  roles: string[]; // List of role names or IDs
}

export interface PaginatedUsers {
  users: User[];
  meta: {
    page: number;
    limit: number;
    total: number;
  };
}

export interface CreateUserPayload {
  email: string;
  fullName: string;
  password?: string;
  status?: "ACTIVE" | "DISABLED";
  roles?: string[];
}

export interface UpdateUserPayload {
  email?: string;
  fullName?: string;
  password?: string;
  status?: "ACTIVE" | "DISABLED";
  roles?: string[];
}

export interface PrivilegeMapping {
  resource: string;
  actions: string[];
}

export interface ResourceDefinition {
  key: string;
  actions: string[];
}

// ---------------------------------------------------------------------------
// Helper to build query string
// ---------------------------------------------------------------------------

function buildQuery(
  params: Record<string, string | number | boolean | undefined>,
): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      parts.push(
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
      );
    }
  }
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

// ---------------------------------------------------------------------------
// Query key factory
// ---------------------------------------------------------------------------

export const userKeys = {
  all: ["users"] as const,
  roles: () => [...userKeys.all, "roles"] as const,
  roleResources: () => [...userKeys.roles(), "resources"] as const,
  rolePrivileges: (id: string) =>
    [...userKeys.roles(), "privileges", id] as const,
  roleBbmRegions: (id: string) =>
    [...userKeys.roles(), "bbm-regions", id] as const,
  roleKertasKerjaSheets: (id: string) =>
    [...userKeys.roles(), "kertas-kerja-sheets", id] as const,
  users: (filters?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }) => [...userKeys.all, "list", filters] as const,
  user: (id: string) => [...userKeys.all, "detail", id] as const,
};

// ---------------------------------------------------------------------------
// API functions
// ---------------------------------------------------------------------------

export async function getUsers(filters?: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
}): Promise<PaginatedUsers> {
  const query = buildQuery({
    page: filters?.page ?? 1,
    limit: filters?.limit ?? 20,
    status: filters?.status,
    search: filters?.search,
  });
  const res = await userFetch<User[]>(`/users${query}`);
  return {
    users: res.data,
    meta: {
      page: res.pagination?.page ?? 1,
      limit: res.pagination?.limit ?? 20,
      total: res.pagination?.total ?? 0,
    },
  };
}

export function getUser(id: string) {
  return userFetchData<User>(`/users/${id}`);
}

export function createUser(payload: CreateUserPayload) {
  return userFetchData<{ id: string; message: string }>("/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateUser(id: string, payload: UpdateUserPayload) {
  return userFetchData<{ id: string; updated: boolean }>(`/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteUser(id: string) {
  return userFetchData<{ success: boolean; message: string }>(`/users/${id}`, {
    method: "DELETE",
  });
}

export function getRoles() {
  return userFetchData<Role[]>("/roles");
}

export function createRole(payload: { name: string; description: string }) {
  return userFetchData<Role>("/roles", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteRole(id: string) {
  return userFetchData<{ success: boolean; message: string }>(`/roles/${id}`, {
    method: "DELETE",
  });
}

export function getRoleResources() {
  return userFetchData<ResourceDefinition[]>("/roles/resources");
}

export function getRolePrivileges(id: string) {
  return userFetchData<PrivilegeMapping[]>(`/roles/${id}/privileges`);
}

export function getRoleBbmRegions(id: string) {
  return userFetchData<RoleBbmRegionScope[]>(`/roles/${id}/bbm-regions`);
}

export function updateRoleBbmRegions(id: string, regionIds: string[]) {
  return userFetchData<{ message: string }>(`/roles/${id}/bbm-regions`, {
    method: "PUT",
    body: JSON.stringify({ regionIds }),
  });
}

export function getRoleKertasKerjaSheets(id: string) {
  return userFetchData<RoleKertasKerjaSheetScope[]>(
    `/roles/${id}/kertas-kerja-sheets`,
  );
}

export function updateRoleKertasKerjaSheets(id: string, unitIds: string[]) {
  return userFetchData<{ message: string }>(
    `/roles/${id}/kertas-kerja-sheets`,
    {
      method: "PUT",
      body: JSON.stringify({ unitIds }),
    },
  );
}

export function updateRolePrivileges(
  id: string,
  payload: { privileges: PrivilegeMapping[] },
) {
  return userFetchData<{ success: boolean }>(`/roles/${id}/privileges`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

// ---------------------------------------------------------------------------
// React Query hooks
// ---------------------------------------------------------------------------

export function useRoles(options?: Partial<UseQueryOptions<Role[]>>) {
  return useQuery({
    queryKey: userKeys.roles(),
    queryFn: () => getRoles(),
    ...options,
  });
}

export function useCreateRole(
  options?: Partial<
    UseMutationOptions<Role, Error, { name: string; description: string }>
  >,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => createRole(payload),
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: userKeys.roles() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

export function useDeleteRole(
  options?: Partial<
    UseMutationOptions<{ success: boolean; message: string }, Error, string>
  >,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteRole(id),
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: userKeys.roles() });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

export function useRoleResources(
  options?: Partial<UseQueryOptions<ResourceDefinition[]>>,
) {
  return useQuery({
    queryKey: userKeys.roleResources(),
    queryFn: () => getRoleResources(),
    ...options,
  });
}

export function useRolePrivileges(
  id: string,
  options?: Partial<UseQueryOptions<PrivilegeMapping[]>>,
) {
  return useQuery({
    queryKey: userKeys.rolePrivileges(id),
    queryFn: () => getRolePrivileges(id),
    enabled: !!id,
    ...options,
  });
}

export function useRoleBbmRegions(
  id: string,
  options?: Partial<UseQueryOptions<RoleBbmRegionScope[]>>,
) {
  return useQuery({
    queryKey: userKeys.roleBbmRegions(id),
    queryFn: () => getRoleBbmRegions(id),
    enabled: !!id,
    ...options,
  });
}

export function useUpdateRoleBbmRegions(
  options?: Partial<
    UseMutationOptions<
      { message: string },
      Error,
      { id: string; regionIds: string[] }
    >
  >,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, regionIds }) => updateRoleBbmRegions(id, regionIds),
    onSuccess: (...args) => {
      const variables = args[1];
      qc.invalidateQueries({
        queryKey: userKeys.roleBbmRegions(variables.id),
      });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

export function useRoleKertasKerjaSheets(
  id: string,
  options?: Partial<UseQueryOptions<RoleKertasKerjaSheetScope[]>>,
) {
  return useQuery({
    queryKey: userKeys.roleKertasKerjaSheets(id),
    queryFn: () => getRoleKertasKerjaSheets(id),
    enabled: !!id,
    ...options,
  });
}

export function useUpdateRoleKertasKerjaSheets(
  options?: Partial<
    UseMutationOptions<
      { message: string },
      Error,
      { id: string; unitIds: string[] }
    >
  >,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, unitIds }) => updateRoleKertasKerjaSheets(id, unitIds),
    onSuccess: (...args) => {
      const variables = args[1];
      qc.invalidateQueries({
        queryKey: userKeys.roleKertasKerjaSheets(variables.id),
      });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

export function useUpdateRolePrivileges(
  options?: Partial<
    UseMutationOptions<
      { success: boolean },
      Error,
      { id: string; payload: { privileges: PrivilegeMapping[] } }
    >
  >,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => updateRolePrivileges(id, payload),
    onSuccess: (_, { id }, ...args) => {
      qc.invalidateQueries({ queryKey: userKeys.rolePrivileges(id) });
      options?.onSuccess?.(
        _,
        {
          id,
          payload: {
            privileges: [],
          },
        },
        ...args,
      );
    },
    ...options,
  });
}

export function useUsers(
  filters?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  },
  options?: Partial<UseQueryOptions<PaginatedUsers>>,
) {
  return useQuery({
    queryKey: userKeys.users(filters),
    queryFn: () => getUsers(filters),
    ...options,
  });
}

export function useUser(id: string, options?: Partial<UseQueryOptions<User>>) {
  return useQuery({
    queryKey: userKeys.user(id),
    queryFn: () => getUser(id),
    enabled: !!id,
    ...options,
  });
}

export function useCreateUser(
  options?: Partial<
    UseMutationOptions<
      { id: string; message: string },
      Error,
      CreateUserPayload
    >
  >,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateUserPayload) => createUser(payload),
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: userKeys.all });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

export function useUpdateUser(
  options?: Partial<
    UseMutationOptions<
      { id: string; updated: boolean },
      Error,
      { id: string; payload: UpdateUserPayload }
    >
  >,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => updateUser(id, payload),
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: userKeys.all });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}

export function useDeleteUser(
  options?: Partial<
    UseMutationOptions<{ success: boolean; message: string }, Error, string>
  >,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteUser(id),
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: userKeys.all });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
}
