import { guideRoutes } from "@/components/guides/guide-pages";

const routes = guideRoutes("en");
export const generateStaticParams = routes.guideParams;
export const generateMetadata = routes.guideMetadata;
export default routes.GuidePage;
