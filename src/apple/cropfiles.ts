// Phone windows cut at build time: for each chapter picture (crops.ts), the window of the phone
// capture is cut out of the source PNG and saved as WebP in two widths, so a phone downloads and
// decodes only the part it shows. Files are served by src/pages/media/crop/[file].ts under
// <base>media/crop/; the name carries a hash of the source bytes and the window, so a new capture
// or a new box gives a new name (safe to cache).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import sharp from 'sharp';
import { shots, type Box } from './crops';

/** Phone captures are 390 CSS px wide at DPR 3 (1170 px). The small file is the window as a
 * 780 px wide capture would hold it (DPR up to about 2.2), the large one at the source's pixels. */
const SOURCE_DPR = 3;
const SMALL_SCALE = 2 / 3;
const QUALITY = 66;
const capturesDir = join(process.cwd(), 'src', 'content', 'captures');

export type Theme = 'light' | 'dark';

export interface CropFile {
  url: string;
  width: number;
  height: number;
}

export interface PhoneCrop {
  small: CropFile;
  large: CropFile;
}

export interface CropJob {
  file: string;
  source: string;
  box: Box;
  width: number;
}

/** Source PNG of a capture's phone file, read from the capture's content file. */
function phoneSource(locale: string, capture: string, theme: Theme): string {
  const yaml = join(capturesDir, locale, `${capture}.yaml`);
  const key = theme === 'light' ? 'narrowLight' : 'narrowDark';
  const line = readFileSync(yaml, 'utf8').match(new RegExp(`^${key}:\\s*['"]?([^'"\\n]+?)['"]?\\s*$`, 'm'));
  if (!line) throw new Error(`content/captures/${locale}/${capture}.yaml has no ${key}: the chapter picture needs a phone capture`);
  return resolve(dirname(yaml), line[1]);
}

/** Source pixel size of a PNG (IHDR), without decoding it. */
function pngSize(bytes: Buffer): { w: number; h: number } {
  if (bytes.toString('latin1', 1, 4) !== 'PNG') throw new Error('phone capture is not a PNG');
  return { w: bytes.readUInt32BE(16), h: bytes.readUInt32BE(20) };
}

function region(box: Box, w: number, h: number) {
  const [l, t, r, b] = box;
  const left = Math.round((l / 100) * w);
  const top = Math.round((t / 100) * h);
  return { left, top, width: Math.round((r / 100) * w) - left, height: Math.round((b / 100) * h) - top };
}

const jobs = new Map<string, CropJob>();
const cache = new Map<string, PhoneCrop>();

/** URLs and sizes of the two files of a chapter's phone window in one theme. */
export function phoneCrop(locale: string, anchor: string, theme: Theme): PhoneCrop {
  const key = `${locale}/${anchor}/${theme}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const plan = shots[anchor];
  if (!plan) throw new Error(`chapter "${anchor}" has no picture in crops.ts`);
  const source = phoneSource(locale, plan.capture, theme);
  const bytes = readFileSync(source);
  const { w, h } = pngSize(bytes);
  if (w % 390 !== 0) throw new Error(`${source}: phone captures are 390 CSS px wide at DPR ${SOURCE_DPR} (1170 px)`);
  const cut = region(plan.narrow, w, h);
  const hash = createHash('sha256').update(bytes).update(JSON.stringify([plan.narrow, QUALITY, SMALL_SCALE])).digest('hex').slice(0, 10);
  const file = (size: 'small' | 'large', width: number): CropFile => {
    const name = `${anchor}-${theme}-${size}-${hash}.webp`;
    jobs.set(name, { file: name, source, box: plan.narrow, width });
    return { url: `${import.meta.env.BASE_URL}media/crop/${name}`, width, height: Math.round((cut.height * width) / cut.width) };
  };
  const crop = { small: file('small', Math.round(cut.width * SMALL_SCALE)), large: file('large', cut.width) };
  cache.set(key, crop);
  return crop;
}

/** Every crop file of every locale's chapters, for the endpoint's static paths. */
export function allCropJobs(locales: readonly string[]): CropJob[] {
  for (const locale of locales)
    for (const anchor of Object.keys(shots)) for (const theme of ['light', 'dark'] as const) phoneCrop(locale, anchor, theme);
  return [...jobs.values()];
}

/** The WebP bytes of one crop file. Output carries no metadata (sharp drops it by default). */
export async function renderCrop(job: CropJob): Promise<Uint8Array<ArrayBuffer>> {
  const img = sharp(job.source);
  const { width = 0, height = 0 } = await img.metadata();
  return new Uint8Array(await img.extract(region(job.box, width, height)).resize({ width: job.width }).webp({ quality: QUALITY }).toBuffer());
}
