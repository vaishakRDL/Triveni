import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import * as api from '../api/coil.api';

export function useCoilOptions() {
  return useQuery({ queryKey: ['coil-options'], queryFn: api.getCoilOptions, staleTime: 5 * 60 * 1000 });
}

export function useCoilReport(params) {
  return useQuery({
    queryKey: ['coil-report', params],
    queryFn: () => api.getCoilReport(params),
    enabled: !!params,
    placeholderData: keepPreviousData,
  });
}

export function useCoilTrace(id) {
  return useQuery({ queryKey: ['coil-trace', id], queryFn: () => api.getCoilTrace(id), enabled: !!id });
}

export function useSetCoilLocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, locationId }) => api.setCoilLocation(id, locationId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['coil-report'] }),
  });
}

export function useAddCoilStock(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.addCoilStock(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['coil-trace', id] });
      qc.invalidateQueries({ queryKey: ['coil-report'] });
    },
  });
}
