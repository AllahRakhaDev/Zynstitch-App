import { isAxiosError } from 'axios';

import { apiClient } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import type { ServiceResponse } from '@/types/serviceResponse.types';

export interface SupportEmailPayload {
  name: string;
  email: string;
  /** Optional mobile number so support can call or WhatsApp back. */
  phone?: string;
  message: string;
  /** When the form was shown (ms since epoch); the backend drops instant (bot) submissions. */
  startedAt?: number;
}

/** Same outcomes as the website's contact form; each maps to `home:contact.errors.*`. */
export type SupportEmailResult = 'sent' | 'invalid' | 'rateLimited' | 'notConfigured' | 'failed';

/** Message key the backend's POST /support sends when no support inbox is set up. */
const NOT_CONFIGURED = 'support.messages.notConfigured';

export async function sendSupportEmail(payload: SupportEmailPayload): Promise<SupportEmailResult> {
  try {
    const { data } = await apiClient.post<ServiceResponse<null>>(endpoints.support.contact, payload);
    if (data.success) return 'sent';
    return data.message === NOT_CONFIGURED ? 'notConfigured' : 'failed';
  } catch (error) {
    if (isAxiosError(error)) {
      if (error.response?.status === 429) return 'rateLimited';
      if (error.response?.status === 400) return 'invalid';
    }
    return 'failed';
  }
}
