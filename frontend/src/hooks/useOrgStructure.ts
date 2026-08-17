import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchDepartmentTree, fetchGrades, fetchPlants, deleteDepartment } from "@/lib/api/employees";
import { workforceKeys } from "@/lib/api/queryKeys";
import { DepartmentTreeNodeDTO } from "@/lib/api/types";

export function usePlantsQuery() {
  return useQuery({ queryKey: workforceKeys.plants(), queryFn: fetchPlants, staleTime: 5 * 60 * 1000 });
}

export function useDepartmentTreeQuery() {
  return useQuery({ queryKey: workforceKeys.departmentTree(), queryFn: fetchDepartmentTree, staleTime: 5 * 60 * 1000 });
}

export function useDeleteDepartmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteDepartment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.departmentTree() });
    },
  });
}

export function useGradesQuery() {
  return useQuery({ queryKey: workforceKeys.grades(), queryFn: fetchGrades, staleTime: 5 * 60 * 1000 });
}

/** Flattens the department tree (GET /org/departments) into a single {id, name, code} list for a
 *  plain <select>, since it can nest arbitrarily deep (plant > department > sub-department, per
 *  DepartmentTreeNode.children) but the Add-Employee wizard just needs a flat picker. */
export function flattenDepartmentTree(nodes: DepartmentTreeNodeDTO[], depth = 0): { id: string; label: string }[] {
  return nodes.flatMap((node) => [
    { id: node.id, label: `${"— ".repeat(depth)}${node.name} (${node.code})` },
    ...flattenDepartmentTree(node.children ?? [], depth + 1),
  ]);
}
