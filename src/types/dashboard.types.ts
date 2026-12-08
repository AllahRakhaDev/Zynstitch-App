import type { OrderStatus } from '@/types/orders.types';

/** An order row on the dashboard (lists "due soon" and "recent"). */
export interface DashboardOrder {
  _id: string;
  orderNumber: number;
  customerName: string;
  customerPhone: string;
  status: OrderStatus;
  price: number;
  advancePaid: number;
  discount?: number;
  orderDate: string;
  dueDate: string;
}

/** Response of `GET /api/dashboard`. Same shape as the website's dashboard. */
export interface DashboardStats {
  totals: { customers: number; orders: number; measurements: number };
  /** Count per status, always all four statuses in a fixed order. */
  byStatus: { status: OrderStatus; count: number }[];
  money: { total: number; collected: number; toCollect: number };
  /** Last 6 months, oldest first. `month` is `YYYY-MM`. */
  monthly: { month: string; orders: number; value: number }[];
  due: { overdue: number; today: number; next7Days: number };
  /** Open orders that are overdue or due in the next 7 days, earliest first. */
  dueSoon: DashboardOrder[];
  recent: DashboardOrder[];
}
