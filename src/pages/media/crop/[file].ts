// Build-time phone windows of the chapter pictures (src/apple/cropfiles.ts), one static WebP file
// per chapter, theme and width, under <base>media/crop/.
import type { APIRoute, GetStaticPaths } from 'astro';
import { locales } from '../../../i18n/config';
import { allCropJobs, renderCrop, type CropJob } from '../../../apple/cropfiles';

export const getStaticPaths = (() => allCropJobs(locales).map((job) => ({ params: { file: job.file }, props: { job } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) =>
  new Response(await renderCrop((props as { job: CropJob }).job), { headers: { 'content-type': 'image/webp' } });
