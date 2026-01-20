
import React, { useState, useEffect, useMemo } from 'react';
import { backendService } from './services/backendService';
import { authService } from './services/authService';
import { geminiService } from './services/geminiService';
import { Coin, View, Order, UserState, User } from './types';
import TradingChart from './components/TradingChart';
import OrderBook from './components/OrderBook';
import TradePanel from './components/TradePanel';
import MarketAnalysis from './components/MarketAnalysis';
import AdminPanel from './components/AdminPanel';
import AuthModal from './components/AuthModal';

const generateChartData = (basePrice: number) => {
  return Array.from({ length: 40 }).map((_, i) => ({
    time: `${i}:00`,
    price: basePrice + Math.random() * 500 - 250
  }));
};

const App: React.FC = () => {
  const [activeView, setActiveView] = useState<View>('trade');
  const [coins, setCoins] = useState<Coin[]>(backendService.getCoins());
  const [userState, setUserState] = useState<UserState>(backendService.getUserState());
  const [selectedCoin, setSelectedCoin] = useState<Coin>(coins[0]);
  const [chartData, setChartData] = useState(generateChartData(coins[0].price));
  
  const [currentUser, setCurrentUser] = useState<User | null>(authService.getActiveSession());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  const [txModal, setTxModal] = useState<{ isOpen: boolean, type: 'deposit' | 'withdraw' }>({ isOpen: false, type: 'deposit' });
  const [txAmount, setTxAmount] = useState('');

  const [aiStrategy, setAiStrategy] = useState<any[]>([]);
  const [loadingAi, setLoadingAi] = useState(false);

  const refreshData = () => {
    setCoins([...backendService.getCoins()]);
    const state = backendService.getUserState();
    setUserState(state);
    setCurrentUser(authService.getActiveSession());
  };

  useEffect(() => {
    const interval = setInterval(() => {
      coins.forEach(c => {
        const variation = (Math.random() - 0.5) * (c.price * 0.0005);
        backendService.updateCoinPrice(c.id, c.price + variation);
      });
      refreshData();
    }, 5000);
    return () => clearInterval(interval);
  }, [coins]);

  useEffect(() => {
    const updated = coins.find(c => c.id === selectedCoin.id);
    if (updated) setSelectedCoin(updated);
  }, [coins]);

  const currentCoinPrice = useMemo(() => {
    return selectedCoin.price;
  }, [selectedCoin]);

  const orderBookData = useMemo(() => {
    const generateOrders = (base: number, type: 'buy' | 'sell') => {
      return Array.from({ length: 12 }).map((_, i) => {
        const offset = (i + 1) * 2;
        const price = type === 'buy' ? base - offset : base + offset;
        const amount = Math.random() * 0.5;
        return { price, amount, total: price * amount, type } as Order;
      });
    };
    return {
      asks: generateOrders(currentCoinPrice, 'sell'),
      bids: generateOrders(currentCoinPrice, 'buy')
    };
  }, [currentCoinPrice]);

  const handleTx = () => {
    const amount = parseFloat(txAmount);
    if (isNaN(amount) || amount <= 0) return;

    if (!currentUser) {
      setAuthMode('login');
      setIsAuthModalOpen(true);
      return;
    }

    if (txModal.type === 'deposit') {
      backendService.deposit(amount);
    } else {
      if (!backendService.withdraw(amount)) {
        alert("Insufficient balance!");
        return;
      }
    }
    setTxAmount('');
    setTxModal({ ...txModal, isOpen: false });
    refreshData();
  };

  const handleTradeAction = () => {
    if (!currentUser) {
      setAuthMode('login');
      setIsAuthModalOpen(true);
      return false;
    }
    return true;
  };

  const fetchAiStrategy = async () => {
    setLoadingAi(true);
    const strategy = await geminiService.getTradingStrategy(userState.portfolio);
    setAiStrategy(strategy);
    setLoadingAi(false);
  };

  const handleLogout = () => {
    authService.logout();
    setCurrentUser(null);
    setUserState({ balanceUsdt: 0, portfolio: [], orders: [] });
    setActiveView('trade');
  };

  // --- Views ---

  const renderMarkets = () => (
    <div className="p-6 max-w-7xl mx-auto w-full animate-in fade-in slide-in-from-bottom-4">
      <h2 className="text-2xl font-bold mb-6">Market Overview</h2>
      <div className="bg-[#161a1e] border border-[#2b3139] rounded-lg overflow-hidden overflow-x-auto">
        <table className="w-full text-left min-w-[600px]">
          <thead className="bg-[#1e2329] text-slate-400 text-xs uppercase font-bold border-b border-[#2b3139]">
            <tr>
              <th className="p-4">Name</th>
              <th className="p-4">Price</th>
              <th className="p-4">24h Change</th>
              <th className="p-4">24h Volume</th>
              <th className="p-4">Market Cap</th>
              <th className="p-4">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2b3139]">
            {coins.map(coin => (
              <tr key={coin.id} className="hover:bg-slate-800/20 transition-colors">
                <td className="p-4 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center font-bold text-xs">{coin.symbol[0]}</div>
                  <div><p className="font-bold text-sm">{coin.name}</p><p className="text-[10px] text-slate-500">{coin.symbol}</p></div>
                </td>
                <td className="p-4 text-sm font-medium">${coin.price.toLocaleString()}</td>
                <td className={`p-4 text-sm font-bold ${coin.change24h >= 0 ? 'text-green-400' : 'text-red-400'}`}>{coin.change24h > 0 ? '+' : ''}{coin.change24h}%</td>
                <td className="p-4 text-sm text-slate-400">${(coin.volume24h / 1e9).toFixed(2)}B</td>
                <td className="p-4 text-sm text-slate-400">${(coin.marketCap / 1e9).toFixed(1)}B</td>
                <td className="p-4"><button onClick={() => { setSelectedCoin(coin); setActiveView('trade'); }} className="px-3 py-1 bg-yellow-500/10 text-yellow-500 border border-yellow-500/20 rounded hover:bg-yellow-500 hover:text-black text-xs transition-all">Trade</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderInsights = () => (
    <div className="p-6 max-w-4xl mx-auto w-full space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-3"><i className="fa-solid fa-wand-magic-sparkles text-yellow-500"></i> Nexus AI Insights</h2>
        <button onClick={fetchAiStrategy} className="px-4 py-2 bg-[#2b3139] rounded text-xs hover:bg-slate-700 flex items-center gap-2"><i className={`fa-solid fa-arrows-rotate ${loadingAi ? 'animate-spin' : ''}`}></i> Generate New Strategy</button>
      </div>
      <div className="grid grid-cols-1 gap-4">
        {loadingAi ? (
          <div className="bg-[#161a1e] border border-[#2b3139] p-10 rounded-lg flex flex-col items-center justify-center gap-4"><div className="w-12 h-12 border-4 border-yellow-500/30 border-t-yellow-500 rounded-full animate-spin"></div><p className="text-slate-400 animate-pulse">Analyzing market trends...</p></div>
        ) : (
          aiStrategy.length > 0 ? aiStrategy.map((item, i) => (
            <div key={i} className="bg-[#161a1e] border border-[#2b3139] p-6 rounded-lg group hover:border-yellow-500/30 transition-all"><h3 className="font-bold text-yellow-500 mb-2">{item.step}</h3><p className="text-sm text-slate-300 leading-relaxed">{item.reasoning}</p></div>
          )) : <div className="p-10 text-center text-slate-500 border border-dashed border-[#2b3139] rounded-lg">Click generate to see AI trading strategy for your current assets.</div>
        )}
      </div>
    </div>
  );

  const renderWallet = () => {
    const totalAssetValue = userState.portfolio.reduce((sum, p) => sum + (p.balance * (coins.find(c => c.symbol === p.symbol)?.price || (p.symbol === 'USDT' ? 1 : 0))), 0);
    const totalBalance = totalAssetValue;
    return (
      <div className="p-6 max-w-7xl mx-auto w-full grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-4 space-y-6">
          <div className="bg-[#161a1e] border border-[#2b3139] p-6 rounded-xl">
            <p className="text-xs text-slate-500 uppercase font-bold mb-2 tracking-widest">Net Worth</p>
            <h2 className="text-4xl font-black text-white">${totalBalance.toLocaleString(undefined, { maximumFractionDigits: 2 })}</h2>
            <div className="mt-6 flex gap-2">
              <button onClick={() => setTxModal({ isOpen: true, type: 'deposit' })} className="flex-1 bg-yellow-500 hover:bg-yellow-600 text-black py-2.5 rounded-lg font-bold text-sm transition-all">Deposit</button>
              <button onClick={() => setTxModal({ isOpen: true, type: 'withdraw' })} className="flex-1 bg-[#2b3139] hover:bg-slate-700 py-2.5 rounded-lg font-bold text-sm transition-all">Withdraw</button>
            </div>
          </div>
          <div className="bg-[#161a1e] border border-[#2b3139] p-6 rounded-xl">
            <h3 className="font-bold mb-4 flex items-center gap-2"><i className="fa-solid fa-chart-pie text-yellow-500"></i> Distribution</h3>
            <div className="space-y-4">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Total Assets</span>
                <span className="font-bold">${totalAssetValue.toLocaleString()}</span>
              </div>
              <div className="w-full bg-[#2b3139] h-2 rounded-full overflow-hidden flex">
                <div className="bg-yellow-500 h-full" style={{ width: '100%' }}></div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-span-12 lg:col-span-8 space-y-6">
          <div className="bg-[#161a1e] border border-[#2b3139] rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[#2b3139] bg-[#1e2329] font-bold text-sm">Crypto Assets</div>
            <table className="w-full text-left text-sm">
              <thead className="text-slate-500 text-[10px] uppercase border-b border-[#2b3139]"><tr><th className="p-4">Coin</th><th className="p-4">Balance</th><th className="p-4">Value</th><th className="p-4 text-right">Actions</th></tr></thead>
              <tbody>
                {userState.portfolio.map(asset => (
                  <tr key={asset.symbol} className="hover:bg-slate-800/10 border-b border-[#2b3139]/30">
                    <td className="p-4 font-bold">{asset.symbol}</td><td className="p-4">{asset.balance.toLocaleString()}</td>
                    <td className="p-4 text-green-400">${(asset.balance * (coins.find(c => c.symbol === asset.symbol)?.price || (asset.symbol === 'USDT' ? 1 : 0))).toLocaleString()}</td>
                    <td className="p-4 text-right">{asset.symbol !== 'USDT' ? <button onClick={() => { setSelectedCoin(coins.find(c => c.symbol === asset.symbol) || coins[0]); setActiveView('trade'); }} className="text-yellow-500 hover:underline">Trade</button> : <span className="text-slate-500 text-xs">Cash</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderProfile = () => (
    <div className="p-6 max-w-4xl mx-auto w-full space-y-6 animate-in slide-in-from-bottom-2">
      <div className="bg-[#161a1e] border border-[#2b3139] p-8 rounded-2xl flex flex-col md:flex-row items-center gap-6">
        <div className="w-24 h-24 rounded-full bg-yellow-500 flex items-center justify-center text-4xl font-black text-black shadow-lg">
          {currentUser?.name[0] || '?'}
        </div>
        <div className="flex-1 text-center md:text-left">
          <h2 className="text-3xl font-bold">{currentUser?.name || 'Guest User'}</h2>
          <p className="text-slate-500 text-lg">{currentUser?.email || 'Not logged in'}</p>
          <div className="mt-4 flex flex-wrap justify-center md:justify-start gap-2">
            <span className="px-3 py-1 bg-green-500/10 text-green-400 text-xs rounded-full border border-green-500/20 font-bold uppercase">Verified Identity</span>
            <span className="px-3 py-1 bg-yellow-500/10 text-yellow-500 text-xs rounded-full border border-yellow-500/20 font-bold uppercase">VIP Tier 1</span>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#161a1e] border border-[#2b3139] p-6 rounded-xl space-y-4">
          <h3 className="font-bold text-lg flex items-center gap-2"><i className="fa-solid fa-shield-halved text-yellow-500"></i> Security Center</h3>
          <div className="flex justify-between items-center py-3 border-b border-[#2b3139]"><span className="text-sm text-slate-400">Two-Factor Authentication</span><span className="text-green-400 text-xs font-bold bg-green-500/10 px-2 py-1 rounded">ACTIVE</span></div>
          <div className="flex justify-between items-center py-3 border-b border-[#2b3139]"><span className="text-sm text-slate-400">Account Safety Level</span><span className="text-yellow-500 text-xs font-bold">HIGH</span></div>
        </div>
        <div className="bg-[#161a1e] border border-[#2b3139] p-6 rounded-xl space-y-4">
          <h3 className="font-bold text-lg flex items-center gap-2"><i className="fa-solid fa-clock-rotate-left text-yellow-500"></i> Stats Summary</h3>
          <div className="flex justify-between items-center py-3 border-b border-[#2b3139]"><span className="text-sm text-slate-400">Total Transactions</span><span className="text-white text-xs font-bold">{userState.orders.length}</span></div>
          <div className="flex justify-between items-center py-3 border-b border-[#2b3139]"><span className="text-sm text-slate-400">Favorite Market</span><span className="text-white text-xs font-bold">BTC/USDT</span></div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} onSuccess={refreshData} initialMode={authMode} />
      
      {/* Transaction Modal */}
      {txModal.isOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <div className="bg-[#1e2329] w-full max-w-sm rounded-2xl border border-[#2b3139] shadow-2xl overflow-hidden scale-in-center">
            <div className="p-6 border-b border-[#2b3139] flex justify-between items-center">
              <h3 className="font-bold text-xl capitalize">{txModal.type} Funds</h3>
              <button onClick={() => setTxModal({ ...txModal, isOpen: false })} className="hover:text-red-400 transition-colors"><i className="fa-solid fa-xmark text-lg"></i></button>
            </div>
            <div className="p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-xs text-slate-500 font-bold uppercase tracking-widest">Amount to {txModal.type} (USDT)</label>
                <div className="relative">
                   <input type="number" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} className="w-full bg-[#0b0e11] p-4 rounded-xl outline-none border border-transparent focus:border-yellow-500 text-lg font-bold" placeholder="0.00" autoFocus />
                   <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 font-bold">USDT</span>
                </div>
              </div>
              <button onClick={handleTx} className="w-full py-4 bg-yellow-500 hover:bg-yellow-600 text-black font-black rounded-xl text-lg shadow-lg active:scale-[0.98] transition-all">{txModal.type === 'deposit' ? 'Confirm Deposit' : 'Confirm Withdrawal'}</button>
            </div>
          </div>
        </div>
      )}

      <header className="h-16 border-b border-[#2b3139] flex items-center justify-between px-6 bg-[#0b0e11] shrink-0 z-50">
        <div className="flex items-center gap-10">
          <div className="flex items-center gap-2 cursor-pointer group" onClick={() => setActiveView('trade')}>
            <div className="w-9 h-9 bg-yellow-500 rounded-lg flex items-center justify-center transform group-hover:rotate-12 transition-transform">
              <i className="fa-solid fa-cube text-black font-bold text-xl"></i>
            </div>
            <span className="text-2xl font-black text-white tracking-tighter">NEXUS<span className="text-yellow-500">.</span></span>
          </div>
          <nav className="hidden lg:flex items-center gap-8">
            <button onClick={() => setActiveView('markets')} className={`text-sm font-bold tracking-wide transition-all ${activeView === 'markets' ? 'text-yellow-500' : 'text-slate-400 hover:text-white'}`}>MARKETS</button>
            <button onClick={() => setActiveView('trade')} className={`text-sm font-bold tracking-wide transition-all ${activeView === 'trade' ? 'text-yellow-500' : 'text-slate-400 hover:text-white'}`}>TRADE</button>
            <button onClick={() => setActiveView('ai-insights')} className={`text-sm font-bold tracking-wide transition-all ${activeView === 'ai-insights' ? 'text-yellow-500' : 'text-slate-400 hover:text-white'}`}>AI INSIGHTS</button>
            <button onClick={() => setActiveView('wallet')} className={`text-sm font-bold tracking-wide transition-all ${activeView === 'wallet' ? 'text-yellow-500' : 'text-slate-400 hover:text-white'}`}>WALLET</button>
          </nav>
        </div>
        
        <div className="flex items-center gap-4">
          {currentUser ? (
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex flex-col items-end border-r border-[#2b3139] pr-4">
                <span className="text-[9px] text-slate-500 uppercase font-black tracking-widest">Available Balance</span>
                <span className="text-sm font-black text-green-400">${userState.balanceUsdt.toLocaleString()} USDT</span>
              </div>
              <div className="relative group">
                <div onClick={() => setActiveView('profile')} className="w-10 h-10 rounded-xl bg-yellow-500 flex items-center justify-center text-black font-black text-lg cursor-pointer hover:shadow-[0_0_15px_rgba(234,179,8,0.3)] transition-all">
                  {currentUser.name[0]}
                </div>
                <div className="absolute right-0 top-12 w-56 bg-[#1e2329] border border-[#2b3139] rounded-xl shadow-2xl opacity-0 group-hover:opacity-100 transition-all p-2 invisible group-hover:visible z-[100] translate-y-2 group-hover:translate-y-0">
                   <div className="px-3 py-2 border-b border-[#2b3139] mb-1">
                      <p className="text-xs font-bold text-white truncate">{currentUser.name}</p>
                      <p className="text-[10px] text-slate-500 truncate">{currentUser.email}</p>
                   </div>
                   <button onClick={() => setActiveView('profile')} className="w-full text-left p-3 hover:bg-slate-800 rounded-lg text-xs flex items-center gap-3 transition-colors"><i className="fa-solid fa-user-circle text-yellow-500"></i> View Profile</button>
                   <button onClick={() => setActiveView('wallet')} className="w-full text-left p-3 hover:bg-slate-800 rounded-lg text-xs flex items-center gap-3 transition-colors"><i className="fa-solid fa-wallet text-yellow-500"></i> My Assets</button>
                   <button onClick={() => setActiveView('admin')} className="w-full text-left p-3 hover:bg-slate-800 rounded-lg text-xs flex items-center gap-3 transition-colors text-slate-400"><i className="fa-solid fa-terminal"></i> Debug Console</button>
                   <div className="h-px bg-[#2b3139] my-1"></div>
                   <button onClick={handleLogout} className="w-full text-left p-3 hover:bg-red-500/10 text-red-400 rounded-lg text-xs flex items-center gap-3 transition-colors font-bold"><i className="fa-solid fa-sign-out-alt"></i> Log Out</button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <button onClick={() => { setAuthMode('login'); setIsAuthModalOpen(true); }} className="px-6 py-2 bg-[#2b3139] hover:bg-slate-700 rounded-lg text-sm font-bold transition-all border border-transparent hover:border-slate-500">Log In</button>
              <button onClick={() => { setAuthMode('register'); setIsAuthModalOpen(true); }} className="px-6 py-2 bg-yellow-500 hover:bg-yellow-600 text-black rounded-lg text-sm font-black shadow-lg transition-all active:scale-95">Sign Up</button>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 overflow-hidden flex bg-[#0b0e11] relative">
        {activeView === 'admin' && <AdminPanel />}
        {activeView === 'markets' && renderMarkets()}
        {activeView === 'ai-insights' && renderInsights()}
        {activeView === 'wallet' && renderWallet()}
        {activeView === 'profile' && renderProfile()}
        {activeView === 'trade' && (
          <>
            <aside className="w-72 border-r border-[#2b3139] flex flex-col shrink-0 bg-[#0b0e11] hidden md:flex">
              <div className="p-4 border-b border-[#2b3139]">
                <div className="relative">
                  <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-600 text-xs"></i>
                  <input type="text" placeholder="Search markets..." className="w-full bg-[#1e2329] rounded-lg py-2.5 pl-9 pr-4 text-xs outline-none focus:ring-1 focus:ring-yellow-500 border border-transparent" />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto">
                {coins.map(coin => (
                  <div key={coin.id} onClick={() => { setSelectedCoin(coin); setChartData(generateChartData(coin.price)); }} className={`p-4 cursor-pointer border-b border-[#2b3139]/30 flex justify-between hover:bg-[#1e2329] transition-all ${selectedCoin.id === coin.id ? 'bg-[#1e2329] border-l-4 border-l-yellow-500' : ''}`}>
                    <div className="flex flex-col"><span className="text-xs font-black">{coin.symbol}/USDT</span><span className="text-[10px] text-slate-500 uppercase">{coin.name}</span></div>
                    <div className="text-right"><span className={`text-xs block font-bold ${coin.change24h >= 0 ? 'text-green-400' : 'text-red-400'}`}>{coin.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span><span className={`text-[10px] ${coin.change24h >= 0 ? 'text-green-400' : 'text-red-400'}`}>{coin.change24h > 0 ? '+' : ''}{coin.change24h}%</span></div>
                  </div>
                ))}
              </div>
            </aside>
            <div className="flex-1 flex flex-col overflow-y-auto p-4 gap-4 bg-[#080a0c]">
              <div className="grid grid-cols-12 gap-4">
                <div className="col-span-12 lg:col-span-9 flex flex-col gap-4">
                  <div className="bg-[#161a1e] border border-[#2b3139] rounded-xl p-4 flex flex-wrap gap-8 items-center shadow-md">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-yellow-500 font-black text-xs border border-slate-700">{selectedCoin.symbol[0]}</div>
                      <h2 className="text-lg font-black">{selectedCoin.symbol}/USDT</h2>
                    </div>
                    <div className="flex flex-col"><span className="text-[9px] text-slate-500 uppercase font-black">Price</span><span className="text-lg font-black text-green-400">${currentCoinPrice.toLocaleString()}</span></div>
                    <div className="flex flex-col"><span className="text-[9px] text-slate-500 uppercase font-black">24h High</span><span className="text-sm font-bold">${(currentCoinPrice * 1.02).toLocaleString()}</span></div>
                    <div className="flex flex-col"><span className="text-[9px] text-slate-500 uppercase font-black">24h Vol</span><span className="text-sm font-bold text-slate-300">${(selectedCoin.volume24h / 1e6).toFixed(1)}M</span></div>
                  </div>
                  <TradingChart data={chartData} symbol={selectedCoin.symbol} />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="h-[450px]"><OrderBook asks={orderBookData.asks} bids={orderBookData.bids} currentPrice={currentCoinPrice} /></div>
                    <div className="h-[450px]">
                      <TradePanel 
                        symbol={selectedCoin.symbol} 
                        price={currentCoinPrice} 
                        onTradeSuccess={refreshData} 
                        onPreCheck={handleTradeAction}
                      />
                    </div>
                  </div>
                </div>
                <div className="col-span-12 lg:col-span-3 space-y-4">
                   <MarketAnalysis selectedCoin={selectedCoin} />
                   <div className="bg-[#161a1e] border border-[#2b3139] rounded-xl p-5">
                      <h3 className="text-xs font-black text-slate-500 uppercase mb-4 tracking-widest border-b border-[#2b3139] pb-2">Top Gainers</h3>
                      <div className="space-y-4">
                        {coins.slice(0, 5).sort((a,b) => b.change24h - a.change24h).map(c => (
                          <div key={c.id} className="flex justify-between items-center text-sm">
                            <span className="font-bold">{c.symbol}</span>
                            <span className="text-green-400 font-bold">+{c.change24h}%</span>
                          </div>
                        ))}
                      </div>
                   </div>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      <footer className="h-10 border-t border-[#2b3139] bg-[#0b0e11] px-6 flex items-center justify-between text-[10px] text-slate-600 font-bold shrink-0">
        <div className="flex gap-6 items-center">
          <span className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span> GLOBAL SYSTEMS OPERATIONAL</span>
          <span className="hidden sm:inline">SERVER LATENCY: 12ms</span>
          <span className="hidden sm:inline">VIEW: {activeView.toUpperCase()}</span>
        </div>
        <div className="flex gap-4">
          <span className="hover:text-yellow-500 cursor-pointer transition-colors">SECURITY AUDIT 2024</span>
          <span>&copy; NEXUS EXCHANGE PRO v2.1.0</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
