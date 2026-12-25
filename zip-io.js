/* 外部ライブラリ不要の ZIP(.mcaddon) 読み書き & フォルダ読込 & アイコン定義 */
(function (global) {
  'use strict';

  const MOB_ICONS = {
    zombie: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAAEABAMAAACuXLVVAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAMUExURQAAADAwMD8/P4CAgH9tc1gAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAWdEVYdFNvZnR3YXJlAFBhaW50Lk5FVCA1LjJuiqYpAAAAsGVYSWZJSSoACAAAAAUAGgEFAAEAAABKAAAAGwEFAAEAAABSAAAAKAEDAAEAAAACAAAAMQECAA4AAABaAAAAaYcEAAEAAABoAAAAAAAAAEn+LwAAgAAASf4vAACAAABQYWludC5ORVQgNS4yAAMAAJAHAAQAAAAwMjMwAaADAAEAAAABAAAABaAEAAEAAACSAAAAAAAAAAIAAQACAAQAAABSOTgAAgAHAAQAAAAwMTAwAAAAAApuNh8AAAC4SURBVHja7c6xDcAgEARBWnALtED/vTl3ckIg80izMdxPa5IkSZIkSYuNEAAAAAAAAAAAAAAAAAAAwH2ANLg7AAAAAAAAAAAAAAAAAACA84C/DwIAAAAAAAAAAAAAAAAAANQHtFAcnPwPAAAAAAAAAAAAAAAAAABQD5B6QrN7AAAAAAAAAAAAAAAAAAAA9QH90+73AAAAAAAAAAAAAAAAAAAA5wF9MQAAAAAAAAAAAAAAAAAAgOsBL7JIePG+hvuEAAAAAElFTkSuQmCC',
    skeleton: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAAEABAMAAACuXLVVAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAMUExURTAwMGBgYKCgoMDAwIMGsY8AAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAWdEVYdFNvZnR3YXJlAFBhaW50Lk5FVCA1LjJuiqYpAAAAsGVYSWZJSSoACAAAAAUAGgEFAAEAAABKAAAAGwEFAAEAAABSAAAAKAEDAAEAAAACAAAAMQECAA4AAABaAAAAaYcEAAEAAABoAAAAAAAAAEn+LwAAgAAASf4vAACAAABQYWludC5ORVQgNS4yAAMAAJAHAAQAAAAwMjMwAaADAAEAAAABAAAABaAEAAEAAACSAAAAAAAAAAIAAQACAAQAAABSOTgAAgAHAAQAAAAwMTAwAAAAAApuNh8AAADESURBVHja7dhBDcAwDARBUyiFUih/boVwilrFjjT7z3neqbu5AgAAAAAAAAAAAAAAAAAAOB7whAAAAAAAAAAAAAAAAAAAAM4DpMG/AwAAAAAAAAAAAAAAAAAA6AfsPggAAAAAAAAAAAAAAAAAADAfUKE4uPgeAAAAAAAAAAAAAAAAAABgHiB1hVb3AAAAAAAAAAAAAAAAAAAA5gHSB8PXAAAAAAAAAAAAAAAAAAAA5gN2BwAAAAAAAAAAAAAAAAAA0A54AU0e/w/ji2RzAAAAAElFTkSuQmCC'
  };

  // CRC32 テーブル
  const CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    CRC_TABLE[i] = c >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function dosDateTime(date) {
    const d = date || new Date();
    const year = Math.max(1980, d.getFullYear()) - 1980;
    const dosDate = (year << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    return { dosDate, dosTime };
  }

  async function inflateRaw(compressedBytes) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('お使いのブラウザは DEFLATE 圧縮の解凍に対応していません。最新の Chrome / Edge / Firefox をご利用ください。');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compressedBytes);
    writer.close();
    const resp = new Response(ds.readable);
    return new Uint8Array(await resp.arrayBuffer());
  }

  function normalizePath(p) {
    return String(p || '')
      .replace(/\\/g, '/')
      .replace(/^\.?\//, '')
      .replace(/\/+/g, '/');
  }

  async function readZip(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const decoder = new TextDecoder('utf-8');

    const minPos = Math.max(0, bytes.length - 65557);
    let eocdPos = -1;
    for (let i = bytes.length - 22; i >= minPos; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdPos = i;
        break;
      }
    }
    if (eocdPos < 0) {
      throw new Error('有効な ZIP / .mcaddon ファイルではありません。');
    }

    const totalEntries = view.getUint16(eocdPos + 10, true);
    const cdOffset = view.getUint32(eocdPos + 16, true);
    const entries = new Map();

    let ptr = cdOffset;
    for (let i = 0; i < totalEntries; i++) {
      if (ptr + 46 > bytes.length || view.getUint32(ptr, true) !== 0x02014b50) {
        throw new Error('ZIP の目次情報（Central Directory）が破損しています。');
      }
      const method = view.getUint16(ptr + 10, true);
      const compSize = view.getUint32(ptr + 20, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localOffset = view.getUint32(ptr + 42, true);

      const rawName = bytes.subarray(ptr + 46, ptr + 46 + nameLen);
      const name = normalizePath(decoder.decode(rawName));
      ptr += 46 + nameLen + extraLen + commentLen;

      if (!name || name.endsWith('/')) continue;

      if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) {
        continue;
      }
      const localNameLen = view.getUint16(localOffset + 26, true);
      const localExtraLen = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + localNameLen + localExtraLen;
      const compData = bytes.slice(dataStart, dataStart + compSize);

      let outBytes;
      if (method === 0) {
        outBytes = compData;
      } else if (method === 8) {
        outBytes = await inflateRaw(compData);
      } else {
        throw new Error(`未対応の圧縮方式です (method=${method}): ${name}`);
      }
      entries.set(name, outBytes);
    }

    return entries;
  }

  function writeZip(entriesMap) {
    const encoder = new TextEncoder();
    const { dosDate, dosTime } = dosDateTime(new Date());
    const localChunks = [];
    const centralChunks = [];
    let offset = 0;
    let count = 0;

    for (const [rawPath, rawBytes] of entriesMap.entries()) {
      const path = normalizePath(rawPath);
      if (!path) continue;
      const nameBytes = encoder.encode(path);
      const data = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
      const crc = crc32(data);

      const lh = new Uint8Array(30 + nameBytes.length);
      const lhv = new DataView(lh.buffer);
      lhv.setUint32(0, 0x04034b50, true);
      lhv.setUint16(4, 20, true);
      lhv.setUint16(6, 0x0800, true);
      lhv.setUint16(8, 0, true);
      lhv.setUint16(10, dosTime, true);
      lhv.setUint16(12, dosDate, true);
      lhv.setUint32(14, crc, true);
      lhv.setUint32(18, data.length, true);
      lhv.setUint32(22, data.length, true);
      lhv.setUint16(26, nameBytes.length, true);
      lhv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      localChunks.push(lh, data);

      const ch = new Uint8Array(46 + nameBytes.length);
      const chv = new DataView(ch.buffer);
      chv.setUint32(0, 0x02014b50, true);
      chv.setUint16(4, 20, true);
      chv.setUint16(6, 20, true);
      chv.setUint16(8, 0x0800, true);
      chv.setUint16(10, 0, true);
      chv.setUint16(12, dosTime, true);
      chv.setUint16(14, dosDate, true);
      chv.setUint32(16, crc, true);
      chv.setUint32(20, data.length, true);
      chv.setUint32(24, data.length, true);
      chv.setUint16(28, nameBytes.length, true);
      chv.setUint16(30, 0, true);
      chv.setUint16(32, 0, true);
      chv.setUint16(34, 0, true);
      chv.setUint16(36, 0, true);
      chv.setUint32(38, 0, true);
      chv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);

      centralChunks.push(ch);
      offset += lh.length + data.length;
      count++;
    }

    let cdSize = 0;
    for (const c of centralChunks) cdSize += c.length;

    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, count, true);
    ev.setUint16(10, count, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localChunks, ...centralChunks, eocd], { type: 'application/octet-stream' });
  }

  async function readFileListAsEntries(fileList) {
    const entries = new Map();
    const files = Array.from(fileList || []);
    for (const f of files) {
      const rel = normalizePath(f.webkitRelativePath || f.name);
      if (!rel) continue;
      entries.set(rel, new Uint8Array(await f.arrayBuffer()));
    }
    return entries;
  }

  function readAllDirectoryEntries(dirReader) {
    return new Promise((resolve, reject) => {
      const all = [];
      function step() {
        dirReader.readEntries((batch) => {
          if (!batch.length) resolve(all);
          else {
            all.push(...batch);
            step();
          }
        }, reject);
      }
      step();
    });
  }

  function entryToFile(fileEntry) {
    return new Promise((resolve, reject) => fileEntry.file(resolve, reject));
  }

  async function walkEntry(entry, prefix, outMap) {
    if (entry.isFile) {
      const file = await entryToFile(entry);
      const path = normalizePath(prefix ? `${prefix}/${entry.name}` : entry.name);
      outMap.set(path, new Uint8Array(await file.arrayBuffer()));
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      const children = await readAllDirectoryEntries(reader);
      const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      for (const ch of children) {
        await walkEntry(ch, nextPrefix, outMap);
      }
    }
  }

  async function readDataTransfer(dataTransfer) {
    const items = dataTransfer.items ? Array.from(dataTransfer.items) : [];
    const fsEntries = [];
    for (const it of items) {
      if (typeof it.webkitGetAsEntry === 'function') {
        const ent = it.webkitGetAsEntry();
        if (ent) fsEntries.push(ent);
      }
    }

    if (fsEntries.length > 0) {
      if (fsEntries.length === 1 && fsEntries[0].isFile) {
        const file = await entryToFile(fsEntries[0]);
        if (/\.(mcaddon|zip)$/i.test(file.name)) {
          return { entries: await readZip(await file.arrayBuffer()), label: file.name };
        }
        throw new Error('.mcaddon / .zip ファイル、またはアドオンのフォルダをドロップしてください。');
      }
      const map = new Map();
      for (const ent of fsEntries) {
        await walkEntry(ent, '', map);
      }
      const label = fsEntries.length === 1 ? fsEntries[0].name : '読み込みフォルダ';
      return { entries: map, label };
    }

    const files = Array.from(dataTransfer.files || []);
    if (files.length === 1 && /\.(mcaddon|zip)$/i.test(files[0].name)) {
      return { entries: await readZip(await files[0].arrayBuffer()), label: files[0].name };
    }
    throw new Error('.mcaddon / .zip ファイル、またはアドオンのフォルダをドロップしてください。');
  }

  function uuidv4() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : ((r & 0x3) | 0x8);
      return v.toString(16);
    });
  }

  global.MOB_ICONS = MOB_ICONS;
  global.ZipIO = {
    normalizePath,
    readZip,
    writeZip,
    readFileListAsEntries,
    readDataTransfer,
    uuidv4
  };
})(window);
