import { getStocksDataReadOnly } from "@/lib/kv";
import { getSheetTransactionsReadOnly } from "@/lib/sheets";
import { getSolarPerformanceReadOnly } from "@/lib/solar-sheets";
import { PortfolioCockpit } from "@/components/PortfolioCockpit";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [kvResult, sheetResult, solarResult] = await Promise.all([
    getStocksDataReadOnly(),
    getSheetTransactionsReadOnly(),
    getSolarPerformanceReadOnly(),
  ]);

  return (
    <PortfolioCockpit
      rawData={kvResult.data}
      sheetFlows={sheetResult.flows}
      sheetTransactions={sheetResult.transactions}
      sheetMonths={sheetResult.months}
      sheetConnected={sheetResult.connected}
      solarCycles={solarResult.cycles}
      solarCalendarMonths={solarResult.calendarMonths}
      solarConnected={solarResult.connected}
      source={kvResult.source}
      fetchedAt={kvResult.fetchedAt}
      warning={kvResult.warning}
    />
  );
}
