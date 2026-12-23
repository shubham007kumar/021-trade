export const STOCK_SYMBOLS = [
  "RELIANCE",
  "TCS",
  "INFY",
  "HDFCBANK",
  "ICICIBANK",
  "SBIN",
  "ITC",
  "LT",
  "BHARTIARTL",
  "AXISBANK",
] as const;

export type SymbolCode = (typeof STOCK_SYMBOLS)[number];

export interface StockMeta {
  symbol: SymbolCode;
  name: string;
  sector: string;
  startPricePaise: number;
  prevClosePaise: number;
  volatilityBps: number;
}

export const STOCKS: readonly StockMeta[] = [
  {
    symbol: "RELIANCE",
    name: "Reliance Industries Ltd",
    sector: "Energy & Telecom",
    startPricePaise: 294850,
    prevClosePaise: 292400,
    volatilityBps: 14,
  },
  {
    symbol: "TCS",
    name: "Tata Consultancy Services Ltd",
    sector: "IT Services",
    startPricePaise: 412375,
    prevClosePaise: 415100,
    volatilityBps: 12,
  },
  {
    symbol: "INFY",
    name: "Infosys Ltd",
    sector: "IT Services",
    startPricePaise: 184620,
    prevClosePaise: 182950,
    volatilityBps: 15,
  },
  {
    symbol: "HDFCBANK",
    name: "HDFC Bank Ltd",
    sector: "Banking",
    startPricePaise: 171240,
    prevClosePaise: 169800,
    volatilityBps: 13,
  },
  {
    symbol: "ICICIBANK",
    name: "ICICI Bank Ltd",
    sector: "Banking",
    startPricePaise: 126480,
    prevClosePaise: 127150,
    volatilityBps: 15,
  },
  {
    symbol: "SBIN",
    name: "State Bank of India",
    sector: "Banking",
    startPricePaise: 84260,
    prevClosePaise: 83400,
    volatilityBps: 18,
  },
  {
    symbol: "ITC",
    name: "ITC Ltd",
    sector: "FMCG",
    startPricePaise: 49845,
    prevClosePaise: 50120,
    volatilityBps: 11,
  },
  {
    symbol: "LT",
    name: "Larsen & Toubro Ltd",
    sector: "Infrastructure",
    startPricePaise: 361890,
    prevClosePaise: 359200,
    volatilityBps: 16,
  },
  {
    symbol: "BHARTIARTL",
    name: "Bharti Airtel Ltd",
    sector: "Telecom",
    startPricePaise: 159430,
    prevClosePaise: 157900,
    volatilityBps: 14,
  },
  {
    symbol: "AXISBANK",
    name: "Axis Bank Ltd",
    sector: "Banking",
    startPricePaise: 118750,
    prevClosePaise: 119300,
    volatilityBps: 17,
  },
] as const;

export const STOCK_MAP: Record<SymbolCode, StockMeta> = STOCKS.reduce(
  (acc, stock) => {
    acc[stock.symbol] = stock;
    return acc;
  },
  {} as Record<SymbolCode, StockMeta>
);

const SYMBOL_SET = new Set<string>(STOCK_SYMBOLS);

export function isSymbolCode(value: string): value is SymbolCode {
  return SYMBOL_SET.has(value);
}
