import { Product, Tab, Transaction, AppState, TabStatus, TransactionType, ShoppingItem } from '../types';
import * as firebaseApp from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  onSnapshot, 
  addDoc, 
  doc, 
  updateDoc, 
  deleteDoc, 
  query,
  orderBy,
  writeBatch
} from 'firebase/firestore';

// --- CONFIGURAÇÃO DO FIREBASE ---
const firebaseConfig: any = {
  apiKey: "AIzaSyBOHertc9yxP5VRdoWT9UdpED-4NPI4GdA",
  authDomain: "bmflow.firebaseapp.com",
  projectId: "bmflow",
  storageBucket: "bmflow.firebasestorage.app",
  messagingSenderId: "1094917083633",
  appId: "1:1094917083633:web:f457888e964664f315b450"
};

// Initialize Firebase
let db: any;
try {
  // Use Modular SDK initialization
  const app = firebaseApp.initializeApp(firebaseConfig);
  db = getFirestore(app);
  console.log("Firebase Modular API conectado com sucesso!");
} catch (e) {
  console.error("Erro ao inicializar Firebase:", e);
}

const DEFAULT_STATE: AppState = {
  inventory: [],
  tabs: [],
  transactions: [],
  shoppingList: [],
  dailyRegister: {
    openingBalance: 0,
    currentBalance: 0,
    status: 'OPEN',
  }
};

class StorageService {
  private state: AppState = { ...DEFAULT_STATE };
  private listeners: Function[] = [];

  constructor() {
    if (db) {
      this.initRealtimeListeners();
    }
  }

