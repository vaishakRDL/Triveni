import { useQuery, keepPreviousData } from '@tanstack/react-query';
import * as api from '../api/report.api';

export function useReportOptions() {
  return useQuery({ queryKey: ['report-options'], queryFn: api.getReportOptions, staleTime: 5 * 60 * 1000 });
}

export function useProductionReport(params, enabled = true) {
  return useQuery({
    queryKey: ['report-production', params],
    queryFn: () => api.getProductionReport(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useRuntimeReport(params, enabled = true) {
  return useQuery({
    queryKey: ['report-runtime', params],
    queryFn: () => api.getRuntimeReport(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useMachineDrilldown(params) {
  return useQuery({ queryKey: ['report-drilldown', params], queryFn: () => api.getMachineDrilldown(params), enabled: !!params?.machineId });
}
