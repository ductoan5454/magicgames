import { hubPage } from '@/components/hub-page';

const { generateMetadata, Page } = hubPage({ hub: 'popular', sort: 'popular' });
export { generateMetadata };
export default Page;
