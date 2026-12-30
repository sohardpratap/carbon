export type Account = { username: string; timestamp: number | null };
export type Snapshot = {
  followers: Account[];
  following: Account[];
  importedAt: string;
  demo?: boolean;
};
export type Category =
  "notBack" | "mutual" | "fans" | "followers" | "following";
export type FileContent = { name: string; text: string };
const USERNAME = /^[a-z0-9._]{1,30}$/i;
const MAX_ACCOUNTS = 300_000;
export function classifyFile(name: string): "followers" | "following" | null {
  const path = name.replaceAll("\\", "/");
  const basename = path.split("/").at(-1) ?? "";
  if (/^followers(?:_\d+)?\.json$/i.test(basename)) return "followers";
  if (/^following(?:_\d+)?\.json$/i.test(basename)) return "following";
  return null;
}
function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function normalize(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const username = value.trim().replace(/^@/, "").toLowerCase();
  return USERNAME.test(username) ? username : null;
}
function fromUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      !["www.instagram.com", "instagram.com"].includes(url.hostname)
    )
      return null;
    const parts = url.pathname.split("/").filter(Boolean);
    return parts.length === 1
      ? normalize(parts[0])
      : parts.length === 2 && parts[0] === "_u"
        ? normalize(parts[1])
        : null;
  } catch {
    return null;
  }
}
export function parseRelationship(
  text: string,
  kind: "followers" | "following",
): Account[] {
  let input: unknown;
  try {
    input = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(
      "Invalid JSON. Export your Instagram information in JSON format.",
    );
  }
  const root = object(input);
  const data = Array.isArray(input)
    ? input
    : root?.[
        kind === "followers"
          ? "relationships_followers"
          : "relationships_following"
      ];
  if (!Array.isArray(data))
    throw new Error(
      "File does not have the expected Instagram relationship format.",
    );
  if (data.length > MAX_ACCOUNTS)
    throw new Error("This file exceeds the supported account limit.");
  return data.map((item, i) => {
    const record = object(item);
    const rows = record?.string_list_data;
    if (!Array.isArray(rows) || rows.length !== 1)
      throw new Error(`Unexpected relationship record at position ${i + 1}.`);
    const row = object(rows[0]);
    const username =
      normalize(row?.value) ?? normalize(record?.title) ?? fromUrl(row?.href);
    if (!username) throw new Error(`Invalid username at position ${i + 1}.`);
    const ts = row?.timestamp;
    return {
      username,
      timestamp:
        typeof ts === "number" &&
        Number.isFinite(ts) &&
        ts > 0 &&
        ts < 253402300800
          ? ts
          : null,
    };
  });
}
function unique(accounts: Account[]) {
  const map = new Map<string, Account>();
  for (const account of accounts) {
    const existing = map.get(account.username);
    if (!existing || (account.timestamp ?? 0) > (existing.timestamp ?? 0))
      map.set(account.username, account);
  }
  return [...map.values()];
}
export function makeSnapshot(
  files: FileContent[],
  importedAt = new Date().toISOString(),
): Snapshot {
  const groups: Record<"followers" | "following", Account[]> = {
    followers: [],
    following: [],
  };
  const seen = new Set<string>();
  const numbered: Record<"followers" | "following", number[]> = {
    followers: [],
    following: [],
  };
  for (const file of files) {
    const kind = classifyFile(file.name);
    if (!kind) continue;
    const name = file.name
      .replaceAll("\\", "/")
      .split("/")
      .at(-1)!
      .toLowerCase();
    if (seen.has(name))
      throw new Error(`Duplicate file: ${name}. Import one export at a time.`);
    seen.add(name);
    const match = name.match(/_(\d+)\.json$/);
    if (match) numbered[kind].push(Number(match[1]));
    const accounts = parseRelationship(file.text, kind);
    for (const account of accounts) groups[kind].push(account);
    if (groups[kind].length > MAX_ACCOUNTS)
      throw new Error("The import exceeds the supported account limit.");
  }
  for (const kind of ["followers", "following"] as const) {
    if (![...seen].some((name) => classifyFile(name) === kind))
      throw new Error(
        `Missing ${kind} JSON. Include both lists from the same export.`,
      );
    const parts = numbered[kind].sort((a, b) => a - b);
    if (
      parts.some((part, index) => part !== index + 1) ||
      (parts.length && seen.has(kind + ".json"))
    )
      throw new Error(
        `Incomplete or mixed ${kind} file sequence. Include every numbered part from one export.`,
      );
  }
  return {
    followers: unique(groups.followers),
    following: unique(groups.following),
    importedAt,
  };
}
export function analyze(snapshot: Snapshot) {
  const followers = new Set(snapshot.followers.map((a) => a.username));
  const following = new Set(snapshot.following.map((a) => a.username));
  return {
    followers: snapshot.followers,
    following: snapshot.following,
    notBack: snapshot.following.filter((a) => !followers.has(a.username)),
    mutual: snapshot.following.filter((a) => followers.has(a.username)),
    fans: snapshot.followers.filter((a) => !following.has(a.username)),
  };
}
export function compare(previous: Snapshot, current: Snapshot) {
  const old = new Set(previous.followers.map((a) => a.username));
  const now = new Set(current.followers.map((a) => a.username));
  return {
    newFollowers: current.followers.filter((a) => !old.has(a.username)),
    lostFollowers: previous.followers.filter((a) => !now.has(a.username)),
  };
}
export function toCsv(accounts: Account[]) {
  return [
    "username,instagram_url,relationship_date",
    ...accounts.map((a) => {
      if (!USERNAME.test(a.username)) throw new Error("Invalid account.");
      return [
        a.username,
        `https://www.instagram.com/${a.username}/`,
        a.timestamp ? new Date(a.timestamp * 1000).toISOString() : "",
      ].join(",");
    }),
  ].join("\r\n");
}
