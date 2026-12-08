import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import * as api from '../api/productionPlan.api';

export function usePlans(params) {
  return useQuery({ queryKey: ['production-plans', params], queryFn: () => api.listPlans(params), keepPreviousData: true });
}

export function usePlan(id) {
  return useQuery({ queryKey: ['production-plan', id], queryFn: () => api.getPlan(id), enabled: !!id });
}

export function useUploadExcel() {
  return useMutation({ mutationFn: ({ file, onUploadProgress }) => api.uploadExcel(file, onUploadProgress) });
}

export function useFetchExternalPlan() {
  return useMutation({ mutationFn: ({ date }) => api.fetchExternalPlan(date) });
}

/** Server-paged rows for one staged import's Total/Valid/Invalid view. Staged data never changes
 * once validated, so pages are cached indefinitely; the previous page stays on screen while the
 * next one loads (no flash to a spinner when paging). */
export function useImportRows(importId, { view, page, pageSize }) {
  return useQuery({
    queryKey: ['import-rows', importId, view, page, pageSize],
    queryFn: () => api.getImportRows(importId, { view, page, pageSize }),
    enabled: !!importId && !!view,
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  });
}

export function useConfirmImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ importId, orderDate, shiftId, selection }) => api.confirmImport(importId, orderDate, shiftId, selection),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['production-plans'] }),
  });
}

export function useDeletePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.deletePlan(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['production-plans'] }),
  });
}
