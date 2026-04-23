import { api } from "./client";
import type {
  AdminNomination,
  AuthMe,
  Award,
  CommentItem,
  FeishuDepartment,
  FeishuUser,
  NominationDetail,
  NominationListItem,
  NomineeInfo,
  Page,
} from "./types";

// auth
export const authApi = {
  me: () => api.get<AuthMe>("/auth/me").then((r) => r.data),
  devLogin: (payload: { open_id: string; name: string; department_name?: string }) =>
    api.post<{ access_token: string; user: AuthMe }>("/auth/dev/login", payload).then((r) => r.data),
  feishuCallback: (code: string) =>
    api.post<{ access_token: string; user: AuthMe }>("/auth/feishu/callback", { code }).then((r) => r.data),
};

// awards
export const awardApi = {
  list: () => api.get<Award[]>("/awards").then((r) => r.data),
};

// nominations
export type SortKey = "default" | "hot" | "new" | "3m";

export const nominationApi = {
  list: (params: { sort?: SortKey; page?: number; size?: number; award_id?: number; q?: string }) =>
    api.get<Page<NominationListItem>>("/nominations", { params }).then((r) => r.data),
  get: (id: number) => api.get<NominationDetail>(`/nominations/${id}`).then((r) => r.data),
  create: (payload: {
    title: string;
    content: string;
    award_id: number;
    nominee: NomineeInfo;
    project?: string | null;
    image_urls: string[];
  }) => api.post<NominationDetail>("/nominations", payload).then((r) => r.data),
  like: (id: number) => api.post(`/nominations/${id}/like`).then(() => undefined),
  unlike: (id: number) => api.delete(`/nominations/${id}/like`).then(() => undefined),
  comments: (id: number) => api.get<CommentItem[]>(`/nominations/${id}/comments`).then((r) => r.data),
  addComment: (id: number, content: string, parent_id?: number) =>
    api.post<CommentItem>(`/nominations/${id}/comments`, { content, parent_id }).then((r) => r.data),
  likeComment: (nid: number, cid: number) =>
    api.post(`/nominations/${nid}/comments/${cid}/like`).then(() => undefined),
  unlikeComment: (nid: number, cid: number) =>
    api.delete(`/nominations/${nid}/comments/${cid}/like`).then(() => undefined),
};

// uploads
export const uploadApi = {
  presign: (filename: string, content_type: string) =>
    api
      .post<{ upload_url: string; public_url: string; key: string; expires_in: number }>(
        "/uploads/presign",
        { filename, content_type },
      )
      .then((r) => r.data),
};

// feishu proxy
export const feishuApi = {
  searchUser: (q: string) =>
    api.get<FeishuUser[]>("/feishu/search-user", { params: { q } }).then((r) => r.data),
  departments: (parent = "0") =>
    api.get<FeishuDepartment[]>("/feishu/departments", { params: { parent } }).then((r) => r.data),
};

// admin
export const adminApi = {
  list: (params: { status?: string; page?: number; size?: number }) =>
    api.get<Page<AdminNomination>>("/admin/nominations", { params }).then((r) => r.data),
  approve: (id: number) => api.post(`/admin/nominations/${id}/approve`).then(() => undefined),
  reject: (id: number, reason?: string) =>
    api.post(`/admin/nominations/${id}/reject`, { reason }).then(() => undefined),
  exportUrl: () => `${(import.meta.env.VITE_API_BASE as string) || "/api"}/admin/export.xlsx`,
};
