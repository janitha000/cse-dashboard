import { getStocksDataReadOnly } from "@/lib/kv";
import { PortfolioCockpit } from "@/components/PortfolioCockpit";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { data, source, fetchedAt, warning } = await getStocksDataReadOnly();

  return (
    <PortfolioCockpit
      rawData={data}
      source={source}
      fetchedAt={fetchedAt}
      warning={warning}
    />
  );
}
