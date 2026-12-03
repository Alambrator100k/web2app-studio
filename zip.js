/* ============================================================
   Web2App Studio - ZIP Writer (pure JS, no dependencies)
   Creates valid ZIP archives using the STORE method with CRC32.
   Works in the browser (returns Uint8Array / Blob) and in Node.
   ============================================================ */
(function (root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.W2AZip = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
    'use strict';

    /* CRC32 lookup table (IEEE polynomial) */
    const CRC_TABLE = (() => {
        const table = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
            let c = n;
            for (let k = 0; k < 8; k++) {
                c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            }
            table[n] = c >>> 0;
        }
        return table;
    })();

    function crc32(bytes) {
        let crc = 0xFFFFFFFF;
        for (let i = 0; i < bytes.length; i++) {
            crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
        }
        return (crc ^ 0xFFFFFFFF) >>> 0;
    }

    const te = new TextEncoder();

    function toBytes(data) {
        if (typeof data === 'string') return te.encode(data);
        if (data instanceof Uint8Array) return data;
        if (data && data.buffer) return new Uint8Array(data.buffer, data.byteOffset || 0, data.byteLength);
        throw new Error('Unsupported entry data type');
    }

    function dosDateTime(date) {
        const d = date || new Date();
        const time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((d.getSeconds() >> 1) & 31);
        const day = (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
        return { time, day };
    }

    /**
     * Create a ZIP archive.
     * @param {Array<{name:string, data:(string|Uint8Array)}>} entries
     * @returns {Uint8Array} the zip file bytes
     */
    function createZip(entries) {
        const chunks = [];
        const central = [];
        let offset = 0;
        const { time, day } = dosDateTime(new Date());

        const push = (arr) => { chunks.push(arr); offset += arr.length; };

        for (const entry of entries) {
            const nameBytes = te.encode(entry.name);
            const data = toBytes(entry.data);
            const crc = crc32(data);

            /* Local file header */
            const lh = new DataView(new ArrayBuffer(30));
            lh.setUint32(0, 0x04034b50, true);   // signature
            lh.setUint16(4, 20, true);           // version needed
            lh.setUint16(6, 0x0800, true);       // flags: UTF-8 names
            lh.setUint16(8, 0, true);            // method: STORE
            lh.setUint16(10, time, true);
            lh.setUint16(12, day, true);
            lh.setUint32(14, crc, true);
            lh.setUint32(18, data.length, true); // compressed size
            lh.setUint32(22, data.length, true); // uncompressed size
            lh.setUint16(26, nameBytes.length, true);
            lh.setUint16(28, 0, true);           // extra field length
            push(new Uint8Array(lh.buffer));
            push(nameBytes);
            push(data);

            central.push({ nameBytes, crc, size: data.length, offset: offset - data.length - nameBytes.length - 30, time, day });
        }

        /* Central directory */
        const cdStart = offset;
        for (const c of central) {
            const ch = new DataView(new ArrayBuffer(46));
            ch.setUint32(0, 0x02014b50, true);   // signature
            ch.setUint16(4, 20, true);           // version made by
            ch.setUint16(6, 20, true);           // version needed
            ch.setUint16(8, 0x0800, true);       // UTF-8 flag
            ch.setUint16(10, 0, true);           // method
            ch.setUint16(12, c.time, true);
            ch.setUint16(14, c.day, true);
            ch.setUint32(16, c.crc, true);
            ch.setUint32(20, c.size, true);
            ch.setUint32(24, c.size, true);
            ch.setUint16(28, c.nameBytes.length, true);
            ch.setUint16(30, 0, true);           // extra
            ch.setUint16(32, 0, true);           // comment
            ch.setUint16(34, 0, true);           // disk number
            ch.setUint16(36, 0, true);           // internal attrs
            ch.setUint32(38, 0, true);           // external attrs
            ch.setUint32(42, c.offset, true);    // local header offset
            push(new Uint8Array(ch.buffer));
            push(c.nameBytes);
        }
        const cdSize = offset - cdStart;

        /* End of central directory */
        const eo = new DataView(new ArrayBuffer(22));
        eo.setUint32(0, 0x06054b50, true);
        eo.setUint16(4, 0, true);
        eo.setUint16(6, 0, true);
        eo.setUint16(8, central.length, true);
        eo.setUint16(10, central.length, true);
        eo.setUint32(12, cdSize, true);
        eo.setUint32(16, cdStart, true);
        eo.setUint16(20, 0, true);
        push(new Uint8Array(eo.buffer));

        /* Concatenate */
        const out = new Uint8Array(offset);
        let pos = 0;
        for (const c of chunks) { out.set(c, pos); pos += c.length; }
        return out;
    }

    /** Read back a zip's entry list (used by self-tests and the UI). */
    function listEntries(zipBytes) {
        const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
        /* find EOCD by scanning from the end */
        let eocd = -1;
        for (let i = zipBytes.length - 22; i >= 0; i--) {
            if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
        }
        if (eocd < 0) throw new Error('Not a zip file');
        const count = view.getUint16(eocd + 10, true);
        let p = view.getUint32(eocd + 16, true);
        const td = new TextDecoder();
        const out = [];
        for (let i = 0; i < count; i++) {
            const nameLen = view.getUint16(p + 28, true);
            const extraLen = view.getUint16(p + 30, true);
            const commentLen = view.getUint16(p + 32, true);
            const size = view.getUint32(p + 24, true);
            const name = td.decode(zipBytes.subarray(p + 46, p + 46 + nameLen));
            out.push({ name, size });
            p += 46 + nameLen + extraLen + commentLen;
        }
        return out;
    }

    return { createZip, listEntries, crc32 };
});
