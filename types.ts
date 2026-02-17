// Enums for status and types
export enum TabStatus {
  OPEN = 'OPEN',
  CLOSED = 'CLOSED',
  PAID = 'PAID',
}

export enum PaymentMethod {
  CASH = 'CASH',
  CREDIT_CARD = 'CREDIT_CARD',
  DEBIT_CARD = 'DEBIT_CARD',
  PIX = 'PIX',
}

export enum TransactionType {
  INCOME = 'INCOME', // Venda
  EXPENSE = 'EXPENSE', // Compra/Pagamento
}

// Data Models
export interface Product {
  id: string;
  name: string;
  price: number;
  cost: number;
  stock: number;
  category: string;
  imageUrl?: string;
  barcode?: string; // New field for barcode integration
}

export interface ShoppingItem {
  id: string;
  name: string;
  quantity: number; // Suggested quantity to buy
  checked: boolean;
}

export interface TabItem {
  productId: string;
  name: string;
  quantity: number;
  price: number; // Snapshot of price at time of order
}

export interface Tab {
  id: string;
  customerName?: string;
  items: TabItem[];
  status: TabStatus;
  openedAt: number;
  closedAt?: number;
  total: number;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  description: string;
  date: number;
  method?: PaymentMethod;
  category?: string; // e.g., "Supplier", "Utility", "Sales"
}

// AI Service Types
export interface AIAnalysisResult {
  text: string;
  data?: any;
}

export interface GeneratedImage {
  url: string;
}

// Application State
export interface AppState {
  inventory: Product[];
  tabs: Tab[];
  transactions: Transaction[];
  shoppingList: ShoppingItem[];
  dailyRegister: {
    openingBalance: number;
    currentBalance: number;
    status: 'OPEN' | 'CLOSED';
  };
}