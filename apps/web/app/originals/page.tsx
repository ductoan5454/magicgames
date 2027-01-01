import { hubPage } from '@/components/hub-page';

const { generateMetadata, Page } = hubPage({ hub: 'originals', sort: 'popular', showSort: true, query: { original: 'true' } });
export { generateMetadata };
export default Page;
