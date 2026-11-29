export interface ServiceResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
  /** Machine-readable reason on some failures, e.g. `INVALID_CREDENTIALS`, `ACCESS_EXPIRED`. */
  code?: string;
}
