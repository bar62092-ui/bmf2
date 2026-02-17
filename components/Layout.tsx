import React from 'react';
import { 
  LayoutDashboard, 
  ShoppingBasket, 
  Beer, 
  DollarSign, 
  Sparkles,
  ShoppingCart,
  Menu,
  X
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const NavItem = ({ id, label, icon: Icon, active, onClick }: any) => (
  <button
    onClick={() => onClick(id)}
    className={`flex flex-col items-center justify-center w-full py-2 transition-colors ${
      active 
        ? 'text-indigo-600 bg-indigo-50 border-t-2 border-indigo-600' 
        : 'text-gray-400 hover:text-gray-700 hover:bg-gray-50'
    }`}
  >
    <Icon size={22} className="mb-1" />
    <span className="text-[10px] font-medium">{label}</span>
  </button>
);

export const Layout: React.FC<LayoutProps> = ({ children, activeTab, onTabChange }) => {
  return (
    <div className="flex flex-col h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm z-10 px-4 py-3 flex justify-between items-center">
        <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
                <Beer className="text-white" size={20} />
            </div>
            <h1 className="text-xl font-bold text-gray-800">BMFlow AI</h1>
        </div>
        <div className="text-sm text-gray-500">
             {/* Info area - maybe date or user */}
             {new Date().toLocaleDateString('pt-BR')}
        </div>
      </header>

      {/* Main Content Area - Scrollable */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden pb-20">
        <div className="container mx-auto max-w-5xl p-4">
          {children}
        </div>
      </main>

      {/* Bottom Navigation (Mobile First) */}
      <nav className="fixed bottom-0 w-full bg-white border-t border-gray-200 shadow-lg z-20 pb-safe">
        <div className="flex justify-between items-stretch h-16 max-w-5xl mx-auto px-1">
          <NavItem 
            id="dashboard" 
            label="Início" 
            icon={LayoutDashboard} 
            active={activeTab === 'dashboard'} 
            onClick={onTabChange} 
          />
          <NavItem 
            id="pos" 
            label="Comandas" 
            icon={ShoppingBasket} 
            active={activeTab === 'pos'} 
            onClick={onTabChange} 
          />
          <NavItem 
            id="shopping" 
            label="Compras" 
            icon={ShoppingCart} 
            active={activeTab === 'shopping'} 
            onClick={onTabChange} 
          />
          <NavItem 
            id="inventory" 
            label="Estoque" 
            icon={Beer} 
            active={activeTab === 'inventory'} 
            onClick={onTabChange} 
          />
          <NavItem 
            id="finance" 
            label="Finanças" 
            icon={DollarSign} 
            active={activeTab === 'finance'} 
            onClick={onTabChange} 
          />
          <NavItem 
            id="ai" 
            label="AI" 
            icon={Sparkles} 
            active={activeTab === 'ai'} 
            onClick={onTabChange} 
          />
        </div>
      </nav>
    </div>
  );
};