
import { Order, UserState, Coin, PortfolioAsset, User } from '../types';
import { INITIAL_COINS } from '../constants';
import { authService } from './authService';

const COINS_KEY = 'nexus_coins_state';

class BackendService {
  private coins: Coin[];

  constructor() {
    const savedCoins = localStorage.getItem(COINS_KEY);
    this.coins = savedCoins ? JSON.parse(savedCoins) : INITIAL_COINS;
  }

  private saveCoins() {
    localStorage.setItem(COINS_KEY, JSON.stringify(this.coins));
  }

  getCoins(): Coin[] {
    return this.coins;
  }

  updateCoinPrice(id: string, newPrice: number) {
    const coin = this.coins.find(c => c.id === id);
    if (coin) {
      const oldPrice = coin.price;
      coin.price = newPrice;
      coin.change24h = parseFloat(((newPrice - oldPrice) / oldPrice * 100).toFixed(2));
      this.saveCoins();
    }
  }

  getUserState(): UserState {
    const user = authService.getActiveSession();
    if (user) {
      return {
        balanceUsdt: user.balanceUsdt,
        portfolio: user.portfolio,
        orders: user.orders
      };
    }
    // Fallback for guest
    return { balanceUsdt: 0, portfolio: [], orders: [] };
  }

  deposit(amount: number): boolean {
    const user = authService.getActiveSession();
    if (!user || amount <= 0) return false;

    user.balanceUsdt += amount;
    
    // Update USDT in portfolio too
    let usdtAsset = user.portfolio.find(p => p.symbol === 'USDT');
    if (usdtAsset) usdtAsset.balance += amount;
    else user.portfolio.push({ symbol: 'USDT', name: 'Tether', balance: amount, valueUsd: amount });

    const order: Order = {
      id: 'dep-' + Date.now(),
      price: 1,
      amount,
      total: amount,
      type: 'deposit',
      symbol: 'USDT',
      timestamp: Date.now()
    };
    
    user.orders.unshift(order);
    authService.updateUser(user);
    return true;
  }

  withdraw(amount: number): boolean {
    const user = authService.getActiveSession();
    if (!user || amount <= 0 || user.balanceUsdt < amount) return false;

    user.balanceUsdt -= amount;
    let usdtAsset = user.portfolio.find(p => p.symbol === 'USDT');
    if (usdtAsset) usdtAsset.balance -= amount;

    const order: Order = {
      id: 'wd-' + Date.now(),
      price: 1,
      amount,
      total: amount,
      type: 'withdraw',
      symbol: 'USDT',
      timestamp: Date.now()
    };
    
    user.orders.unshift(order);
    authService.updateUser(user);
    return true;
  }

  executeTrade(type: 'buy' | 'sell', symbol: string, amount: number, price: number): boolean {
    const user = authService.getActiveSession();
    if (!user) return false;

    const total = amount * price;

    if (type === 'buy') {
      if (user.balanceUsdt < total) return false;
      user.balanceUsdt -= total;
      
      // Update USDT asset
      let usdtAsset = user.portfolio.find(p => p.symbol === 'USDT');
      if (usdtAsset) usdtAsset.balance -= total;

      // Update target asset
      let asset = user.portfolio.find(p => p.symbol === symbol);
      if (!asset) {
        asset = { symbol, name: symbol, balance: 0, valueUsd: 0 };
        user.portfolio.push(asset);
      }
      asset.balance += amount;
    } else {
      let asset = user.portfolio.find(p => p.symbol === symbol);
      if (!asset || asset.balance < amount) return false;
      
      user.balanceUsdt += total;
      asset.balance -= amount;

      // Update USDT asset
      let usdtAsset = user.portfolio.find(p => p.symbol === 'USDT');
      if (usdtAsset) usdtAsset.balance += total;
    }

    const order: Order = {
      id: 'trade-' + Date.now(),
      price,
      amount,
      total,
      type,
      symbol,
      timestamp: Date.now()
    };

    user.orders.unshift(order);
    authService.updateUser(user);
    return true;
  }

  getGlobalStats() {
    const user = authService.getActiveSession();
    const orders = user ? user.orders : [];
    return {
      totalVolume: orders.reduce((sum, o) => sum + (o.type === 'buy' || o.type === 'sell' ? o.total : 0), 0),
      orderCount: orders.length,
      userCount: 1, // Simulated
      systemLiquidity: user ? (user.balanceUsdt + user.portfolio.reduce((sum, p) => sum + (p.balance * (this.coins.find(c => c.symbol === p.symbol)?.price || 0)), 0)) : 0
    };
  }
}

export const backendService = new BackendService();
