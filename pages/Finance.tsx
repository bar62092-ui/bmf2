import React, { useState, useEffect, useRef } from 'react';
import { storageService } from '../services/storageService';
import { scanBill } from '../services/geminiService';
import { Transaction, TransactionType, PaymentMethod } from '../types';
import { ArrowUpCircle, ArrowDownCircle, Wallet, Plus, X, Camera, Loader2, FileText, ScanLine, Trash2, Calendar, ListFilter, ChevronRight, ArrowLeft, History, Clock } from 'lucide-react';

export const Finance = () => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [globalBalance, setGlobalBalance] = useState(0);
  
  // View State
  const [viewMode, setViewMode] = useState<'TODAY' | 'HISTORY'>('TODAY');
  const [selectedHistoryDate, setSelectedHistoryDate] = useState<string | null>(null);
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeType, setActiveType] = useState<TransactionType>(TransactionType.EXPENSE);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Geral');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  
  // Scanning State
  const [isScanning, setIsScanning] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    refreshData();
    const unsubscribe = storageService.subscribe(() => refreshData());
    return () => unsubscribe();
  }, []);

  const refreshData = () => {
    setTransactions(storageService.getTransactions());
    setGlobalBalance(storageService.getDailyStats().balance);
  };

  const handleOpenModal = (type: TransactionType) => {
      setActiveType(type);
      setDescription('');
      setAmount('');
      setCategory('Geral');
      setDate(new Date().toISOString().split('T')[0]);
      setIsModalOpen(true);
  }

  const handleSave = (e: React.FormEvent) => {
      e.preventDefault();
      storageService.addTransaction({
          id: '',
          type: activeType,
          description,
          amount: parseFloat(amount),
          category,
          date: new Date(date + 'T12:00:00').getTime(),
          method: PaymentMethod.CASH 
      });
      setIsModalOpen(false);
  }

  const handleDelete = (id: string) => {
      if (window.confirm("Confirma a exclusão deste lançamento? O saldo será recalculado.")) {
          storageService.deleteTransaction(id);
      }
  }

  const handleScanClick = () => {
      fileInputRef.current?.click();
  }

  const handleSetYesterday = () => {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      setDate(d.toISOString().split('T')[0]);
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          setIsScanning(true);
          const reader = new FileReader();
          reader.onloadend = async () => {
              try {
                  const base64 = (reader.result as string).split(',')[1];
                  const data = await scanBill(base64);
                  
                  if (data.amount) setAmount(data.amount.toString());
                  if (data.description) setDescription(data.description);
                  if (data.date) setDate(data.date);
                  setCategory('Contas');
              } catch (err) {
                  alert("Não foi possível ler o boleto automaticamente. Tente preencher manualmente.");
              } finally {
                  setIsScanning(false);
              }
          };
          reader.readAsDataURL(file);
      }
  }

  // --- View Logic ---

  const getDayTransactions = (dateStr: string) => {
      return transactions.filter(t => new Date(t.date).toLocaleDateString('pt-BR') === dateStr);
  }

  const getStats = (txs: Transaction[]) => {
      const income = txs.filter(t => t.type === TransactionType.INCOME).reduce((acc, t) => acc + t.amount, 0);
      const expense = txs.filter(t => t.type === TransactionType.EXPENSE).reduce((acc, t) => acc + t.amount, 0);
      return { income, expense, flow: income - expense };
  }

  const getHistoryGroups = () => {
      const groups: Record<string, {date: string, income: number, expense: number, count: number}> = {};
      transactions.forEach(t => {
          const d = new Date(t.date).toLocaleDateString('pt-BR');
          if (!groups[d]) groups[d] = { date: d, income: 0, expense: 0, count: 0 };
          if (t.type === TransactionType.INCOME) groups[d].income += t.amount;
          else groups[d].expense += t.amount;
          groups[d].count++;
      });
      
      // Sort descending by date
      return Object.values(groups).sort((a,b) => {
          const partsA = a.date.split('/').map(Number);
          const partsB = b.date.split('/').map(Number);
          const dateA = new Date(partsA[2], partsA[1]-1, partsA[0]);
          const dateB = new Date(partsB[2], partsB[1]-1, partsB[0]);
          return dateB.getTime() - dateA.getTime();
      });
  }

  // --- Render Preparation ---
  const todayStr = new Date().toLocaleDateString('pt-BR');
  
  let displayedList: React.ReactNode;
  let stats = { income: 0, expense: 0, balance: globalBalance, label: 'Saldo Atual' };

  if (viewMode === 'TODAY') {
      const todayTxs = getDayTransactions(todayStr);
      const todayStats = getStats(todayTxs);
      stats.income = todayStats.income;
      stats.expense = todayStats.expense;
      
      displayedList = (
          <TransactionList 
            transactions={todayTxs} 
            onDelete={handleDelete} 
            emptyMessage="Nenhuma transação hoje." 
          />
      );

  } else if (viewMode === 'HISTORY') {
      if (selectedHistoryDate) {
          // Detail View of a specific past date
          const dayTxs = getDayTransactions(selectedHistoryDate);
          const dayStats = getStats(dayTxs);
          
          // In drill-down, we show the Flow of that day, not global balance
          stats.balance = dayStats.flow;
          stats.label = 'Resultado do Dia';
          stats.income = dayStats.income;
          stats.expense = dayStats.expense;

          displayedList = (
               <TransactionList 
                 transactions={dayTxs} 
                 onDelete={handleDelete} 
                 emptyMessage="Nenhuma transação neste dia."
               />
          );
      } else {
          // Summary List View
          const historyStats = getStats(transactions);
          stats.income = historyStats.income;
          stats.expense = historyStats.expense;
          // Global balance remains active

          const historyGroups = getHistoryGroups();

          displayedList = (
            <div className="divide-y divide-gray-100">
                {historyGroups.map(group => (
                    <button 
                        key={group.date}
                        onClick={() => setSelectedHistoryDate(group.date)}
                        className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors group text-left"
                    >
                        <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xs">
                                {group.date.substring(0, 5)}
                            </div>
                            <div>
                                <div className="font-bold text-gray-800">{group.date}</div>
                                <div className="text-xs text-gray-500">{group.count} lançamentos</div>
                            </div>
                        </div>
                        <div className="flex items-center gap-4 text-right">
                            <div className="flex flex-col items-end">
                                <span className={`font-bold ${group.income - group.expense >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                    R$ {(group.income - group.expense).toFixed(2)}
                                </span>
                                <div className="text-xs flex gap-2">
                                    <span className="text-emerald-600">+{group.income.toFixed(0)}</span>
                                    <span className="text-red-400">-{group.expense.toFixed(0)}</span>
                                </div>
                            </div>
                            <ChevronRight size={18} className="text-gray-300 group-hover:text-indigo-600" />
                        </div>
                    </button>
                ))}
                {historyGroups.length === 0 && (
                     <div className="p-10 text-center text-gray-400 flex flex-col items-center">
                        <History size={40} className="mb-2 opacity-20"/>
                        <p>Histórico vazio.</p>
                    </div>
                )}
            </div>
          );
      }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800">Financeiro</h2>
        <div className="flex gap-2">
            <button 
                onClick={() => handleOpenModal(TransactionType.INCOME)}
                className="bg-emerald-100 hover:bg-emerald-200 text-emerald-700 px-3 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors text-sm"
            >
                <ArrowUpCircle size={18} />
                <span className="hidden md:inline">Entrada</span>
            </button>
            <button 
                onClick={() => handleOpenModal(TransactionType.EXPENSE)}
                className="bg-red-100 hover:bg-red-200 text-red-700 px-3 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors text-sm"
            >
                <ArrowDownCircle size={18} />
                <span className="hidden md:inline">Saída</span>
            </button>
        </div>
      </div>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 p-6 rounded-2xl shadow-lg text-white transition-all duration-300">
            <div className="flex items-center gap-3 mb-4 opacity-80">
                <Wallet size={24} />
                <span className="font-medium">{stats.label}</span>
            </div>
            <div className="text-3xl font-bold">R$ {stats.balance.toFixed(2)}</div>
            <div className="mt-2 text-sm opacity-70">
                {selectedHistoryDate ? 'Fluxo líquido deste dia' : 'Valor acumulado em caixa'}
            </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
             <div className="flex items-center gap-3 mb-4 text-emerald-600">
                <ArrowUpCircle size={24} />
                <span className="font-medium">Entradas</span>
            </div>
            <div className="text-2xl font-bold text-gray-900">R$ {stats.income.toFixed(2)}</div>
            <div className="text-xs text-gray-400 mt-1">
                {viewMode === 'TODAY' ? 'Hoje' : selectedHistoryDate ? 'Neste dia' : 'Total acumulado'}
            </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
             <div className="flex items-center gap-3 mb-4 text-red-600">
                <ArrowDownCircle size={24} />
                <span className="font-medium">Saídas</span>
            </div>
            <div className="text-2xl font-bold text-gray-900">R$ {stats.expense.toFixed(2)}</div>
            <div className="text-xs text-gray-400 mt-1">
                {viewMode === 'TODAY' ? 'Hoje' : selectedHistoryDate ? 'Neste dia' : 'Total acumulado'}
            </div>
        </div>
      </div>

      {/* Container Principal */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden min-h-[400px]">
        <div className="px-6 py-4 border-b border-gray-100 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-2">
                {selectedHistoryDate ? (
                     <button 
                        onClick={() => setSelectedHistoryDate(null)}
                        className="flex items-center gap-2 text-indigo-600 hover:text-indigo-800 font-bold"
                     >
                         <ArrowLeft size={20} />
                         <span>Voltar para Histórico</span>
                     </button>
                ) : (
                    <>
                         <h3 className="font-bold text-gray-800">
                             {viewMode === 'TODAY' ? 'Movimentações de Hoje' : 'Histórico Diário'}
                         </h3>
                    </>
                )}
            </div>
            
            {/* View Toggles */}
            {!selectedHistoryDate && (
                <div className="flex bg-gray-100 p-1 rounded-lg">
                    <button 
                        onClick={() => setViewMode('TODAY')}
                        className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-2 ${viewMode === 'TODAY' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <Calendar size={14} />
                        Hoje
                    </button>
                    <button 
                        onClick={() => setViewMode('HISTORY')}
                        className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-2 ${viewMode === 'HISTORY' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <History size={14} />
                        Geral
                    </button>
                </div>
            )}
        </div>
        
        {/* Content Area */}
        <div className="max-h-[500px] overflow-y-auto">
            {displayedList}
        </div>
      </div>

      {/* Modal de Lançamento */}
      {isModalOpen && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200">
                  <div className={`px-6 py-4 border-b flex justify-between items-center ${activeType === TransactionType.INCOME ? 'bg-emerald-50 border-emerald-100' : 'bg-red-50 border-red-100'}`}>
                      <h3 className={`font-bold text-lg ${activeType === TransactionType.INCOME ? 'text-emerald-800' : 'text-red-800'}`}>
                          {activeType === TransactionType.INCOME ? 'Nova Entrada' : 'Nova Despesa'}
                      </h3>
                      <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                          <X size={20} />
                      </button>
                  </div>
                  
                  <form onSubmit={handleSave} className="p-6 space-y-4">
                      {activeType === TransactionType.EXPENSE && (
                          <div className="mb-4">
                              <input 
                                  type="file" 
                                  accept="image/*" 
                                  className="hidden" 
                                  ref={fileInputRef} 
                                  onChange={handleFileChange}
                              />
                              <button 
                                  type="button"
                                  onClick={handleScanClick}
                                  disabled={isScanning}
                                  className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-indigo-200 bg-indigo-50 text-indigo-700 rounded-xl hover:bg-indigo-100 transition-colors"
                              >
                                  {isScanning ? <Loader2 className="animate-spin" /> : <ScanLine />}
                                  {isScanning ? 'Lendo Boleto com IA...' : 'Ler Boleto / Conta com Câmera'}
                              </button>
                              <p className="text-xs text-center text-gray-400 mt-2">A IA preencherá os campos abaixo automaticamente.</p>
                          </div>
                      )}

                      <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Descrição</label>
                          <input 
                              required 
                              type="text" 
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                              placeholder={activeType === TransactionType.INCOME ? "Ex: Venda extra" : "Ex: Fornecedor de Bebidas"}
                              value={description}
                              onChange={e => setDescription(e.target.value)}
                          />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                          <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">Valor (R$)</label>
                              <input 
                                  required 
                                  type="number" 
                                  step="0.01" 
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                                  placeholder="0,00"
                                  value={amount}
                                  onChange={e => setAmount(e.target.value)}
                              />
                          </div>
                          <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">Data</label>
                              <div className="flex gap-2">
                                <input 
                                    required 
                                    type="date" 
                                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
                                    value={date}
                                    onChange={e => setDate(e.target.value)}
                                />
                                <button 
                                    type="button"
                                    onClick={handleSetYesterday}
                                    className="px-3 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm font-medium hover:bg-gray-200 flex items-center gap-1"
                                    title="Mudar para Ontem"
                                >
                                    <Clock size={14}/> Ontem
                                </button>
                              </div>
                          </div>
                      </div>
                      
                      {date !== new Date().toISOString().split('T')[0] && (
                          <div className="text-xs bg-orange-50 text-orange-700 p-2 rounded-lg flex items-center gap-2">
                              <History size={14} />
                              Lançamento retroativo. O saldo será ajustado.
                          </div>
                      )}

                      <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Categoria</label>
                          <select 
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                              value={category}
                              onChange={e => setCategory(e.target.value)}
                          >
                              {activeType === TransactionType.INCOME ? (
                                  <>
                                      <option value="Vendas">Vendas</option>
                                      <option value="Serviços">Serviços</option>
                                      <option value="Outros">Outros</option>
                                  </>
                              ) : (
                                  <>
                                      <option value="Fornecedores">Fornecedores</option>
                                      <option value="Contas">Contas (Luz/Água)</option>
                                      <option value="Aluguel">Aluguel</option>
                                      <option value="Salários">Salários</option>
                                      <option value="Manutenção">Manutenção</option>
                                      <option value="Diversos">Diversos</option>
                                  </>
                              )}
                          </select>
                      </div>

                      <button 
                          type="submit" 
                          className={`w-full py-3 text-white font-bold rounded-xl shadow-sm mt-2 ${activeType === TransactionType.INCOME ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'}`}
                      >
                          Confirmar Lançamento
                      </button>
                  </form>
              </div>
          </div>
      )}
    </div>
  );
};

// Sub-component for list rendering to keep code clean
const TransactionList = ({ transactions, onDelete, emptyMessage }: { transactions: Transaction[], onDelete: (id: string) => void, emptyMessage: string }) => {
    if (transactions.length === 0) {
        return (
            <div className="p-10 text-center text-gray-400 flex flex-col items-center">
                <FileText size={40} className="mb-2 opacity-20"/>
                <p>{emptyMessage}</p>
            </div>
        )
    }

    return (
        <div className="divide-y divide-gray-100">
            {transactions.map(t => (
                <div key={t.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors group">
                    <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${t.type === 'INCOME' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                            {t.type === 'INCOME' ? <ArrowUpCircle size={20} /> : <ArrowDownCircle size={20} />}
                        </div>
                        <div>
                            <div className="font-medium text-gray-900">{t.description}</div>
                            <div className="text-xs text-gray-500 flex gap-2">
                                <span>{new Date(t.date).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'})}</span>
                                <span>•</span>
                                <span className="bg-gray-100 px-1 rounded">{t.category || 'Geral'}</span>
                                {new Date(t.date).toDateString() !== new Date().toDateString() && (
                                    <span className="bg-orange-50 text-orange-600 px-1 rounded flex items-center gap-1">
                                        <History size={10} /> {new Date(t.date).toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'})}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className={`font-bold ${t.type === 'INCOME' ? 'text-emerald-600' : 'text-red-600'}`}>
                            {t.type === 'INCOME' ? '+' : '-'} R$ {t.amount.toFixed(2)}
                        </span>
                        <button 
                            onClick={() => onDelete(t.id)}
                            className="text-gray-300 hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100"
                            title="Excluir Lançamento"
                        >
                            <Trash2 size={16} />
                        </button>
                    </div>
                </div>
            ))}
        </div>
    )
}