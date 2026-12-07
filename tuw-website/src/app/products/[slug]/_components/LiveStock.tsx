import { getProductStock } from '@/server/catalog';
import StockSink from './StockSink';

export default async function LiveStock({ slug, productId }: { slug: string; productId?: string | undefined }) {
  let sizes: Awaited<ReturnType<typeof getProductStock>> = null;
  try {
    sizes = await getProductStock(productId);
  } catch (error) {
    console.error('[live-stock] fresh stock read failed:', (error as Error).message);
  }
  if (!sizes) return null;
  return <StockSink slug={slug} sizes={sizes} />;
}
