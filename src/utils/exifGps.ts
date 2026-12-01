export interface ExtractedGpsCoordinates {
  latitude: number;
  longitude: number;
}

function readUint16(view: DataView, offset: number, littleEndian: boolean): number {
  return view.getUint16(offset, littleEndian);
}

function readUint32(view: DataView, offset: number, littleEndian: boolean): number {
  return view.getUint32(offset, littleEndian);
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number {
  const num = readUint32(view, offset, littleEndian);
  const den = readUint32(view, offset + 4, littleEndian);
  return den === 0 ? 0 : num / den;
}

function dmsToDecimal(d: number, m: number, s: number, ref: string): number {
  let dec = d + m / 60 + s / 3600;
  if (ref === 'S' || ref === 'W') {
    dec = -dec;
  }
  return Number(dec.toFixed(6));
}

/**
 * Parses JPEG EXIF APP1 header to extract real embedded GPS coordinates if present.
 * Returns null if the image has no GPS EXIF metadata (never fabricates coordinates).
 */
export async function extractGpsFromImageFile(
  file: File
): Promise<ExtractedGpsCoordinates | null> {
  if (!file.type.includes('jpeg') && !file.type.includes('jpg') && !file.name.toLowerCase().endsWith('.jpg') && !file.name.toLowerCase().endsWith('.jpeg')) {
    return null;
  }

  try {
    const buffer = await file.slice(0, 131072).arrayBuffer();
    const view = new DataView(buffer);

    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return null;
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;

      if (marker === 0xffe1) {
        // Check "Exif\0\0"
        if (
          offset + 8 < view.byteLength &&
          view.getUint32(offset + 2, false) === 0x45786966 &&
          view.getUint16(offset + 6, false) === 0x0000
        ) {
          const tiffStart = offset + 8;
          const endianTag = view.getUint16(tiffStart, false);
          const littleEndian = endianTag === 0x4949;
          if (!littleEndian && endianTag !== 0x4d4d) return null;

          const firstIfdOffset = readUint32(view, tiffStart + 4, littleEndian);
          const ifd0Start = tiffStart + firstIfdOffset;
          if (ifd0Start + 2 > view.byteLength) return null;

          const entries = readUint16(view, ifd0Start, littleEndian);
          let gpsIfdOffset: number | null = null;

          for (let i = 0; i < entries; i++) {
            const entryOffset = ifd0Start + 2 + i * 12;
            if (entryOffset + 12 > view.byteLength) break;
            const tag = readUint16(view, entryOffset, littleEndian);
            if (tag === 0x8825) {
              gpsIfdOffset = readUint32(view, entryOffset + 8, littleEndian);
              break;
            }
          }

          if (gpsIfdOffset === null) return null;

          const gpsStart = tiffStart + gpsIfdOffset;
          if (gpsStart + 2 > view.byteLength) return null;

          const gpsEntries = readUint16(view, gpsStart, littleEndian);
          let latRef = 'N';
          let lngRef = 'E';
          let latVals: [number, number, number] | null = null;
          let lngVals: [number, number, number] | null = null;

          for (let i = 0; i < gpsEntries; i++) {
            const entryOffset = gpsStart + 2 + i * 12;
            if (entryOffset + 12 > view.byteLength) break;
            const tag = readUint16(view, entryOffset, littleEndian);

            if (tag === 1) {
              latRef = String.fromCharCode(view.getUint8(entryOffset + 8));
            } else if (tag === 3) {
              lngRef = String.fromCharCode(view.getUint8(entryOffset + 8));
            } else if (tag === 2 || tag === 4) {
              const valueOffset = tiffStart + readUint32(view, entryOffset + 8, littleEndian);
              if (valueOffset + 24 <= view.byteLength) {
                const d = readRational(view, valueOffset, littleEndian);
                const m = readRational(view, valueOffset + 8, littleEndian);
                const s = readRational(view, valueOffset + 16, littleEndian);
                if (tag === 2) latVals = [d, m, s];
                if (tag === 4) lngVals = [d, m, s];
              }
            }
          }

          if (latVals && lngVals) {
            const latitude = dmsToDecimal(latVals[0], latVals[1], latVals[2], latRef);
            const longitude = dmsToDecimal(lngVals[0], lngVals[1], lngVals[2], lngRef);
            if (
              Number.isFinite(latitude) &&
              Number.isFinite(longitude) &&
              Math.abs(latitude) <= 90 &&
              Math.abs(longitude) <= 180 &&
              !(latitude === 0 && longitude === 0)
            ) {
              return { latitude, longitude };
            }
          }
        }
        return null;
      }

      if ((marker & 0xff00) !== 0xff00) break;
      const segLength = view.getUint16(offset, false);
      offset += segLength;
    }

    return null;
  } catch {
    return null;
  }
}
