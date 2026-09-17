import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/customerItem.api';

export function useMappedItems(customerId) {
  return useQuery({
    queryKey: ['customer-items', customerId],
    queryFn: () => api.listMappedItems(customerId),
    enabled: !!customerId,
  });
}

export function useReplaceMappedItems(customerId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (itemIds) => api.replaceMappedItems(customerId, itemIds),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customer-items', customerId] }),
  });
}
