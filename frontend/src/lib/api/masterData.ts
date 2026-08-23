import { apiFetch } from "./client";

export interface RefBriefDTO {
  id: string;
  name: string;
  code?: string;
  other_name?: string;
  point?: number;
}

export interface PositionDTO {
  id: string;
  name: string;
  other_name?: string;
  default_position_bonus?: number;
  evaluation_score_standard?: number;
  display_order_no?: number;
}

export interface GradeDTO {
  id: string;
  name: string;
  other_name?: string;
  point?: number;
  display_order_no?: number;
  default_basic_wage_monthly?: number;
  default_overtime_basic_wage_monthly?: number;
}

export interface SkillDTO {
  id: string;
  name: string;
  other_name?: string;
  default_skill_bonus?: number;
  display_order_no?: number;
}

// --- Positions ---

export async function fetchPositions(): Promise<PositionDTO[]> {
  const res = await apiFetch<{ data: PositionDTO[] }>("/positions");
  return res.data ?? [];
}

export async function createPosition(data: {
  name: string;
  other_name?: string;
  default_position_bonus?: number;
  evaluation_score_standard?: number;
  display_order_no?: number;
}): Promise<{ id: string }> {
  return apiFetch<{ id: string }>("/positions", {
    method: "POST",
    body: data,
  });
}

export async function updatePosition(
  id: string,
  data: {
    name?: string;
    other_name?: string;
    default_position_bonus?: number;
    evaluation_score_standard?: number;
    display_order_no?: number;
  }
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/positions/${id}`, {
    method: "PATCH",
    body: data,
  });
}

export async function deletePosition(id: string): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/positions/${id}`, {
    method: "DELETE",
  });
}

// --- Skills ---

export async function fetchSkills(): Promise<SkillDTO[]> {
  const res = await apiFetch<{ data: SkillDTO[] }>("/skills");
  return res.data ?? [];
}

export async function createSkill(data: {
  name: string;
  other_name?: string;
  default_skill_bonus?: number;
  display_order_no?: number;
}): Promise<{ id: string }> {
  return apiFetch<{ id: string }>("/skills", {
    method: "POST",
    body: data,
  });
}

export async function updateSkill(
  id: string,
  data: {
    name?: string;
    other_name?: string;
    default_skill_bonus?: number;
    display_order_no?: number;
  }
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/skills/${id}`, {
    method: "PATCH",
    body: data,
  });
}

export async function deleteSkill(id: string): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/skills/${id}`, {
    method: "DELETE",
  });
}

// --- Grades ---

export async function fetchGrades(): Promise<GradeDTO[]> {
  const res = await apiFetch<{ data: GradeDTO[] }>("/grades");
  return res.data ?? [];
}

export async function createGrade(data: {
  name: string;
  other_name?: string;
  point?: number;
  display_order_no?: number;
  default_basic_wage_monthly?: number;
  default_overtime_basic_wage_monthly?: number;
}): Promise<{ id: string }> {
  return apiFetch<{ id: string }>("/grades", {
    method: "POST",
    body: data,
  });
}

export async function updateGrade(
  id: string,
  data: {
    name?: string;
    other_name?: string;
    point?: number;
    display_order_no?: number;
    default_basic_wage_monthly?: number;
    default_overtime_basic_wage_monthly?: number;
  }
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/grades/${id}`, {
    method: "PATCH",
    body: data,
  });
}

export async function deleteGrade(id: string): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/grades/${id}`, {
    method: "DELETE",
  });
}
