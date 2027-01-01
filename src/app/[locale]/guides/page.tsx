import { guideRoutes } from "@/components/guides/guide-pages";

const routes = guideRoutes("en");
export const generateMetadata = routes.indexMetadata;
export default routes.IndexPage;
