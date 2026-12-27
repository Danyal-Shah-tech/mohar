import { Workbench } from '@/components/Workbench';
import sample from '@/data/sample-report.json';
import type { Report } from '@/lib/report-schema';

export default function Home() {
  return <Workbench sample={sample as Report} />;
}
