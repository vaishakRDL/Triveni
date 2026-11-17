import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/qualityObservation.api';

export function useObservations(params) {
  return useQuery({ queryKey: ['quality-observations', params], queryFn: () => api.listObservations(params) });
}

export function useObservation(id) {
  return useQuery({ queryKey: ['quality-observation', id], queryFn: () => api.getObservation(id), enabled: !!id });
}

function invalidateObservation(qc, id) {
  qc.invalidateQueries({ queryKey: ['quality-observation', id] });
  qc.invalidateQueries({ queryKey: ['quality-observations'] });
}

export function useRaiseObservation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.raiseObservation(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['quality-observations'] }),
  });
}

// Takes id as a mutate variable (not a hook param) so one hook instance can be shared across many
// rows in a list, unlike useAddObservationCorrectiveAction below (bound to one detail screen).
export function useTransitionObservationStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, toStatus, remarks }) => api.transitionObservationStatus(id, toStatus, remarks),
    onSuccess: (_data, variables) => invalidateObservation(qc, variables.id),
  });
}

export function useAddObservationCorrectiveAction(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (correctiveAction) => api.addObservationCorrectiveAction(id, correctiveAction),
    onSuccess: () => invalidateObservation(qc, id),
  });
}
