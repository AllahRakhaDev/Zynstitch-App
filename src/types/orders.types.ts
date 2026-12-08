export type OrderStatus = 'pending' | 'in_progress' | 'completed' | 'delivered';

export interface IOrder {
  _id?: string;
  ownerId?: string;
  customerId: string;
  customerName?: string;
  customerPhone?: string;
  measurementId?: string | null;
  /** The shop's running order number (1, 2, 3…), shown as #1042. Set by the server. */
  orderNumber?: number;
  /** Number of suits, 1 to 100 (missing on older orders = 1). */
  suitCount?: number;
  price: number;
  advancePaid: number;
  /** Discount on the price (0 to price); older orders have none. */
  discount?: number;
  status: OrderStatus;
  orderDate: string | Date;
  dueDate: string | Date;
  notes?: string;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface OrderResponse<T> {
  success: boolean;
  data: T;
  message: string;
}
