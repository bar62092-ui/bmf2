import React, { useState, useEffect } from 'react';
import { storageService } from '../services/storageService';
import { ShoppingItem, PaymentMethod } from '../types';
import { Plus, Trash2, CheckSquare, Square, RefreshCcw, Share2, CreditCard, Banknote, QrCode } from 'lucide-react';

export const ShoppingList = () => {
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [newItemName, setNewItemName] = useState('');
  const [newItemQty, setNewItemQty] = useState('1');
  const [showProcessModal, setShowProcessModal] = useState(false);
  const [purchaseTotal, setPurchaseTotal] = useState('');

  useEffect(() => {
    refreshList();
    const unsubscribe = storageService.subscribe(() => refreshList());
    return () => unsubscribe();
  }, []);

  const refreshList = () => {
    setItems([...storageService.getShoppingList()]);
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    storageService.addShoppingItem(newItemName, parseInt(newItemQty) || 1);
    setNewItemName('');
    setNewItemQty('1');
  };

  const handleToggle = (id: string) => {
    storageService.toggleShoppingItem(id);
  };

  const handleDelete = (id: string) => {
    storageService.removeShoppingItem(id);
  };

  const handleClearChecked = () => {
      if (window.confirm("Remover todos os itens marcados?")) {
          storageService.clearCheckedShoppingItems();
      }
  }

  const handleGenerateFromStock = async () => {
      const added = await storageService.generateShoppingListFromStock();
      if (added > 0) {
          alert(`${added} itens com estoque baixo foram adicionados à lista!`);
      } else {
          alert("Tudo certo! Nenhum item com estoque baixo encontrado.");
      }
  }

  const handleProcessPurchase = (method: PaymentMethod) => {
      const cost = parseFloat(purchaseTotal);
      if (isNaN(cost) || cost < 0) {
          alert("Por favor, insira um valor válido para a compra.");
          return;
      }

      storageService.processRestockPurchase(cost, method);
      setShowProcessModal(false);
      setPurchaseTotal('');
      alert("Compra processada! Estoque atualizado e despesa lançada.");
  }

  const handleShare = () => {
      const text = "🛒 *Lista de Compras BMFlow AI*\n\n" + 
        items.filter(i => !i.checked).map(i => `- [ ] ${i.quantity}x ${i.name}`).join('\n') +
        "\n\n✅ *Já peguei:*\n" + 
        items.filter(i => i.checked).map(i => `- [x] ${i.name}`).join('\n');
      
      if (navigator.share) {
          navigator.share({
              title: 'Lista de Compras BMFlow AI',
              text: text
          }).catch(console.error);
      } else {
          navigator.clipboard.writeText(text);
          alert("Lista copiada para a área de transferência!");
      }
  }

  const checkedItemsCount = items.filter(i => i.checked).length;

  return (
    <div className="space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <h2 className="text-2xl font-bold text-gray-800">Lista de Compras</h2>
            <div className="flex gap-2 w-full md:w-auto">
                <button 
                    onClick={handleGenerateFromStock}
                    className="flex-1 md:flex-none bg-orange-100 hover:bg-orange-200 text-orange-700 px-4 py-2 rounded-lg font-medium flex items-center justify-center gap-2 transition-colors text-sm"
                    title="Buscar itens com estoque baixo"
                >
                    <RefreshCcw size={18} />
                    <span className="whitespace-nowrap">Repor Estoque</span>
                </button>
                <button 
                    onClick={handleShare}
                    className="bg-indigo-100 hover:bg-indigo-200 text-indigo-700 px-4 py-2 rounded-lg font-medium flex items-center justify-center gap-2 transition-colors"
                    title="Compartilhar / Copiar"
                >
                    <Share2 size={18} />
                </button>
            </div>
        </div>

        {/* Input Area */}
        <form onSubmit={handleAddItem} className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex gap-2">
            <input 
                type="text" 
                placeholder="Adicionar item (ex: Guardanapos)" 
                className="flex-1 px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={newItemName}
                onChange={e => setNewItemName(e.target.value)}
            />
            <input 
                type="number" 
                placeholder="Qtd" 
                className="w-20 px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={newItemQty}
                onChange={e => setNewItemQty(e.target.value)}
            />
            <button 
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg"
            >
                <Plus size={24} />
            </button>
        </form>

        {/* List Area */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
             {items.length === 0 ? (
                 <div className="p-10 text-center text-gray-400">
                     Sua lista está vazia. <br/>
                     Adicione itens manualmente ou clique em "Repor Estoque".
                 </div>
             ) : (
                 <div className="divide-y divide-gray-100">
                     {items.sort((a,b) => Number(a.checked) - Number(b.checked)).map(item => (
                         <div key={item.id} className={`p-4 flex items-center justify-between group transition-colors ${item.checked ? 'bg-gray-50' : 'bg-white hover:bg-gray-50'}`}>
                             <div className="flex items-center gap-3 cursor-pointer flex-1" onClick={() => handleToggle(item.id)}>
                                 <div className={`text-gray-400 ${item.checked ? 'text-emerald-500' : 'text-gray-300'}`}>
                                     {item.checked ? <CheckSquare size={24} /> : <Square size={24} />}
                                 </div>
                                 <div>
                                     <div className={`font-medium ${item.checked ? 'text-gray-400 line-through' : 'text-gray-800'}`}>
                                         {item.name}
                                     </div>
                                     <div className="text-xs text-gray-500">Qtd: {item.quantity}</div>
                                 </div>
                             </div>
                             <button 
                                onClick={() => handleDelete(item.id)}
                                className="text-gray-300 hover:text-red-500 p-2 opacity-0 group-hover:opacity-100 transition-all"
                             >
                                 <Trash2 size={18} />
                             </button>
                         </div>
                     ))}
                 </div>
             )}
             
             {items.some(i => i.checked) && (
                 <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-between gap-4">
                     <button 
                        onClick={handleClearChecked}
                        className="text-sm text-red-600 font-medium hover:underline"
                     >
                         Excluir marcados
                     </button>
                     <button 
                         onClick={() => setShowProcessModal(true)}
                         className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2 rounded-lg font-bold shadow-sm transition-colors"
                     >
                         Finalizar Compra ({checkedItemsCount})
                     </button>
                 </div>
             )}
        </div>

        {/* Process Purchase Modal */}
        {showProcessModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl">
              <div className="p-6 text-center border-b border-gray-100">
                <h3 className="text-xl font-bold text-gray-800 mb-2">Finalizar Compra</h3>
                <p className="text-gray-500 text-sm mb-4">
                    Isso atualizará o estoque dos {checkedItemsCount} itens marcados e lançará uma despesa.
                </p>
                
                <div className="text-left mb-4">
                    <label className="block text-xs font-bold text-gray-700 mb-1 uppercase">Valor Total Gasto (R$)</label>
                    <input 
                        type="number" 
                        step="0.01" 
                        autoFocus
                        placeholder="0.00"
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl font-bold text-lg focus:ring-2 focus:ring-emerald-500"
                        value={purchaseTotal}
                        onChange={e => setPurchaseTotal(e.target.value)}
                    />
                </div>
              </div>

              <div className="p-4 bg-gray-50">
                  <p className="text-xs text-gray-500 text-center mb-3">Como você pagou?</p>
                  <div className="grid grid-cols-3 gap-2">
                    <button onClick={() => handleProcessPurchase(PaymentMethod.CASH)} className="flex flex-col items-center p-3 bg-white border border-gray-200 rounded-lg hover:border-emerald-500">
                      <Banknote size={20} className="text-green-600 mb-1" />
                      <span className="text-xs font-medium">Dinheiro</span>
                    </button>
                    <button onClick={() => handleProcessPurchase(PaymentMethod.DEBIT_CARD)} className="flex flex-col items-center p-3 bg-white border border-gray-200 rounded-lg hover:border-blue-500">
                      <CreditCard size={20} className="text-blue-500 mb-1" />
                      <span className="text-xs font-medium">Cartão</span>
                    </button>
                    <button onClick={() => handleProcessPurchase(PaymentMethod.PIX)} className="flex flex-col items-center p-3 bg-white border border-gray-200 rounded-lg hover:border-teal-500">
                      <QrCode size={20} className="text-teal-500 mb-1" />
                      <span className="text-xs font-medium">Pix</span>
                    </button>
                  </div>
                  <button onClick={() => setShowProcessModal(false)} className="w-full mt-4 py-2 text-gray-500 font-medium hover:text-gray-800 text-sm">Cancelar</button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
};