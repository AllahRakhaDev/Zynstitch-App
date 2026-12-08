import { fetchAllCustomers, fetchAllMeasurements, fetchCustomerById, fetchMeasurementById } from '@/api';
import type { SelectOption } from '@/components/shared/CollectionTableScreen';
import { formatPhone } from '@/utils/account';

/**
 * Server-loaded options for the customer and measurement pickers: searched on the
 * server and loaded a page at a time, so a shop with many records never loads them all.
 */
const PAGE_SIZE = 30;

export async function loadCustomerOptions(search: string, page: number) {
  const response = await fetchAllCustomers(page, PAGE_SIZE, search ? { search } : undefined);
  if (!response.success || !response.data) return null;
  return {
    options: response.data.customers.map((c) => ({ label: c.name, value: c._id ?? '', description: formatPhone(c.phone) })),
    total: response.data.total,
  };
}

export async function resolveCustomerOption(id: string): Promise<SelectOption | null> {
  const response = await fetchCustomerById(id);
  const customer = response.success ? response.data : null;
  return customer ? { label: customer.name, value: id, description: formatPhone(customer.phone) } : null;
}

/** Measurements of the chosen customer (all when none is chosen yet). */
export async function loadMeasurementOptions(search: string, page: number, values: Record<string, string | boolean>) {
  const customerId = typeof values.customerId === 'string' ? values.customerId : '';
  const filters: Record<string, string> = {};
  if (customerId) filters.customerId = customerId;
  if (search) filters.search = search;
  const response = await fetchAllMeasurements(page, PAGE_SIZE, filters);
  if (!response.success || !response.data) return null;
  return {
    options: response.data.measurements.map((m) => ({ label: m.measurementName, value: m._id ?? '', description: m.customerName })),
    total: response.data.total,
  };
}

export async function resolveMeasurementOption(id: string): Promise<SelectOption | null> {
  const response = await fetchMeasurementById(id);
  const measurement = response.success ? response.data : null;
  return measurement ? { label: measurement.measurementName, value: id, description: measurement.customerName } : null;
}
