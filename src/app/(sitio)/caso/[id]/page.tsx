import { PantallaCaso } from '@/components/PantallaCaso';

type Props = { params: Promise<{ id: string }> };

export default async function PaginaCaso({ params }: Props) {
  const { id } = await params;
  return <PantallaCaso id={id} />;
}
