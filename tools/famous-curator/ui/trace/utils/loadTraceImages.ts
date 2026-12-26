import type { TraceImages } from '../../../@types/trace/TraceImages';
import type { TraceSubject } from '../../../@types/trace/TraceSubject';
import { fetchOk } from './fetchOk';

const MAX_WIDTH = 2000;

export async function loadTraceImages(subject: TraceSubject): Promise<TraceImages> {
  const blob = await (await fetchOk(subject.photo.url)).blob();
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, MAX_WIDTH / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  let dust: TraceImages['dust'] = null;
  if (subject.dust) {
    const read = async (what: string): Promise<ArrayBuffer> =>
      (await fetchOk(`/api/trace/dust/${subject.dust!.id}/${what}`)).arrayBuffer();
    const [column, coverage] = await Promise.all([read('column'), read('coverage')]);
    dust = {
      ...subject.dust,
      column: new Float32Array(column),
      coverage: new Uint8Array(coverage),
    };
  }
  return {
    photoUrl: URL.createObjectURL(blob),
    width: bitmap.width,
    height: bitmap.height,
    pixels: context.getImageData(0, 0, canvas.width, canvas.height),
    dust,
  };
}
