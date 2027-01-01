export type StockHolding = {
  security: string;
  quantity: number;
  clearedBalance: number;
  availableBalance: number;
  unsettledBuy: number;
  unsettledSell: number;
  holdingPctQty: number;
  avgPrice: number;
  besPrice: number;
  totalCost: number;
  tradedPrice: number;
  marketValue: number;
  holdingPctValue: number;
  salesCommission: number;
  salesProceeds: number;
  unrealizedGainLoss: number;
  unrealizedGainLossPct: number;
  unrealizedTodayGainLoss: number;
};

export type StockSnapshot = {
  id: string;
  financialYear: string; // e.g. "2026/2027"
  month: string; // e.g. "Nov"
  startDate?: string;
  endDate?: string;
  totalCost: number;
  portfolioValue: number;
  cashAvailable?: number;
  moneyOut: number;
  holdings: StockHolding[];
};

export type StockDividend = {
  id: string;
  security: string;
  amount: number;
  financialYear: string;
  month: string;
};

export type StockTransaction = {
  id: string;
  code: string;
  date: string;
  type: "BUY" | "SELL";
  quantity: number;
  price: number;
  totalCost: number;
};

export type StockRealizedGain = {
  id: string;
  stock: string;
  buyDate: string;
  buyAmount: number;
  buyQuantity: number;
  sellDate: string;
  sellAmount: number;
  sellQuantity: number;
};

export type StockDividendGain = {
  id: string;
  stock: string;
  dividendReceivedDate: string;
  dividendAmount: number;
  totalAmount: number;
};

export type StockDailyPoint = {
  date: string; // "YYYY-MM-DD"
  portfolio_value: number;
};

export type StockCapitalTransaction = {
  id: string;
  date: string; // "YYYY-MM-DD"
  type: "BUY" | "SELL";
  amount: number;
  notes?: string;
};

export type StockMonthlyMetric = {
  id: string;
  period: string; // "Before" or "YYYY/MM" e.g. "2025/10"
  invested?: number | null;
  totalValue?: number | null;
  realizedGain?: number | null;
  realizedGainPct?: number | null;
  payOut?: number | null;
  dividend?: number | null;
};

export type StocksDBState = {
  snapshots: StockSnapshot[];
  dividends: StockDividend[];
  transactions?: StockTransaction[];
  realizedGains?: StockRealizedGain[];
  dividendGains?: StockDividendGain[];
  dailyPoints?: StockDailyPoint[];
  monthlyDailyInputs?: Record<string, string>;
  capitalTransactions?: StockCapitalTransaction[];
  monthlyBaseCosts?: Record<string, number>;
  monthlyMetrics?: StockMonthlyMetric[];
};

export type DataSourceMode = "live" | "demo";

export type VehicleLoanSettlement = {
  settleDate: string;
  settleAmount: number;
};

export type VehicleLoan = {
  id: string;
  name: string;
  amount: number;
  interestRate: number;
  duration: number; // months
  monthlyPayment: number;
  dateOfLoan: string; // "YYYY-MM-DD" or ISO date string
  settled?: VehicleLoanSettlement | null;
};

export type OverdraftTransaction = {
  id: string;
  date: string; // "YYYY-MM-DD" or ISO date string
  amount: number;
  note?: string;
  description?: string;
};

export type OverdraftLoan = {
  id: string;
  name: string;
  overdraftLimit: number;
  startDate: string;
  drawdowns: OverdraftTransaction[];
  settlements: OverdraftTransaction[];
  interestAccruals?: OverdraftTransaction[];
};

export type LoansDBState = {
  vehicleLoans: VehicleLoan[];
  overdraftLoans: OverdraftLoan[];
  creditCardLoans: VehicleLoan[];
};
