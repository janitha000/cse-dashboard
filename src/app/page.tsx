import { getLoansDataReadOnly, getStocksDataReadOnly } from "@/lib/kv";
import { getSheetTransactionsReadOnly } from "@/lib/sheets";
import { getSolarPerformanceReadOnly } from "@/lib/solar-sheets";
import { getFinancialsDataReadOnly } from "@/lib/financials-sheets";
import { PortfolioCockpit } from "@/components/PortfolioCockpit";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [kvResult, loansResult, sheetResult, solarResult, financialsResult] =
    await Promise.all([
      getStocksDataReadOnly(),
      getLoansDataReadOnly(),
      getSheetTransactionsReadOnly(),
      getSolarPerformanceReadOnly(),
      getFinancialsDataReadOnly(),
    ]);

  return (
    <PortfolioCockpit
      rawData={kvResult.data}
      loansData={loansResult.data}
      loansConnected={loansResult.connected}
      sheetFlows={sheetResult.flows}
      sheetTransactions={sheetResult.transactions}
      sheetMonths={sheetResult.months}
      sheetConnected={sheetResult.connected}
      solarCycles={solarResult.cycles}
      solarCalendarMonths={solarResult.calendarMonths}
      solarConnected={solarResult.connected}
      financialsIncome={financialsResult.incomeMonths}
      financialsCapital={financialsResult.capitalMonths}
      financialsFys={financialsResult.fys}
      financialsConnected={financialsResult.connected}
      source={kvResult.source}
      fetchedAt={kvResult.fetchedAt}
      warning={kvResult.warning}
    />
  );
}
