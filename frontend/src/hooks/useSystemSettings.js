import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/systemSetting.api';

// Polled (not just fetched once) so the live connected/running status stays honest even when
// nobody on this screen touched the selector - e.g. the broker drops the connection, or another
// admin session switched the source.
export function useDataSourceStatus() {
  return useQuery({ queryKey: ['system-settings', 'data-source'], queryFn: api.getDataSourceStatus, refetchInterval: 5000 });
}

export function useSetDataSource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.setDataSource,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['system-settings', 'data-source'] }),
  });
}
