import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchDepartmentTree,
  fetchGrades,
  fetchHeadcount,
  fetchPlants,
  deleteDepartment,
  fetchOrgChart,
  assignPlantSupervisor,
  assignDepartmentSupervisor,
  assignLineSupervisor,
} from "@/lib/api/employees";
import { fetchShifts } from "@/lib/api/masterData";
import { workforceKeys } from "@/lib/api/queryKeys";
import { DepartmentTreeNodeDTO } from "@/lib/api/types";

export function usePlantsQuery() {
  return useQuery({ queryKey: workforceKeys.plants(), queryFn: fetchPlants, staleTime: 5 * 60 * 1000 });
}

export function useDepartmentTreeQuery() {
  return useQuery({ queryKey: workforceKeys.departmentTree(), queryFn: fetchDepartmentTree, staleTime: 5 * 60 * 1000 });
}

export function useHeadcountQuery() {
  return useQuery({ queryKey: workforceKeys.headcount(), queryFn: fetchHeadcount, staleTime: 60 * 1000 });
}

export function useOrgChartQuery() {
  return useQuery({ queryKey: workforceKeys.orgChart(), queryFn: fetchOrgChart, staleTime: 5 * 60 * 1000 });
}

export function useAssignPlantSupervisorMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ plantId, employeeId }: { plantId: string; employeeId: string | null }) =>
      assignPlantSupervisor(plantId, employeeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.orgChart() });
    },
  });
}

export function useAssignDepartmentSupervisorMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ departmentId, employeeId }: { departmentId: string; employeeId: string | null }) =>
      assignDepartmentSupervisor(departmentId, employeeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.orgChart() });
    },
  });
}

export function useAssignLineSupervisorMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ lineId, employeeId }: { lineId: string; employeeId: string | null }) =>
      assignLineSupervisor(lineId, employeeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.orgChart() });
    },
  });
}

export function useDeleteDepartmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteDepartment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.departmentTree() });
      queryClient.invalidateQueries({ queryKey: workforceKeys.orgChart() });
    },
  });
}

export function useGradesQuery() {
  return useQuery({ queryKey: workforceKeys.grades(), queryFn: fetchGrades, staleTime: 5 * 60 * 1000 });
}

export function useShiftsQuery() {
  return useQuery({ queryKey: workforceKeys.shifts(), queryFn: fetchShifts, staleTime: 5 * 60 * 1000 });
}

/** Flattens the department tree (GET /org/departments) into a single {id, name, code} list for a
 *  plain <select>, since it can nest arbitrarily deep (plant > department > sub-department, per
 *  DepartmentTreeNode.children) but the Add-Employee wizard just needs a flat picker. */
export function flattenDepartmentTree(
  nodes: DepartmentTreeNodeDTO[],
  depth = 0
): { id: string; label: string; plantId: string }[] {
  return nodes.flatMap((node) => [
    { id: node.id, label: `${"— ".repeat(depth)}${node.name} (${node.code})`, plantId: node.plant_id },
    ...flattenDepartmentTree(node.children ?? [], depth + 1),
  ]);
}
