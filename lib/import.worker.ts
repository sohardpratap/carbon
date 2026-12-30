import { unzipSync, strFromU8 } from "fflate";
import { classifyFile, makeSnapshot, type FileContent } from "./analysis";
const LIMIT = 64 * 1024 * 1024;
self.onmessage = async (event: MessageEvent<File[]>) => {
  try {
    const files = event.data;
    if (files.length > 200 || files.reduce((n, f) => n + f.size, 0) > LIMIT)
      throw new Error(
        "Choose up to 200 files, with a total size of 64 MB or less.",
      );
    const contents: FileContent[] = [];
    let bytes = 0;
    const entryNames = new Set<string>();
    for (const file of files) {
      if (/\.zip$/i.test(file.name)) {
        if (files.length !== 1)
          throw new Error(
            "Select a single ZIP or its individual JSON files, not both.",
          );
        const zipped = unzipSync(new Uint8Array(await file.arrayBuffer()), {
          filter(entry) {
            if (!classifyFile(entry.name)) return false;
            const basename = entry.name
              .replaceAll("\\", "/")
              .split("/")
              .at(-1)!
              .toLowerCase();
            if (entryNames.has(basename) || entryNames.size >= 200)
              throw new Error(
                "Duplicate or excessive relationship files in ZIP. Import one export at a time.",
              );
            entryNames.add(basename);
            bytes += entry.originalSize;
            if (bytes > LIMIT)
              throw new Error(
                "Relationship JSON exceeds 64 MB. Import smaller exports.",
              );
            return true;
          },
        });
        if (
          Object.values(zipped).reduce(
            (total, data) => total + data.byteLength,
            0,
          ) > LIMIT
        )
          throw new Error("Decompressed relationship data exceeds 64 MB.");
        for (const [name, data] of Object.entries(zipped)) {
          contents.push({ name, text: strFromU8(data) });
        }
      } else if (classifyFile(file.name)) {
        contents.push({ name: file.name, text: await file.text() });
      } else {
        throw new Error(
          "Select matching followers/following JSON files or a single Instagram export ZIP.",
        );
      }
    }
    const snapshot = makeSnapshot(contents);
    self.postMessage({ snapshot });
  } catch (error) {
    self.postMessage({
      error:
        error instanceof Error ? error.message : "Unable to read the export.",
    });
  }
};
