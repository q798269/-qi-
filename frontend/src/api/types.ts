export type Award = {
  id: number;
  code: string;
  name: string;
  description: string;
  icon_url?: string | null;
};

export type User = {
  id: number;
  name: string;
  avatar?: string | null;
  department_name?: string | null;
  role: "user" | "admin";
};

export type AuthMe = User & { feishu_open_id: string; email?: string | null };

export type NomineeInfo = {
  open_id?: string | null;
  name: string;
  avatar?: string | null;
  department_id?: string | null;
  department_name?: string | null;
};

export type NominationImage = { id: number; url: string; sort_order: number };

export type NominationListItem = {
  id: number;
  title: string;
  award: Award;
  nominator: User;
  nominee_snapshot: NomineeInfo;
  like_count: number;
  comment_count: number;
  created_at: string;
  images: NominationImage[];
  cover_url?: string | null;
};

export type NominationDetail = {
  id: number;
  title: string;
  content: string;
  project?: string | null;
  status: string;
  award: Award;
  nominator: User;
  nominee_snapshot: NomineeInfo;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
  created_at: string;
  images: NominationImage[];
};

export type CommentItem = {
  id: number;
  content: string;
  user: User;
  created_at: string;
  parent_id: number | null;
  reply_to_user: User | null;
  like_count: number;
  liked_by_me: boolean;
};

export type Page<T> = { total: number; page: number; size: number; items: T[] };

export type FeishuUser = {
  open_id: string;
  name: string;
  avatar?: string | null;
  department_id?: string | null;
  department_name?: string | null;
  email?: string | null;
};

export type FeishuDepartment = { id: string; name: string; parent_id?: string | null };

export type AdminNomination = {
  id: number;
  title: string;
  content: string;
  award: { id: number; code: string; name: string };
  nominator: { id: number; name: string };
  nominee: NomineeInfo;
  project?: string | null;
  status: "pending" | "approved" | "rejected";
  reject_reason?: string | null;
  like_count: number;
  comment_count: number;
  images: string[];
  created_at: string;
  reviewed_at?: string | null;
};
