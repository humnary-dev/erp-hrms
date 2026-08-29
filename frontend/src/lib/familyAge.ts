export const DEFAULT_CHILD_TAX_DEPENDENT_MAX_AGE = 25;

export function calculateFamilyMemberAge(dobStr?: string): number | null {
  if (!dobStr) return null;
  const dob = new Date(dobStr + "T00:00:00");
  if (isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

export function exceedsTaxDependentMaxAge(
  age: number | null,
  maxAge: number = DEFAULT_CHILD_TAX_DEPENDENT_MAX_AGE
): boolean {
  return age !== null && age >= maxAge;
}

export function childExceedsTaxDependentCutoff(
  familyType: string,
  isTaxDependent: boolean,
  dobStr: string | undefined,
  maxAge: number = DEFAULT_CHILD_TAX_DEPENDENT_MAX_AGE
): boolean {
  if (familyType !== "CHILD" || !isTaxDependent) return false;
  return exceedsTaxDependentMaxAge(calculateFamilyMemberAge(dobStr), maxAge);
}
