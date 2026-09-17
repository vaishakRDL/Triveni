import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/masters.api';

export function useItems(params) {
  return useQuery({ queryKey: ['items', params], queryFn: () => api.listItems(params), keepPreviousData: true });
}

export function useCreateItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createItem,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['items'] }),
  });
}

export function useUpdateItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => api.updateItem(id, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['items'] }),
  });
}

export function useDeleteItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteItem,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['items'] }),
  });
}

export function useOperators() {
  return useQuery({ queryKey: ['operators'], queryFn: api.listOperators });
}

export function useRoles() {
  return useQuery({ queryKey: ['roles'], queryFn: api.listRoles });
}
