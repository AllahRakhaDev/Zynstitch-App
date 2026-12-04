import { apiClient, getErrorMessage } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import type { DashboardStats } from '@/types/dashboard.types';
import type { ServiceResponse } from '@/types/serviceResponse.types';

/** Everything the home screen shows, in one request. */
export async function fetchDashboardStats(): Promise<ServiceResponse<DashboardStats>> {
  try {
    const { data } = await apiClient.get<ServiceResponse<DashboardStats>>(endpoints.dashboard.stats);
    return data;
  } catch (error) {
    return { success: false, data: null, message: getErrorMessage(error, 'serviceMessages.fetchFail') };
  }
}
