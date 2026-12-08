export type Category = {
  id: number;
  slug: string;
  name_bn: string;
  name_en: string;
  example_bn: string | null;
  example_en: string | null;
  sort_order: number;
};

export type Profile = {
  id: string;
  display_name: string;
  lang: "bn" | "en";
  chinta_score: number;
  role: "user" | "mod" | "admin";
  created_at: string;
};

export type Question = {
  id: string;
  author_id: string;
  category_id: number;
  title: string;
  body: string | null;
  language: "bn" | "en";
  status: string;
  parent_answer_id: string | null;
  ai_due_at: string;
  ai_answered_at: string | null;
  answer_count: number;
  think_count: number;
  created_at: string;
  author?: Pick<Profile, "id" | "display_name"> | null;
  category?: Pick<Category, "slug" | "name_bn" | "name_en"> | null;
};

export type Answer = {
  id: string;
  question_id: string;
  author_id: string | null;
  is_ai: boolean;
  body: string;
  reasoning: string | null;
  follow_ups: string[] | null;
  made_me_think_count: number;
  agree_count: number;
  is_asker_pick: boolean;
  created_at: string;
  author?: Pick<Profile, "id" | "display_name" | "chinta_score"> | null;
};

export type OpenCheck = {
  verdict: "open" | "closed" | "unclear";
  reason: string;
  suggested_rewrite: string;
  flags: { abusive: boolean; spam: boolean };
};
