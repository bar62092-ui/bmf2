import React, { useState, useEffect, useRef } from 'react';
import { storageService } from '../services/storageService';
import { Tab, Product, TabStatus, PaymentMethod } from '../types';
import { Plus, Search, Trash2, CreditCard, Banknote, QrCode, Zap, ScanBarcode, Calculator, MinusCircle, PackagePlus } from 'lucide-react';

export const POS = () => {
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [view, setView] = useState<'LIST' | 'DETAIL'>('LIST');
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [newCustomerName, setNewCustomerName] = useState('');
  
  // Detail State
  const [products, setProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showPayModal, setShowPayModal] = useState(false);
  
  // Generic Item State
  const [showGenericModal, setShowGenericModal] = useState(false);
  const [genericPrice, setGenericPrice] = useState('');
  const [genericName, setGenericName] = useState('');

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Initial fetch
    refreshTabs();
    setProducts(storageService.getProducts());

    // Subscribe to Firestore updates
    const unsubscribe = storageService.subscribe(() => {
        refreshTabs();
        setProducts(storageService.getProducts());
    });

    return () => unsubscribe();
  }, []);

  // Focus search when entering Detail view for barcode scanning readiness
  useEffect(() => {
    if (view === 'DETAIL' && searchInputRef.current) {
        searchInputRef.current.focus();
    }
  }, [view]);

  const refreshTabs = () => {
    setTabs([...storageService.getTabs()]); // Create new array ref
  };

  const handleCreateTab = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName.trim()) return;
    const newTab = storageService.createTab(newCustomerName);
    setNewCustomerName('');
    // We don't manually setTabs here anymore because the listener handles it eventually,
    // but for immediate UI feedback on creation we can (optional since logic is async now).
    // The safest way is to wait for the sync or just switch view if we know the ID.
    // Since createTab returns a local structure even if async:
    openTabDetail(newTab.id); // Note: If ID is temp, might have issues until sync. 
  };

  const handleQuickSale = () => {
    const timeString = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const newTab = storageService.createTab(`Balcão ${timeString}`);
    // refreshTabs(); // Handled by subscription
    // openTabDetail(newTab.id); 
    // Wait slightly for tab to exist in tabs list? 
    // Actually, createTab adds to Firestore. The listener will fire.
    // However, we want to open it immediately.
    // In a full async app we'd await. For now, we rely on the user seeing it appear or optimistic updates.
  }

  const handleDeleteTab = () => {
      if (!activeTabId) return;
      if (window.confirm("Deseja cancelar e excluir esta comanda? Os itens voltarão para o estoque.")) {
          storageService.deleteTab(activeTabId);
          setActiveTabId(null);
          setView('LIST');
      }
  }

  const openTabDetail = (id: string) => {
    setActiveTabId(id);
    setView('DETAIL');
    setSearchTerm('');
  };

  const activeTab = tabs.find(t => t.id === activeTabId);

  const handleAddItem = (product: Product | { id: string, name: string, price: number }) => {
    if (!activeTabId) return;
    storageService.addItemToTab(activeTabId, product, 1);
  };

  const handleRemoveItem = (productId: string) => {
      if (!activeTabId) return;
      storageService.removeItemFromTab(activeTabId, productId);
  }

  // Barcode Scanner Logic:
  // Most scanners act as keyboard input ending with 'Enter'.
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
        const barcodeMatch = products.find(p => p.barcode === searchTerm);
        if (barcodeMatch) {
            handleAddItem(barcodeMatch);
            setSearchTerm(''); // Clear input for next scan
        }
    }
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      setSearchTerm(val);
      
      // Optional: Auto-add if it looks like a barcode (length > 8) and matches exactly
      // This is helpful if the scanner doesn't send 'Enter'
      if (val.length > 7) {
          const barcodeMatch = products.find(p => p.barcode === val);
          if (barcodeMatch) {
              handleAddItem(barcodeMatch);
              // Small timeout to prevent double adding if scanner sends Enter later
              setTimeout(() => setSearchTerm(''), 100);
          }
      }
  }

  const openGenericModal = () => {
      setGenericName('');
      setGenericPrice('');
      setShowGenericModal(true);
  }

  const handleAddGenericItem = (e: React.FormEvent) => {
      e.preventDefault();
      if (!genericPrice || !activeTabId) return;
      
      const price = parseFloat(genericPrice.replace(',', '.'));
      if (isNaN(price)) return;

      const finalName = genericName.trim() || 'Item Diverso';

      const genericItem = {
          id: `gen-${Date.now()}`,
          name: finalName,
          price: price
      };
      
      handleAddItem(genericItem);
      setShowGenericModal(false);
  }

  const handlePay = (method: PaymentMethod) => {
    if (!activeTabId) return;
    storageService.payTab(activeTabId, method);
    setShowPayModal(false);
    setView('LIST');
    setActiveTabId(null);
  };

  // --- Views ---

  if (view === 'DETAIL' && activeTab) {
    const filteredProducts = products.filter(p => 
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        p.barcode?.includes(searchTerm)
    );

    return (
      <div className="h-full flex flex-col md:flex-row gap-4 h-[calc(100vh-140px)]">
        {/* Left: Current Tab Order */}
        <div className="flex-1 flex flex-col bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden order-2 md:order-1">
          <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
            <div>
              <h3 className="font-bold text-lg">Comanda #{activeTab.id.slice(-4)}</h3>
              <p className="text-sm text-gray-500">{activeTab.customerName}</p>
            </div>
            <div className="flex items-center gap-3">
                <button 
                    onClick={handleDeleteTab}
                    className="text-gray-400 hover:text-red-600"
                    title="Excluir Comanda"
                >
                    <Trash2 size={20} />
                </button>
                <div className="h-4 w-px bg-gray-300"></div>
                <button 
                    onClick={() => setView('LIST')}
                    className="text-sm text-indigo-600 font-medium hover:underline"
                >
                    Voltar
                </button>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {activeTab.items.length === 0 && (
                <div className="text-center text-gray-400 mt-10 flex flex-col items-center gap-2">
                    <ScanBarcode size={48} className="opacity-20"/>
                    <p>Bipe um produto ou busque ao lado.</p>
                </div>
            )}
            {activeTab.items.map((item, idx) => (
              <div key={`${item.productId}-${idx}`} className="flex justify-between items-center bg-gray-50 p-3 rounded-lg animate-in slide-in-from-right-2 group">
                <div className="flex items-center gap-3">
                    <button 
                        onClick={() => handleRemoveItem(item.productId)}
                        className="text-gray-300 hover:text-red-500 transition-colors"
                    >
                        <MinusCircle size={18} />
                    </button>
                    <div>
                        <div className="font-medium text-gray-800">{item.name}</div>
                        <div className="text-xs text-gray-500">{item.quantity}x R$ {item.price.toFixed(2)}</div>
                    </div>
                </div>
                <div className="font-bold text-gray-800">
                  R$ {(item.quantity * item.price).toFixed(2)}
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 border-t border-gray-100 bg-gray-50">
            <div className="flex justify-between items-center mb-4">
              <span className="text-gray-500">Total</span>
              <span className="text-3xl font-bold text-indigo-600">R$ {activeTab.total.toFixed(2)}</span>
            </div>
            {activeTab.status === TabStatus.OPEN && (
                <div className="grid grid-cols-4 gap-2">
                    <button 
                        onClick={openGenericModal}
                        className="col-span-1 bg-gray-200 hover:bg-gray-300 text-gray-700 py-3 rounded-lg font-bold flex items-center justify-center flex-col text-[10px]"
                        title="Adicionar Item fora do Estoque"
                    >
                        <PackagePlus size={20} className="mb-1" />
                        <span>Avulso</span>
                    </button>
                    <button 
                        onClick={() => setShowPayModal(true)}
                        className="col-span-3 bg-emerald-500 hover:bg-emerald-600 text-white py-3 rounded-lg font-bold shadow-sm transition-colors flex items-center justify-center gap-2"
                    >
                        <CreditCard size={20} />
                        Fechar Conta
                    </button>
                </div>
            )}
          </div>
        </div>

        {/* Right: Product Selector */}
        <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-100 flex flex-col overflow-hidden order-1 md:order-2">
             <div className="p-4 border-b border-gray-100 bg-indigo-50">
                <div className="relative">
                    <Search className="absolute left-3 top-3 text-indigo-400" size={18} />
                    <input 
                        ref={searchInputRef}
                        type="text" 
                        placeholder="Buscar ou Bipar Código..."
                        className="w-full pl-10 pr-4 py-3 bg-white border border-indigo-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
                        value={searchTerm}
                        onChange={handleSearchChange}
                        onKeyDown={handleSearchKeyDown}
                        autoFocus
                    />
                    <div className="absolute right-3 top-3 text-gray-400">
                        <ScanBarcode size={18} />
                    </div>
                </div>
             </div>
             <div className="flex-1 overflow-y-auto p-4">
                 <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                     {filteredProducts.map(product => (
                         <button 
                            key={product.id}
                            onClick={() => handleAddItem(product)}
                            className="flex flex-col items-center justify-center p-3 bg-gray-50 hover:bg-indigo-50 border border-gray-200 hover:border-indigo-200 rounded-xl transition-all active:scale-95 text-left"
                         >
                             <div className="w-full flex justify-between items-start mb-1">
                                 <div className="text-xl">
                                     {product.category === 'Bebidas' ? '🍺' : product.category === 'Cozinha' ? '🍟' : '📦'}
                                 </div>
                                 <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-1 rounded">
                                     R${product.price.toFixed(2)}
                                 </span>
                             </div>
                             <span className="font-medium text-sm text-gray-800 line-clamp-2 w-full leading-tight">{product.name}</span>
                         </button>
                     ))}
                 </div>
             </div>
        </div>

        {/* Generic Item Modal (Updated for Product Name) */}
        {showGenericModal && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl w-full max-w-xs p-6 shadow-2xl">
                    <div className="flex items-center gap-2 mb-4 text-indigo-600">
                        <PackagePlus size={24} />
                        <h3 className="text-lg font-bold text-gray-800">Item Fora do Estoque</h3>
                    </div>
                    <form onSubmit={handleAddGenericItem}>
                        <div className="mb-3">
                            <label className="block text-xs font-bold text-gray-500 mb-1">Nome do Produto</label>
                            <input 
                                autoFocus
                                type="text"
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                                placeholder="Ex: Salgado, Chiclete..."
                                value={genericName}
                                onChange={e => setGenericName(e.target.value)}
                            />
                        </div>
                        <div className="mb-4">
                            <label className="block text-xs font-bold text-gray-500 mb-1">Valor (R$)</label>
                            <input 
                                type="number" 
                                step="0.01"
                                className="w-full px-4 py-3 text-xl font-bold border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                                placeholder="0,00"
                                value={genericPrice}
                                onChange={e => setGenericPrice(e.target.value)}
                            />
                        </div>
                        <div className="flex gap-2">
                            <button type="button" onClick={() => setShowGenericModal(false)} className="flex-1 py-3 text-gray-500 font-medium bg-gray-100 rounded-lg">Cancelar</button>
                            <button type="submit" className="flex-1 py-3 bg-indigo-600 text-white rounded-lg font-bold">Adicionar</button>
                        </div>
                    </form>
                </div>
            </div>
        )}

        {/* Payment Modal */}
        {showPayModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl">
              <div className="p-6 text-center border-b border-gray-100">
                <h3 className="text-xl font-bold text-gray-800 mb-1">Pagamento</h3>
                <p className="text-gray-500">Total a pagar: <span className="text-indigo-600 font-bold">R$ {activeTab.total.toFixed(2)}</span></p>
              </div>
              <div className="p-4 grid grid-cols-2 gap-3">
                <button onClick={() => handlePay(PaymentMethod.CASH)} className="flex flex-col items-center p-4 bg-gray-50 hover:bg-green-50 rounded-xl border border-gray-200 hover:border-green-200 transition-colors">
                  <Banknote className="text-green-600 mb-2" />
                  <span className="font-medium text-sm">Dinheiro</span>
                </button>
                <button onClick={() => handlePay(PaymentMethod.CREDIT_CARD)} className="flex flex-col items-center p-4 bg-gray-50 hover:bg-blue-50 rounded-xl border border-gray-200 hover:border-blue-200 transition-colors">
                  <CreditCard className="text-blue-600 mb-2" />
                  <span className="font-medium text-sm">Crédito</span>
                </button>
                <button onClick={() => handlePay(PaymentMethod.DEBIT_CARD)} className="flex flex-col items-center p-4 bg-gray-50 hover:bg-blue-50 rounded-xl border border-gray-200 hover:border-blue-200 transition-colors">
                  <CreditCard className="text-blue-400 mb-2" />
                  <span className="font-medium text-sm">Débito</span>
                </button>
                <button onClick={() => handlePay(PaymentMethod.PIX)} className="flex flex-col items-center p-4 bg-gray-50 hover:bg-teal-50 rounded-xl border border-gray-200 hover:border-teal-200 transition-colors">
                  <QrCode className="text-teal-600 mb-2" />
                  <span className="font-medium text-sm">PIX</span>
                </button>
              </div>
              <div className="p-4 bg-gray-50">
                <button onClick={() => setShowPayModal(false)} className="w-full py-3 text-gray-500 font-medium hover:text-gray-800">Cancelar</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // List View
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h2 className="text-2xl font-bold text-gray-800">Comandas</h2>
        
        <div className="flex gap-2 w-full md:w-auto">
            <button 
                onClick={handleQuickSale}
                className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
            >
                <Zap size={20} fill="currentColor" />
                Venda Avulsa
            </button>

            <form onSubmit={handleCreateTab} className="flex gap-2 w-full">
                <input 
                    type="text" 
                    placeholder="Nome / Mesa" 
                    className="flex-1 md:w-48 px-4 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                />
                <button 
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors"
                >
                    <Plus size={20} />
                </button>
            </form>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {tabs.filter(t => t.status === TabStatus.OPEN).sort((a,b) => b.openedAt - a.openedAt).map(tab => (
          <div 
            key={tab.id}
            onClick={() => openTabDetail(tab.id)}
            className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 hover:border-indigo-400 cursor-pointer transition-all hover:shadow-md group relative"
          >
            {tab.customerName?.startsWith('Balcão') && (
                <div className="absolute top-2 right-2">
                    <Zap size={16} className="text-emerald-500" fill="currentColor"/>
                </div>
            )}
            <div className="flex justify-between items-start mb-4">
              <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                {tab.id.slice(-2)}
              </div>
              <span className="text-xs font-mono text-gray-400">#{tab.id.slice(0,6)}</span>
            </div>
            <h3 className="font-bold text-gray-800 mb-1 truncate pr-4">{tab.customerName || 'Cliente sem nome'}</h3>
            <p className="text-sm text-gray-500 mb-3">{tab.items.length} itens</p>
            <div className="flex justify-between items-center pt-3 border-t border-gray-100">
               <span className="text-xs text-emerald-600 font-medium bg-emerald-50 px-2 py-1 rounded-full">ABERTA</span>
               <span className="font-bold text-gray-900">R$ {tab.total.toFixed(2)}</span>
            </div>
          </div>
        ))}

        {tabs.filter(t => t.status === TabStatus.OPEN).length === 0 && (
            <div className="col-span-full py-12 text-center text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
                Nenhuma comanda aberta no momento. <br/>
                <button onClick={handleQuickSale} className="text-emerald-600 font-bold hover:underline mt-2">Iniciar Venda Rápida</button>
            </div>
        )}
      </div>
    </div>
  );
};