import React, { useState, useEffect } from 'react';
import { storageService } from '../services/storageService';
import { Product } from '../types';
import { Plus, Edit2, AlertTriangle, Package, ScanBarcode, Trash2, Calculator, X, AlertCircle } from 'lucide-react';

export const Inventory = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<{id: string, name: string} | null>(null);
  
  // Form State
  const [name, setName] = useState('');
  const [cost, setCost] = useState('');
  const [margin, setMargin] = useState(''); // Profit Margin %
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [category, setCategory] = useState('Bebidas');
  const [barcode, setBarcode] = useState('');

  useEffect(() => {
    refreshProducts();
    const unsubscribe = storageService.subscribe(() => refreshProducts());
    return () => unsubscribe();
  }, []);

  const refreshProducts = () => {
      setProducts([...storageService.getProducts()]);
  }

  const handleOpenAdd = () => {
      setEditingId(null);
      resetForm();
      setIsModalOpen(true);
  }

  const handleOpenEdit = (product: Product) => {
      setEditingId(product.id);
      setName(product.name);
      setCost(product.cost.toString());
      setPrice(product.price.toString());
      setStock(product.stock.toString());
      setCategory(product.category || 'Bebidas');
      setBarcode(product.barcode || '');
      
      // Calculate current margin
      const c = product.cost;
      const p = product.price;
      if (c > 0) {
          const m = ((p - c) / c) * 100;
          setMargin(m.toFixed(0));
      } else {
          setMargin('');
      }
      
      setIsModalOpen(true);
  }

  // --- Smart Pricing Logic ---
  const parseVal = (v: string) => parseFloat(v.replace(',', '.'));

  const handleCostChange = (val: string) => {
      setCost(val);
      const c = parseVal(val);
      const m = parseVal(margin);
      
      if (!isNaN(c) && !isNaN(m)) {
          // Price = Cost + (Cost * Margin / 100)
          const newPrice = c * (1 + m / 100);
          setPrice(newPrice.toFixed(2));
      }
  };

  const handleMarginChange = (val: string) => {
      setMargin(val);
      const m = parseVal(val);
      const c = parseVal(cost);
      
      if (!isNaN(c) && !isNaN(m)) {
          const newPrice = c * (1 + m / 100);
          setPrice(newPrice.toFixed(2));
      }
  };

  const handlePriceChange = (val: string) => {
      setPrice(val);
      const p = parseVal(val);
      const c = parseVal(cost);
      
      if (!isNaN(p) && !isNaN(c) && c > 0) {
          // Margin = ((Price - Cost) / Cost) * 100
          const newMargin = ((p - c) / c) * 100;
          setMargin(newMargin.toFixed(0));
      }
  };
  // ---------------------------

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Final validation and parsing
    const finalPrice = parseVal(price);
    const finalCost = parseVal(cost);
    const finalStock = parseInt(stock) || 0;

    if (isNaN(finalPrice)) {
        alert("Preço inválido");
        return;
    }

    const productData: Product = {
      id: editingId || '', // ID will be handled by firebase if empty
      name,
      price: finalPrice,
      cost: isNaN(finalCost) ? 0 : finalCost,
      stock: finalStock,
      category,
      barcode
    };

    if (editingId) {
        storageService.updateProduct(productData);
    } else {
        storageService.addProduct(productData);
    }

    setIsModalOpen(false);
    resetForm();
  };

  // Open Delete Confirmation Modal
  const requestDelete = (id: string, productName: string) => {
      setItemToDelete({ id, name: productName });
  }

  // Execute Delete
  const confirmDelete = () => {
      if (itemToDelete) {
          storageService.deleteProduct(itemToDelete.id);
          setItemToDelete(null);
      }
  }

  const resetForm = () => {
    setName('');
    setPrice('');
    setCost('');
    setMargin('');
    setStock('');
    setCategory('Bebidas');
    setBarcode('');
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800">Estoque</h2>
        <button 
          onClick={handleOpenAdd}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors"
        >
          <Plus size={20} />
          <span>Novo Produto</span>
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Produto</th>
                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Categoria</th>
                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Preço</th>
                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Estoque</th>
                <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {products.map(product => {
                  const profit = product.price - product.cost;
                  const marginPercent = product.cost > 0 ? ((profit / product.cost) * 100).toFixed(0) : 0;
                  
                  return (
                    <tr key={product.id} className="hover:bg-gray-50 transition-colors group">
                      <td className="px-6 py-4">
                        <div className="flex items-center">
                          <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center mr-3 text-lg">
                            {product.barcode ? '📱' : '📦'}
                          </div>
                          <div>
                              <div className="font-medium text-gray-900">{product.name}</div>
                              <div className="flex gap-2 items-center">
                                <div className="text-xs text-gray-500">Custo: R$ {product.cost.toFixed(2)}</div>
                                <div className="text-xs text-emerald-600 bg-emerald-50 px-1 rounded font-medium">Lucro: {marginPercent}%</div>
                                {product.barcode && <div className="text-xs text-indigo-400 font-mono">EAN: {product.barcode}</div>}
                              </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">{product.category}</td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">R$ {product.price.toFixed(2)}</td>
                      <td className="px-6 py-4 text-sm text-gray-500">{product.stock} un</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                           {product.stock <= 10 ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                                <AlertTriangle size={12} className="mr-1" /> Baixo
                            </span>
                            ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                Normal
                            </span>
                            )}
                            <button 
                                type="button"
                                onClick={() => handleOpenEdit(product)}
                                className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                title="Editar Produto"
                            >
                                <Edit2 size={16} />
                            </button>
                            <button 
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    requestDelete(product.id, product.name);
                                }}
                                className="p-2 text-red-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                                title="Excluir Produto"
                            >
                                <Trash2 size={16} />
                            </button>
                        </div>
                      </td>
                    </tr>
                  )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-md p-6">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-gray-900">{editingId ? 'Editar Produto' : 'Adicionar Produto'}</h3>
                    <button type="button" onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={20}/></button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
                        <input required type="text" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" value={name} onChange={e => setName(e.target.value)} />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1"><ScanBarcode size={14}/> Código de Barras (Opcional)</label>
                        <input type="text" placeholder="Escaneie ou digite..." className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500" value={barcode} onChange={e => setBarcode(e.target.value)} />
                    </div>
                    
                    {/* Pricing Section */}
                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 space-y-3">
                        <div className="flex items-center gap-2 text-indigo-600 font-medium text-sm mb-1">
                            <Calculator size={16}/> Precificação Automática
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                             <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Custo (R$)</label>
                                <input type="number" step="0.01" className="w-full px-2 py-2 border border-gray-300 rounded-lg" value={cost} onChange={e => handleCostChange(e.target.value)} placeholder="0.00" />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Margem (%)</label>
                                <input type="number" step="1" className="w-full px-2 py-2 border border-gray-300 rounded-lg focus:ring-indigo-500 border-indigo-200" value={margin} onChange={e => handleMarginChange(e.target.value)} placeholder="%" />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">Venda (R$)</label>
                                <input required type="number" step="0.01" className="w-full px-2 py-2 border border-gray-300 rounded-lg font-bold text-gray-800" value={price} onChange={e => handlePriceChange(e.target.value)} placeholder="0.00" />
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Estoque</label>
                            <input required type="number" className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={stock} onChange={e => setStock(e.target.value)} />
                        </div>
                         <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Categoria</label>
                            <select className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={category} onChange={e => setCategory(e.target.value)}>
                                <option value="Bebidas">Bebidas</option>
                                <option value="Comida">Comida</option>
                                <option value="Mercearia">Mercearia</option>
                                <option value="Limpeza">Limpeza</option>
                                <option value="Geral">Geral</option>
                                <option value="Outros">Outros</option>
                            </select>
                        </div>
                    </div>
                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50">Cancelar</button>
                        <button type="submit" className="flex-1 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700">Salvar Produto</button>
                    </div>
                </form>
            </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {itemToDelete && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl animate-in zoom-in-95 duration-200">
                  <div className="flex flex-col items-center text-center mb-6">
                      <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-4 text-red-600">
                          <AlertCircle size={28} />
                      </div>
                      <h3 className="text-xl font-bold text-gray-900 mb-2">Excluir Produto?</h3>
                      <p className="text-gray-500 text-sm">
                          Você tem certeza que deseja remover <strong>"{itemToDelete.name}"</strong>? <br/>
                          Esta ação não pode ser desfeita.
                      </p>
                  </div>
                  <div className="flex gap-3">
                      <button 
                        onClick={() => setItemToDelete(null)} 
                        className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors"
                      >
                          Cancelar
                      </button>
                      <button 
                        onClick={confirmDelete} 
                        className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors shadow-sm"
                      >
                          Sim, Excluir
                      </button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};