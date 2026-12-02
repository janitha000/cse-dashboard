import { getStocksDataReadOnly } from "@/lib/kv";
import { getSheetTransactionsReadOnly } from "@/lib/sheets";
import { PortfolioCockpit } from "@/components/PortfolioCockpit";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [kvResult, sheetResult] = await Promise.all([
    getStocksDataReadOnly(),
    getSheetTransactionsReadOnly(),
  ]);

  return (
    <PortfolioCockpit
      rawData={kvResult.data}
      sheetFlows={sheetResult.flows}
      sheetTransactions={sheetResult.transactions}
      sheetMonths={sheetResult.months}
      sheetConnected={sheetResult.connected}
      source={kvResult.source}
      fetchedAt={kvResult.fetchedAt}
      warning={kvResult.warning}
    />
  );
}
