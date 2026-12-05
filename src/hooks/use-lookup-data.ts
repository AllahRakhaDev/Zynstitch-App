import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { fetchAllCustomers, fetchAllMeasurements } from "@/api";
import { useSnackbar } from "@/providers/SnackbarProvider";
import type { ICustomer } from "@/types/customer.types";
import type { IMeasurement } from "@/types/measurements.types";

const PAGE = 100; // backend maximum per request
const MAX_PAGES = 20; // safety cap: 2,000 records

type PageResult<T> = { items: T[]; total: number } | { error: string };

/** Loads every page. A failed request is reported, never replaced with empty or local data. */
async function loadAll<T>(
  fetchPage: (page: number) => Promise<PageResult<T>>,
): Promise<T[]> {
  const all: T[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await fetchPage(page);
    if ("error" in result) throw new Error(result.error);
    all.push(...result.items);
    if (all.length >= result.total || result.items.length < PAGE) break;
  }
  return all;
}

/**
 * Customers (and optionally measurements) for form pickers. Reloads whenever
 * the screen gains focus, so a customer added on another tab shows up at once.
 */
export function useLookupData({ measurements: withMeasurements = false } = {}) {
  const [customers, setCustomers] = useState<ICustomer[]>([]);
  const [measurements, setMeasurements] = useState<IMeasurement[]>([]);
  const { showError } = useSnackbar();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void (async () => {
        try {
          const [nextCustomers, nextMeasurements] = await Promise.all([
            loadAll(async (page) => {
              const response = await fetchAllCustomers(page, PAGE);
              return response.success && response.data
                ? { items: response.data.customers, total: response.data.total }
                : { error: response.message };
            }),
            withMeasurements
              ? loadAll(async (page) => {
                  const response = await fetchAllMeasurements(page, PAGE);
                  return response.success && response.data
                    ? {
                        items: response.data.measurements,
                        total: response.data.total,
                      }
                    : { error: response.message };
                })
              : Promise.resolve([] as IMeasurement[]),
          ]);
          if (!active) return;
          setCustomers(nextCustomers);
          if (withMeasurements) setMeasurements(nextMeasurements);
        } catch (error) {
          // Keep what was loaded before and tell the user; the pickers are not silently emptied.
          if (active)
            showError(
              error instanceof Error
                ? error.message
                : "serviceMessages.fetchFail",
            );
        }
      })();
      return () => {
        active = false;
      };
    }, [showError, withMeasurements]),
  );

  return { customers, measurements };
}
