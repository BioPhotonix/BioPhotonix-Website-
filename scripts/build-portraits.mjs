/**
 * The portraits for the landing page's "People living with AMD worldwide"
 * figure: sheets of small faces for the crowd, and one large face for the
 * opening close-up.
 *
 *   node scripts/build-portraits.mjs
 *
 * Every photograph is from Pexels, fetched by id from its CDN, under the
 * Pexels licence (free to use and modify, no attribution required). The ids
 * were chosen by eye from contact sheets: older people, one per photograph,
 * face visible, in colour, nobody shown in distress, and no one twice. Each is
 * cropped square on its most salient region, which on a portrait is the face.
 *
 * Writes two webps per sheet in src/content/portraits.json (its tiles in the
 * order of its ids, `cols` to a row): the sheet itself and, at the tile size
 * under `small`, the one a small frame such as a phone's fetches instead.
 * Likewise public/images/portraits/centre.webp and centre-s.webp. The first
 * sheet has larger tiles because its faces are the ones drawn round the
 * opening face, at the largest sizes; the second only ever appears further
 * out, small. The JSON is the one place to change any of it.
 */
import fs from "node:fs";
import sharp from "sharp";
import PORTRAITS from "../src/content/portraits.json" with { type: "json" };

const OUT = "public/images/portraits";

async function fetchPhoto(id, width) {
  const res = await fetch(`https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`);
  if (!res.ok) throw new Error(`pexels ${id}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const square = (buf, size) =>
  sharp(buf).resize(size, size, { fit: "cover", position: sharp.strategy.attention }).toBuffer();

fs.mkdirSync(OUT, { recursive: true });

for (const { file, tile, cols, ids, small } of PORTRAITS.sheets) {
  const rows = Math.ceil(ids.length / cols);
  const photos = [];
  for (const id of ids) {
    photos.push(await fetchPhoto(id, 900));
    process.stdout.write(".");
  }
  // Each sheet twice: full size, and the smaller one a small frame fetches.
  for (const out of [{ file, tile }, small]) {
    const tiles = [];
    for (const [i, photo] of photos.entries()) {
      tiles.push({ input: await square(photo, out.tile), left: (i % cols) * out.tile, top: Math.floor(i / cols) * out.tile });
    }
    await sharp({ create: { width: cols * out.tile, height: rows * out.tile, channels: 3, background: "#080f12" } })
      .composite(tiles)
      .webp({ quality: 72 })
      .toFile(`${OUT}/${out.file}`);
    console.log(`\n${out.file}: ${ids.length} faces, ${(fs.statSync(`${OUT}/${out.file}`).size / 1024).toFixed(0)} KB`);
  }
}

const centre = await fetchPhoto(PORTRAITS.centre, 1800);
for (const [file, size] of [["centre.webp", 1200], ["centre-s.webp", 640]]) {
  await sharp(await square(centre, size)).webp({ quality: 78 }).toFile(`${OUT}/${file}`);
  console.log(`${file}: ${(fs.statSync(`${OUT}/${file}`).size / 1024).toFixed(0)} KB`);
}
