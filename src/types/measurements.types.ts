export interface IMeasurement {
  _id?: string;
  ownerId?: string;
  customerId: string;
  measurementName: string;
  measurementDate?: string;
  customerPhone?: string;
  customerName?: string;
  kameezLength?: string | number;
  sleeveLength?: string | number;
  shoulderWidth?: string | number;
  neck?: string | number;
  chest?: string | number;
  waist?: string | number;
  bottomWidth?: string | number;
  shalwarLength?: string | number;
  bottomOpening?: string | number;
  cuff?: string | number;
  collarStyle?: string;
  /** Single or double silai (stitching). */
  stitchType?: 'single' | 'double' | '';
  /** Gheera (hem) shape: square (chorus) or round (gol). */
  hemStyle?: 'square' | 'round' | '';
  hasChakPattiKaaj?: boolean;
  hasChestPocket?: boolean;
  hasSidePockets?: boolean;
  hasShalwarPocket?: boolean;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MeasurementResponse<T> {
  success: boolean;
  data: T | null;
  message: string;
}
