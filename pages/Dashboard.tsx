import React, { useEffect, useState } from 'react';
import { storageService } from '../services/storageService';
import { DollarSign, ShoppingBag, TrendingUp, TrendingDown, AlertTriangle, Zap, ArrowDownCircle, ShoppingCart, Copy, CheckCircle2, AlertCircle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface DashboardProps {
  onNavigate: (tab: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const [stats, setStats] = useState<any>(null);
  const [recentTrans, setRecentTrans] = useState<any[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Initial Load
    refreshData();
    
    // Real-time subscription
    const unsubscribe = storageService.subscribe(() => {
        refreshData();
    });
    
    return () => unsubscribe();
  }, []);

  const refreshData = () => {
    setStats(storageService.getDailyStats());
    setRecentTrans(storageService.getTransactions().slice(0, 5));
  }

  const handleCopyReport = () => {
      if (!stats) return;
      
      const today = new Date().toLocaleDateString('pt-BR');
      const text = `📊 *Fechamento BMFlow - ${today}*\n\n` +
      `💰 *Saldo em Caixa:* R$ ${stats.balance.toFixed(2)}\n` +
      `✅ *Entradas:* R$ ${stats.income.toFixed(2)}\n` +
      `🔻 *Saídas:* R$ ${stats.expense.toFixed(2)}\n` +
      `🧾 *Transações:* ${stats.transactionCount}\n\n` +
      `_Gerado por BMFlow AI_`;

      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
  }

  if (!stats) return <div className="p-10 text-center text-gray-400">Carregando dados...</div>;

  const data = [
    { name: 'Entradas', value: stats.income },
    { name: 'Saídas', value: stats.expense },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <h2 className="text-2xl font-bold text-gray-800">Visão Geral do Dia</h2>
          <button 
            onClick={handleCopyReport}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${copied ? 'bg-green-100 text-green-700' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'}`}
          >
             {copied ? <CheckCircle2 size={18}/> : <Copy size={18}/>}
             {copied ? 'Relatório Copiado!' : 'Copiar Relatório Zap'}
          </button>
      </div>
      
      {/* Ações Rápidas (Quick Actions) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button 
            onClick={() => onNavigate('pos')}
            className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white p-4 rounded-xl shadow-md flex items-center gap-3 transition-transform active:scale-95"
          >
              <div className="bg-white/20 p-2 rounded-lg">
                  <Zap size={24} fill="currentColor" />
              </div>
              <div className="text-left">
                  <div className="font-bold text-lg">Nova Venda</div>
                  <div className="text-emerald-100 text-xs">Abrir PDV Rápido</div>
              </div>
          </button>

          <button 
            onClick={() => onNavigate('finance')}
            className="bg-white hover:bg-red-50 border border-gray-200 hover:border-red-200 text-gray-700 p-4 rounded-xl shadow-sm flex items-center gap-3 transition-colors"
          >
              <div className="bg-red-100 text-red-600 p-2 rounded-lg">
                  <ArrowDownCircle size={24} />
              </div>
              <div className="text-left">
                  <div className="font-bold text-lg">Lançar Despesa</div>
                  <div className="text-gray-400 text-xs">Registrar saída</div>
              </div>
          </button>

          <button 
            onClick={() => onNavigate('shopping')}
            className="bg-white hover:bg-indigo-50 border border-gray-200 hover:border-indigo-200 text-gray-700 p-4 rounded-xl shadow-sm flex items-center gap-3 transition-colors"
          >
              <div className="bg-indigo-100 text-indigo-600 p-2 rounded-lg">
                  <ShoppingCart size={24} />
              </div>
              <div className="text-left">
                  <div className="font-bold text-lg">Compras</div>
                  <div className="text-gray-400 text-xs">Ver lista ({stats.lowStockCount} alertas)</div>
              </div>
          </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-gray-500 text-sm">Saldo Atual</span>
            <DollarSign size={18} className="text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-gray-900">
            R$ {stats.balance.toFixed(2)}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-gray-500 text-sm">Vendas Hoje</span>
            <TrendingUp size={18} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-emerald-600">
            R$ {stats.income.toFixed(2)}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-gray-500 text-sm">Despesas</span>
            <TrendingDown size={18} className="text-red-500" />
          </div>
          <div className="text-2xl font-bold text-red-600">
            R$ {stats.expense.toFixed(2)}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-gray-500 text-sm">Transações</span>
            <ShoppingBag size={18} className="text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-gray-900">
            {stats.transactionCount}
          </div>
        </div>
      </div>
      
      {/* Low Stock Alert - Clickable */}
      {stats.lowStockCount > 0 && (
          <button 
            onClick={() => onNavigate('shopping')}
            className="w-full bg-orange-50 border border-orange-200 hover:bg-orange-100 transition-colors rounded-xl p-4 flex items-center justify-between text-orange-800 text-left group"
          >
              <div className="flex items-center gap-3">
                <AlertTriangle className="flex-shrink-0" />
                <div>
                    <span className="font-bold">Atenção ao Estoque:</span> {stats.lowStockCount} produtos com poucas unidades.
                </div>
              </div>
              <span className="text-sm font-bold underline opacity-0 group-hover:opacity-100 transition-opacity">Repor Agora</span>
          </button>
      )}

      {/* Chart Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h3 className="text-lg font-semibold mb-4">Fluxo de Caixa</h3>
            <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(value: number) => `R$ ${value.toFixed(2)}`} />
                <Bar dataKey="value" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                </BarChart>
            </ResponsiveContainer>
            </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
            <h3 className="text-lg font-semibold">Atividade Recente</h3>
            <button onClick={() => onNavigate('finance')} className="text-xs text-indigo-600 hover:underline">Ver tudo</button>
            </div>
            <div className="divide-y divide-gray-100">
            {recentTrans.length === 0 ? (
                <div className="p-6 text-center text-gray-500 flex flex-col items-center">
                    <AlertCircle size={32} className="mb-2 opacity-50" />
                    <p>Nenhuma movimentação hoje.</p>
                </div>
            ) : (
                recentTrans.map(trans => (
                <div key={trans.id} className="px-6 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors">
                <div>
                    <p className="font-medium text-gray-800 line-clamp-1">{trans.description}</p>
                    <p className="text-xs text-gray-500">{new Date(trans.date).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'})} • {trans.method || 'Dinheiro'}</p>
                </div>
                <span className={`font-semibold whitespace-nowrap pl-2 ${trans.type === 'INCOME' ? 'text-emerald-600' : 'text-red-600'}`}>
                    {trans.type === 'INCOME' ? '+' : '-'} R$ {trans.amount.toFixed(2)}
                </span>
                </div>
            )))}
            </div>
        </div>
      </div>
    </div>
  );
};