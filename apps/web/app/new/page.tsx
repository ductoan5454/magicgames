import { hubPage } from '@/components/hub-page';

const { generateMetadata, Page } = hubPage({ hub: 'new', sort: 'newest' });
export { generateMetadata };
export default Page;
