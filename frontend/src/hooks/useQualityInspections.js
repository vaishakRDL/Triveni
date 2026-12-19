import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/qualityInspection.api';

export function usePendingInspectionQueue(params) {
  return useQuery({
    queryKey: ['quality-inspections-pending', params],
    queryFn: () => api.listPendingInspectionQueue(params),
    keepPreviousData: true,
    // Produced Qty keeps changing on the floor while a lot waits here, so keep the queue live:
    // poll while the screen is open, and re-fetch on return to the tab / on every visit. (Starting
    // an inspection always snapshots the lot's current produced_qty from the DB server-side.)
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
    refetchOnMount: 'always',
  });
}

export function useInspections(params) {
  return useQuery({ queryKey: ['quality-inspections', params], queryFn: () => api.listInspections(params) });
}

export function useInspection(id) {
  return useQuery({
    queryKey: ['quality-inspection', id],
    queryFn: () => api.getInspection(id),
    enabled: !!id,
    // While the report is still open (no decision yet) the lot's Produced Qty can still change on
    // the floor - the backend keeps the report's figure in sync, so poll to show it. Safe for the
    // editable forms: InspectionReport only re-seeds them on a new inspection / attempt.
    refetchInterval: (query) => (['UNDER_INSPECTION', 'HOLD'].includes(query.state.data?.status) ? 10000 : false),
    refetchOnWindowFocus: true,
  });
}

function invalidateInspection(qc, id) {
  qc.invalidateQueries({ queryKey: ['quality-inspection', id] });
  qc.invalidateQueries({ queryKey: ['quality-inspections'] });
  qc.invalidateQueries({ queryKey: ['quality-inspections-pending'] });
}

export function useStartInspection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ machinePlanningId, stage, inspectionType }) => api.startInspection(machinePlanningId, stage, inspectionType),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['quality-inspections-pending'] }),
  });
}

export function useSaveParameterResults(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (results) => api.saveParameterResults(id, results),
    onSuccess: () => invalidateInspection(qc, id),
  });
}

export function useAddDefect(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.addDefect(id, payload),
    onSuccess: () => invalidateInspection(qc, id),
  });
}

export function useRemoveDefect(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (defectId) => api.removeDefect(id, defectId),
    onSuccess: () => invalidateInspection(qc, id),
  });
}

export function useRecordDecision(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.recordDecision(id, payload),
    onSuccess: () => invalidateInspection(qc, id),
  });
}

export function useReopenInspection(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.reopenInspection(id),
    onSuccess: () => invalidateInspection(qc, id),
  });
}

export function useReleaseToInventory(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.releaseToInventory(id),
    onSuccess: () => {
      invalidateInspection(qc, id);
      qc.invalidateQueries({ queryKey: ['inventory-summary'] });
      qc.invalidateQueries({ queryKey: ['inventory-batch-stock'] });
      qc.invalidateQueries({ queryKey: ['inventory-ledger'] });
      qc.invalidateQueries({ queryKey: ['inventory-transactions'] });
    },
  });
}

/** Re-sends Produced Qty to the external system for a released inspection whose report failed. */
export function useRetryExternalSync(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.retryExternalSync(id),
    onSettled: () => invalidateInspection(qc, id),
  });
}