  // --- Real-time Sync Logic ---
  private initRealtimeListeners() {
    if (!db) return;

    // Inventory Listener
    onSnapshot(collection(db, 'products'), (snapshot) => {
      this.state.inventory = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      this.notifyListeners();
    });

    // Tabs Listener
    onSnapshot(collection(db, 'tabs'), (snapshot) => {
      this.state.tabs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Tab));
      this.notifyListeners();
    });

    // Transactions Listener
    const q = query(collection(db, 'transactions'), orderBy('date', 'desc'));
    onSnapshot(q, (snapshot) => {
      this.state.transactions = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction));
      this.recalculateBalance(); 
      this.notifyListeners();
    });

    // Shopping List Listener
    onSnapshot(collection(db, 'shoppingList'), (snapshot) => {
      this.state.shoppingList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ShoppingItem));
      this.notifyListeners();
    });
  }

  // Allow components to subscribe to data changes
  subscribe(listener: Function) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach(listener => listener());
  }

  private recalculateBalance() {
    let balance = 0;
    this.state.transactions.forEach(t => {
       if (t.type === TransactionType.INCOME) balance += t.amount;
       else balance -= t.amount;
    });
    this.state.dailyRegister.currentBalance = balance;
  }

  // --- Inventory ---
  getProducts(): Product[] {
    return this.state.inventory;
  }

  async addProduct(product: Product) {
    if (!db) return;
    const { id, ...data } = product; 
    await addDoc(collection(db, 'products'), data);
  }

  async updateProduct(product: Product) {
    if (!db) return;
    const { id, ...data } = product;
    await updateDoc(doc(db, 'products', id), data);
  }

  async deleteProduct(productId: string) {
    if (!db) return;
    await deleteDoc(doc(db, 'products', productId));
  }

  // --- Shopping List ---
  getShoppingList(): ShoppingItem[] {
      return this.state.shoppingList;
  }

  async addShoppingItem(name: string, quantity: number = 1) {
      if (!db) return;
      const existing = this.state.shoppingList.find(i => i.name.toLowerCase() === name.toLowerCase());
      if (existing) {
          await updateDoc(doc(db, 'shoppingList', existing.id), { 
              quantity: existing.quantity + quantity,
              checked: false
          });
      } else {
          await addDoc(collection(db, 'shoppingList'), {
              name,
              quantity,
              checked: false
          });
      }
  }

  async toggleShoppingItem(id: string) {
      if (!db) return;
      const item = this.state.shoppingList.find(i => i.id === id);
      if (item) {
          await updateDoc(doc(db, 'shoppingList', id), { checked: !item.checked });
      }
  }

  async removeShoppingItem(id: string) {
      if (!db) return;
      await deleteDoc(doc(db, 'shoppingList', id));
  }

  async clearCheckedShoppingItems() {
      if (!db) return;
      const checked = this.state.shoppingList.filter(i => i.checked);
      const batch = writeBatch(db);
      for (const item of checked) {
          batch.delete(doc(db, 'shoppingList', item.id));
      }
      await batch.commit();
  }

  async generateShoppingListFromStock(threshold: number = 10) {
      if (!db) return 0;
      const lowStockProducts = this.state.inventory.filter(p => p.stock <= threshold);
      let count = 0;
      const batch = writeBatch(db);
      
      for (const p of lowStockProducts) {
          const existing = this.state.shoppingList.find(i => i.name === p.name);
          if (!existing) {
              const newRef = doc(collection(db, 'shoppingList'));
              batch.set(newRef, {
                  name: p.name,
                  quantity: 20,
                  checked: false
              });
              count++;
          }
      }
      if (count > 0) await batch.commit();
      return count;
  }

  async processRestockPurchase(totalCost: number, paymentMethod: any) {
      if (!db) return;
      const itemsToRestock = this.state.shoppingList.filter(i => i.checked);
      if (itemsToRestock.length === 0) return;

      const batch = writeBatch(db);

      // 1. Update Inventory Stock
      for (const item of itemsToRestock) {
          const product = this.state.inventory.find(p => p.name.toLowerCase() === item.name.toLowerCase());
          if (product) {
              const pRef = doc(db, 'products', product.id);
              batch.update(pRef, {
                  stock: product.stock + item.quantity
              });
          }
      }

      // 2. Create Expense Transaction
      const transRef = doc(collection(db, 'transactions'));
      batch.set(transRef, {
          type: TransactionType.EXPENSE,
          amount: totalCost,
          description: `Reposição de Estoque (${itemsToRestock.length} itens)`,
          date: Date.now(),
          category: 'Fornecedores',
          method: paymentMethod
      });

      // 3. Remove processed items
      for (const item of itemsToRestock) {
          const sRef = doc(db, 'shoppingList', item.id);
          batch.delete(sRef);
      }
      
      await batch.commit();
  }

  // --- Tabs (Comandas) ---
  getTabs(): Tab[] {
    return this.state.tabs;
  }

  createTab(customerName: string): Tab {
    const newTab: Tab = {
      id: 'temp', 
      customerName,
      items: [],
      status: TabStatus.OPEN,
      openedAt: Date.now(),
      total: 0
    };
    
    if (db) {
        const { id, ...data } = newTab;
        addDoc(collection(db, 'tabs'), data);
    }
    return newTab; 
  }

  async addItemToTab(tabId: string, product: Product | { id: string, name: string, price: number, stock?: number }, quantity: number) {
    if (!db) return;
    const tab = this.state.tabs.find(t => t.id === tabId);
    if (tab && tab.status === TabStatus.OPEN) {
      const updatedItems = [...tab.items];
      const existingItem = updatedItems.find(i => i.productId === product.id);
      
      if (existingItem) {
        existingItem.quantity += quantity;
      } else {
        updatedItems.push({
          productId: product.id,
          name: product.name,
          quantity,
          price: product.price
        });
      }

      const newTotal = updatedItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);

      const batch = writeBatch(db);
      const tabRef = doc(db, 'tabs', tabId);
      batch.update(tabRef, {
          items: updatedItems,
          total: newTotal
      });
      
      // Update inventory immediately
      if ('stock' in product) {
          const invProduct = this.state.inventory.find(p => p.id === product.id);
          if (invProduct) {
             const prodRef = doc(db, 'products', invProduct.id);
             batch.update(prodRef, {
                 stock: invProduct.stock - quantity
             });
          }
      }
      await batch.commit();
    }
  }

  async removeItemFromTab(tabId: string, productId: string) {
      if (!db) return;
      const tab = this.state.tabs.find(t => t.id === tabId);
      if (tab && tab.status === TabStatus.OPEN) {
          const updatedItems = [...tab.items];
          const itemIndex = updatedItems.findIndex(i => i.productId === productId);
          
          if (itemIndex !== -1) {
              const item = updatedItems[itemIndex];
              const batch = writeBatch(db);
              
              // Return stock
              const invProduct = this.state.inventory.find(p => p.id === productId);
              if (invProduct) {
                  const prodRef = doc(db, 'products', invProduct.id);
                  batch.update(prodRef, {
                      stock: invProduct.stock + 1
                  });
              }

              if (item.quantity > 1) {
                  item.quantity -= 1;
              } else {
                  updatedItems.splice(itemIndex, 1);
              }

              const newTotal = updatedItems.reduce((acc, i) => acc + (i.price * i.quantity), 0);

              const tabRef = doc(db, 'tabs', tabId);
              batch.update(tabRef, {
                  items: updatedItems,
                  total: newTotal
              });
              await batch.commit();
          }
      }
  }

  async deleteTab(tabId: string) {
      if (!db) return;
      const tab = this.state.tabs.find(t => t.id === tabId);
      const batch = writeBatch(db);

      // Restore inventory logic
      if (tab) {
          for (const item of tab.items) {
              const invProduct = this.state.inventory.find(p => p.id === item.productId);
              if (invProduct) {
                  const prodRef = doc(db, 'products', invProduct.id);
                  batch.update(prodRef, {
                      stock: invProduct.stock + item.quantity
                  });
              }
          }
      }

      batch.delete(doc(db, 'tabs', tabId));
      await batch.commit();
  }

  async payTab(tabId: string, method: any) {
    if (!db) return;
    const tab = this.state.tabs.find(t => t.id === tabId);
    if (tab) {
      const batch = writeBatch(db);
      const tabRef = doc(db, 'tabs', tabId);
      batch.update(tabRef, {
          status: TabStatus.PAID,
          closedAt: Date.now()
      });
      
      const transRef = doc(collection(db, 'transactions'));
      batch.set(transRef, {
        type: TransactionType.INCOME,
        amount: tab.total,
        description: `Venda #${tab.id.slice(-4)} - ${tab.customerName || 'Balcão'}`,
        date: Date.now(),
        method: method,
        category: 'Vendas'
      });
      await batch.commit();
    }
  }

  // --- Financials ---
  getTransactions(): Transaction[] {
    return this.state.transactions;
  }

  async addTransaction(transaction: Transaction) {
    if (!db) return;
    const { id, ...data } = transaction;
    await addDoc(collection(db, 'transactions'), data);
  }

  async deleteTransaction(id: string) {
      if (!db) return;
      await deleteDoc(doc(db, 'transactions', id));
  }
  
  getDailyStats() {
    const todayStart = new Date();
    todayStart.setHours(0,0,0,0);
    
    const todaysTransactions = this.state.transactions.filter(t => t.date >= todayStart.getTime());
    
    const income = todaysTransactions
      .filter(t => t.type === TransactionType.INCOME)
      .reduce((acc, t) => acc + t.amount, 0);
      
    const expense = todaysTransactions
      .filter(t => t.type === TransactionType.EXPENSE)
      .reduce((acc, t) => acc + t.amount, 0);
      
    const lowStockCount = this.state.inventory.filter(p => p.stock <= 10).length;

    return {
      income,
      expense,
      balance: this.state.dailyRegister.currentBalance,
      transactionCount: todaysTransactions.length,
      lowStockCount
    };
  }
}

export const storageService = new StorageService();