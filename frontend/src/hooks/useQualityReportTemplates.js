import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/qualityReportTemplate.api';

export function useReportTemplates(params) {
  return useQuery({ queryKey: ['quality-report-templates', params], queryFn: () => api.listReportTemplates(params) });
}

export function useReportTemplateFieldSources() {
  // The whitelist barely ever changes (it's a code-level list, not user data) - safe to treat as
  // effectively static and avoid refetching it on every builder mount.
  return useQuery({ queryKey: ['quality-report-template-field-sources'], queryFn: api.getFieldSources, staleTime: Infinity });
}

export function useReportTemplate(id) {
  return useQuery({ queryKey: ['quality-report-template', id], queryFn: () => api.getReportTemplate(id), enabled: !!id });
}

export function useCreateReportTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createReportTemplate,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['quality-report-templates'] }),
  });
}

export function useUpdateReportTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => api.updateReportTemplate(id, payload),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['quality-report-templates'] });
      qc.invalidateQueries({ queryKey: ['quality-report-template', id] });
    },
  });
}

export function useDeleteReportTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteReportTemplate,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['quality-report-templates'] }),
  });
}
