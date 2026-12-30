import { hubPage } from '@/components/hub-page';

const { generateMetadata, Page } = hubPage({ hub: 'featured', sort: 'newest', showSort: true, query: { featured: 'true' } });
export { generateMetadata };
export default Page;
