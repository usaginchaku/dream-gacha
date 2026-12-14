// Node.js only. The browser reads one static file, including when using file://.
const {readFileSync, readdirSync, writeFileSync} = require("node:fs");
const {join} = require("node:path");
const {createHash} = require("node:crypto");

const nonempty = x => typeof x === "string" && x.trim() === x && x.length > 0;
const fields = new Set(["id","name","series","draw","tags","heightText","heightCm","heightStatus","heightSource","heightNote"]);

function compile(documents) {
  const cast = [], works = new Set(), ids = new Set(), names = new Set();
  for (const [file, {work, characters}] of documents) {
    if (!nonempty(work) || works.has(work) || !Array.isArray(characters) || !characters.length)
      throw Error(file + " の作品名が空・重複、または characters が空・不正です");
    works.add(work);
    for (const c of characters) {
      const {id, name, series = "", draw, tags = [], heightText = "", heightStatus = "不明"} = c;
      const fail = message => { throw Error(`${file} / ${id || name}: ${message}`); };
      for (const key of Object.keys(c)) if (!fields.has(key)) fail("未定義の項目 " + key);
      if (!nonempty(id) || ids.has(id)) fail("ID が空または重複しています");
      const key = JSON.stringify([work, name]);
      if (!nonempty(name) || names.has(key) || typeof series !== "string") fail("名前が空・作品内で重複、またはシリーズが不正です");
      ids.add(id);
      names.add(key);
      if (draw !== 0 && draw !== 1) fail("draw は 1（抽選）または 0（お休み）です");
      if (!Array.isArray(tags) || !tags.every(nonempty) || new Set(tags).size !== tags.length) fail("タグを確認してください");
      if (![c.heightSource ?? "", c.heightNote ?? "", heightText].every(x => typeof x === "string")) fail("身長の各項目は文字列で指定してください");

      const match = /^約?(\d+(?:\.\d+)?)(?:〜(\d+(?:\.\d+)?))?cm超?$/.exec(heightText);
      if (heightText && (!match || +match[1] <= 0 || (match[2] && +match[1] >= +match[2]))) fail("heightText は身長の値だけにしてください");
      if (heightText ? !["公称","推定","手動"].includes(heightStatus) : heightStatus !== "不明") fail("身長と heightStatus が一致しません");
      if (heightStatus === "推定" && !heightText.startsWith("約")) fail("推定値には「約」を付けてください");
      // A range has no single filter value unless the editor supplies one.
      const heightCm = match && !match[2] ? +match[1] : c.heightCm ?? null;
      if (heightCm !== null && (!Number.isFinite(heightCm) || !match || heightCm < +match[1] || heightCm > +(match[2] ?? match[1])))
        fail("heightCm が身長の範囲外です");
      if (c.heightCm !== undefined && c.heightCm !== heightCm) fail("heightCm と heightText が一致しません");
      cast.push({id, name, work, series, tags, archived: !draw, favorite: false, heightText, heightCm});
    }
  }
  if (!cast.length) throw Error("作品別 JSON がありません");
  return cast;
}

function build(check = false) {
  const files = readdirSync(__dirname).filter(f => f.endsWith(".json")).sort();
  const cast = compile(files.map(file => [file, JSON.parse(readFileSync(join(__dirname, file), "utf8"))]));
  const changes = readFileSync(join(__dirname, "migrations/v3.json"), "utf8").trim().replaceAll("\r\n", "\n");
  const migration = JSON.parse(changes);
  const ids = new Set(cast.map(c => c.id));
  if (migration.removed.some(id => ids.has(id))) throw Error("削除済み ID は再利用できません");
  const source = "// cast/*.json から生成。更新は node cast/build.cjs\nconst CAST=[\n" +
    cast.map(c => JSON.stringify(c)).join(",\n") + "\n];\nconst CAST_V3=" + changes + ";\n";
  const version = createHash("sha256").update(source).digest("hex").slice(0, 12);
  const output = join(__dirname, "../dist/cast.js"), index = join(__dirname, "../index.html");
  const html = readFileSync(index, "utf8");
  const script = /src="dist\/cast\.js(?:\?v=[^"]*)?"/;
  if (!script.test(html)) throw Error("index.html に dist/cast.js がありません");
  const updated = html.replace(script, `src="dist/cast.js?v=${version}"`);
  if (check) {
    if (html !== updated || readFileSync(output, "utf8").replaceAll("\r\n", "\n") !== source)
      throw Error("配信用ファイルが古いため node cast/build.cjs を実行してください");
  } else {
    writeFileSync(output, source);
    if (html !== updated) writeFileSync(index, updated);
  }
  return cast;
}

if (require.main === module) {
  const cast = build(process.argv.includes("--check"));
  console.log(`登録 ${cast.length} 人、抽選対象 ${cast.filter(c => !c.archived).length} 人`);
}
module.exports = {compile, build};
