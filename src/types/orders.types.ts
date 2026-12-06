export type OrderStatus = 'pending' | 'in_progress' | 'completed' | 'delivered';

export interface IOrder {
  _id?: string;
  ownerId?: string;
  customerId: string;
  customerName?: string;
  customerPhone?: string;
  measurementId?: string | null;
  orderNumber?: string;
  /** Number of suits, 1 to 100 (missing on older orders = 1). */
  suitCount?: number;
  price: number;
  advancePaid: number;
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
