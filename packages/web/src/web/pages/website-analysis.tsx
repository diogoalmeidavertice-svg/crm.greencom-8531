import { Globe } from 'lucide-react';
import { Empty } from '../components/crm-ui';

export const websiteAnalysisPath = '/analise-web-site';
export const websiteAnalysisLabel = 'Análise Web Site';

export default function WebsiteAnalysis() {
  return <>
    <header className="page-head"><div><h1>{websiteAnalysisLabel}</h1></div></header>
    <section className="panel" aria-label="Estado da análise">
      <Empty icon={<Globe size={22} />} title="Página reservada" description="Este espaço será preenchido mais tarde." />
    </section>
  </>;
}