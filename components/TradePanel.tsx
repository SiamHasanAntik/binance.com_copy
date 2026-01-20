
import React, { useState } from 'react';
import { backendService } from '../services/backendService';

interface TradePanelProps {
  symbol: string;
  price: number;
  onTradeSuccess?: () => void;
  onPreCheck?: () => boolean;
}

const TradePanel: React.FC<TradePanelProps> = ({ symbol, price, onTradeSuccess, onPreCheck }) => {
  const [activeTab, setActiveTab] = useState<'buy' | 'sell'>('buy');
  const [amount, setAmount] = useState<string>('');
  const [status, setStatus] = useState<{message: string, type: 'success' | 'error'} | null>(null);
  
  const userState = backendService.getUserState();
  const total = parseFloat(amount || '0') * price;

  const handleTrade = () => {
    // If pre-check fails (not logged in), don't proceed
    if (onPreCheck && !onPreCheck()) return;

    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) return;

    const success = backendService.executeTrade(activeTab, symbol, numAmount, price);
    
    if (success) {
      setStatus({ message: `Successfully ${activeTab === 'buy' ? 'bought' : 'sold'} ${numAmount} ${symbol}`, type: 'success' });
      setAmount('');
      if (onTradeSuccess) onTradeSuccess();
    } else {
      setStatus({ message: 'Insufficient USDT or Asset balance', type: 'error' });
    }

    setTimeout(() => setStatus(null), 3000);
  };

  const handlePercent = (p: number) => {
    if (onPreCheck && !onPreCheck()) return;
    
    let targetAmount = 0;
    if (activeTab === 'buy') {
      const available = userState.balanceUsdt;
      targetAmount = (available * (p / 100)) / price;
    } else {
      const available = userState.portfolio.find(item => item.symbol === symbol)?.balance || 0;
      targetAmount = available * (p / 100);
    }
    setAmount(targetAmount.toFixed(4));
  };

  return (
    <div className="bg-[#161a1e] border border-[#2b3139] rounded-xl p-5 flex flex-col h-full relative shadow-lg">
      <div className="flex gap-2 mb-6">
        <button 
          onClick={() => setActiveTab('buy')}
          className={`flex-1 py-3 rounded-lg font-black uppercase tracking-widest transition-all ${activeTab === 'buy' ? 'bg-green-500 text-white shadow-[0_0_15px_rgba(34,197,94,0.2)]' : 'bg-[#2b3139] text-slate-500 hover:text-slate-300'}`}
        >
          Buy
        </button>
        <button 
          onClick={() => setActiveTab('sell')}
          className={`flex-1 py-3 rounded-lg font-black uppercase tracking-widest transition-all ${activeTab === 'sell' ? 'bg-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.2)]' : 'bg-[#2b3139] text-slate-500 hover:text-slate-300'}`}
        >
          Sell
        </button>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between text-[11px] text-slate-500 font-bold uppercase tracking-wider">
          <span>Available</span>
          <span className="text-slate-200">
            {activeTab === 'buy' 
              ? `${userState.balanceUsdt.toLocaleString()} USDT` 
              : `${(userState.portfolio.find(p => p.symbol === symbol)?.balance || 0).toFixed(4)} ${symbol}`
            }
          </span>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Price</label>
          <div className="flex items-center bg-[#0b0e11] rounded-lg px-4 py-3 border border-transparent focus-within:border-yellow-500/50">
            <input 
              type="text" 
              value={price.toFixed(2)} 
              readOnly
              className="bg-transparent w-full text-sm outline-none font-black" 
            />
            <span className="text-xs text-slate-500 font-bold ml-2">USDT</span>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Amount</label>
          <div className="flex items-center bg-[#0b0e11] rounded-lg px-4 py-3 border border-transparent focus-within:border-yellow-500">
            <input 
              type="number" 
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="bg-transparent w-full text-sm outline-none font-black text-white" 
            />
            <span className="text-xs text-slate-500 font-bold ml-2">{symbol}</span>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {[25, 50, 75, 100].map(p => (
            <button key={p} onClick={() => handlePercent(p)} className="bg-[#2b3139] py-1.5 text-[10px] rounded-md hover:bg-slate-600 font-bold text-slate-400 hover:text-white transition-colors border border-[#363a45]">{p}%</button>
          ))}
        </div>

        <div className="pt-2">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block mb-1">Estimated Total</label>
          <div className="flex items-center bg-[#2b3139]/30 rounded-lg px-4 py-3 border border-dashed border-[#2b3139]">
            <input 
              type="text" 
              value={total.toFixed(2)} 
              readOnly 
              className="bg-transparent w-full text-sm outline-none font-bold text-slate-400" 
            />
            <span className="text-xs text-slate-500 font-bold ml-2">USDT</span>
          </div>
        </div>

        {status && (
          <div className={`text-[11px] font-bold text-center p-3 rounded-lg animate-in fade-in zoom-in-95 ${status.type === 'success' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
            <i className={`fa-solid ${status.type === 'success' ? 'fa-circle-check' : 'fa-triangle-exclamation'} mr-2`}></i>
            {status.message}
          </div>
        )}

        <button 
          onClick={handleTrade}
          className={`w-full py-4 mt-2 rounded-xl font-black text-lg uppercase tracking-tighter transition-all active:scale-95 shadow-xl ${activeTab === 'buy' ? 'bg-green-500 hover:bg-green-600 text-white' : 'bg-red-500 hover:bg-red-600 text-white'}`}
        >
          {activeTab === 'buy' ? 'Buy' : 'Sell'} {symbol}
        </button>
      </div>
    </div>
  );
};

export default TradePanel;
