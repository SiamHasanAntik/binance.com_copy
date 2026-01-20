
export interface Coin {
  id: string;
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  volume24h: number;
  marketCap: number;
  sparkline: number[];
}

export interface User {
  id: string;
  email: string;
  name: string;
  balanceUsdt: number;
  portfolio: PortfolioAsset[];
  orders: Order[];
}

export interface Order {
  id: string;
  price: number;
  amount: number;
  total: number;
  type: 'buy' | 'sell' | 'deposit' | 'withdraw';
  symbol: string;
  timestamp: number;
}

export type View = 'dashboard' | 'trade' | 'markets' | 'wallet' | 'ai-insights' | 'admin' | 'profile';

export interface PortfolioAsset {
  symbol: string;
  name: string;
  balance: number;
  valueUsd: number;
}

export interface UserState {
  balanceUsdt: number;
  portfolio: PortfolioAsset[];
  orders: Order[];
}
