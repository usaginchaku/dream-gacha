# 夢ガチャ開発ガイド

[利用者用ヘルプ](help.html) は画面名と操作の正本。この文書は現行版の設計と変更手順を扱う。キャラの入力仕様と生成は [cast/README.md](cast/README.md) を参照。旧版の資料は現行版の更新に使わない。

## 入口とデータの流れ

静的サイト。APIキー、アプリ用バックエンド、バンドル処理なし。配布する JS 自体が編集元（生成物の cast.js を除く）。index.html の defer 順を保つ。名前は同じスコープで共有される。

|場所|役割|
|---|---|
|index.html、dist/style.css、lines.js|主画面、共通dialog、端末別のレイアウト、改行と省略。表示用の短縮文を出力に使わない|
|dist/cast.js、seed.js、encounters.js|標準人物と改訂差分、従来の候補・分類・舞台・固定文、追加候補と面識などの情報|
|dist/story.js、bonds.js|書式、標準文の改訂、スコープ、世界観・土地と重み、関係軸の分解・衝突・推移|
|dist/engine.js、twists.js|初期値、抽選、夢主、復元、検証、移行、完成文、手がかりに応じたひとひねり|
|dist/app.js|init → render、data-act → actions、modal と route、保存待ち行列、ファイルとコピー|
|legacy.html、src/、data/、旧版用assets/等|旧アプリ。旧版の tools/、test/、prompts/、docs/ は [切り替え前](https://github.com/usaginchaku/dream-gacha/tree/b69c7c49c2fd5fa6ffc059f087dba54b52325943) の構成を参照。現行でも assets/icons/ は使用|

## 永続化と失敗時の扱い

IndexedDB `yumegacha.starlit` 第1版、オブジェクトストア `data`。ブラウザ・オリジン別。キー `state` に状態 s 全体を保存。別キー `saveToken` は最終成功時の識別子で、読込時にキーがなくてもよい。バックアップには含めない。別タブや同一オリジンで実データを使った試験は避ける。

- init は読込・validate 中の操作を止める。旧サンプルの更新は未変更時だけ。起動時の失敗では一時モードとし、初期値での上書きを禁止する。
- storeState は押した時点で structuredClone し、writeQueue で直列化。transactionOnce が接続を都度開き、同じ readwrite 内で識別子を比較し、一致時だけ状態と新しい識別子を一括保存。oncomplete まで成功扱いしない。InvalidStateError、AbortError、UnknownError は1回だけ再試行。古いタブでは入力を控えて最新データを読み直す。自動統合はしない。更新前のコードが開いているタブはこの保護を使わない。
- persistReplacement は保存中にダイアログを inert にし、成功後に本棚・プロフィール編集・文章設定・取り込み等を確定。通常の commit は先に画面へ反映し、失敗時に通知する。再読込で未保存分が消えるので、長文を扱う新規フォームでは前者を使う。容量エラー時に既存データを削除して空きを作らない。
- 入力の表示は textContent、value、esc を使う。閉じる・戻る・Escape の確認は watchEdits と canDismiss。画面遷移やブラウザ終了のすべてを保護するものではない。作品、JSON、ログや端末写真を公開リポジトリに入れない。

|状態|注意点|
|---|---|
|cast、pools、prefs、filter、locks|人物はID、候補の好みは欄と文章そのものがキー。人物の favorite と archived は別。文字列変更で参照が切れる|
|world、stage、stages、notes|舞台はID、名称と本文、worldMode。カルテは有効かつ指定された char、work、world、stage がすべて合うもの|
|hero または heroBlocks、byWork、personas、defaultPersona|共通の文字列と項目配列は排他。作品別は作品名をキーとする。個別設定の詳細は下表|
|base、templates、format、style、avoid、model、wrap、presets|固定文の手動変更で以前の文を先頭に保存し最大10件。固定文の自動更新時は別途退避|
|draft|character ID、relationship、situation、mood、extra、補助 sub、自由文 free、twist、bondPins、今回の personal・preset・復元した recipe など|
|history、books|snapshot は draft、人物、解決した夢主・書式、世界観、舞台ID、鍵、時刻、表記版。履歴は抽選前など最大50件。本棚はID、題名、本文、メモ、★、完成プロンプト、snap。履歴に完成文はない|

## 復元の境界

全体JSONの外側は schema、version、data。ファイル名は端末の現地時刻で yume-gacha-YYYY-MM-DD_HH-mm-ss.json。readBackup → validateImport → 確認 → 全体の置換。validate は移行で引数を変更するため、検査用にはコピーを渡す。過去作品の閲覧に現行の設定を要求しない。

|schema と版|扱い|
|---|---|
|yume-gacha.starlit v1|旧個別は mode 未指定なら standalone。profileRevision がなければ2に補う。v3以上の内容をv1として読ませない|
|同 v2|初期の書出形式。共通項目と差分、改行分割に対応。v2以降は外側と profileRevision の一致、個別の mode が必要|
|同 v3 / v4|冒頭 intro を保存すると最低3、inline を保存すると4。版は項目を消しても自動降格しない。未対応版は拒否|
|dream-gacha.full-backup v4|旧版の完全バックアップ。小説本文・ID、保存条件のIDとsnapshotを変換前に検査。保存条件と小説を新IDで本棚へ。人物、候補、夢主、固定文、現条件、舞台等を変換。補足は人物ごとに分割しオフ。作品・世界観・舞台の複数指定は各先頭のみ。旧フィルタ、固定文履歴、生成モデルや自動適用の完全再現は対象外|
|旧完全版 v1〜3、単独JSON|現行の直接読込は不可。旧版が受け付ける完全版は旧版で内容確認後、完全版v4として再書出。元ファイルを保存|

validateImport は人物・舞台・メモ・本棚のID重複や人物の整合も検査。validateProfiles は項目IDと差分、validate はプリセットの夢主参照などを確認する。標準夢主・今回のプリセット・現在の舞台の参照切れは全面検出しない。読込後は「確認」でも適用状態を確認する。

- upgradeBonds → upgradeWording → upgradeEncounters → ひとひねり点検 → 標準文更新 → refreshCast → compose の順。形式版と castRevision、wordingRevision、promptRevision 等は別管理。未編集の標準0.2.3、0.2.3から戻した場合を除く標準0.2.2は退避して0.2.4へ。編集済みは維持。
- castRevision 3 は指定された標準名・身長、追加68人・復帰18人・削除対象81人を一度反映。統合先があれば現在の選択や参照を振替。統合先のない削除人物の専用条件を全員向けに変えない。選択不能なら代替人物にし今回の指定と人物固定を解除。本棚と履歴の原文は維持し、再利用時にだけ旧表記や統合先を解決する。

## 夢主と文章の優先順位

scopeOf で現在の作品・部・人物ID・世界観・舞台IDを作る。自動適用は指定条件がすべて一致するものだけ。選択肢から消えた指定も、名前だけの編集では保持する。

|判定|処理|
|---|---|
|今回の夢主|draft.personal があれば全面優先。人物変更や選択人物の所属編集で解除。同一人物の全体抽選では残る|
|今回の執筆プリセット|指定した項目ごとに最優先。夢主リンクもあれば自動より先。全体抽選、3連採用、人物の引き直し、別人物選択で解除|
|通常の夢主自動|該当する部指定の自動プロフィールも夢主リンク付きの有効プリセットもない場合、一致条件の数で比較。同数は一覧順|
|部別・リンクあり|scopeRank は人物32、部16、作品8、舞台2、世界観1を加算。同順位の自動夢主には最上位リンクが勝つ。該当プリセットが勝たなくても比較方式自体が変わる|
|標準と共通|自動なしなら標準プロフィール、これもなければ共通＋作品別。独立は自身の本文だけ。継承は冒頭 → 項目ごとの共通 → 個別本文 → 有効時の作品別|
|文章|recipe は復元した draft.recipe があれば先に返す。通常は手動→scopeRank 降順・同順位一覧順→共通。文体・分量・視点は個別解決。好み・補足・禁止の追加は最初の非null値。好みの空欄上書きは意図的。共通禁止は別途残す|
|履歴・本棚|restore は復元先の舞台定義を優先し、現設定と異なる保存時書式や夢主を固定する。本棚保存時には personal も記録。現在の固定文・カルテ・共通禁止・AI・コード枠を使用。保存文の再コピーは books の prompt を直接使用|

項目は位置でなくIDで追跡。overrides の未指定は引継ぎ、replace は全文固定、exclude は除外。profileText は inline を前行へつなぎ、見出しは出力しない。comparePersona、compareCopiedLines は明示操作のときだけ実行。分割計画は保存前に確定させず、他プロフィールの全文を維持できない場合は中止。差分一覧の表示切替は保存しない。

## 抽選と生成

1. draw は変更できる欄を決め、candidates でお休み・作品・部・タグ・身長・年齢・分類・時代を確認。部分固定は bondOptions で固定分に最大1軸を足す。通常の関係性は一候補。人物→関係→場面→雰囲気→追加の順で相性を確認。手動や固定の意外性は残す。全探索はせず、候補が狭いと組合せがあっても失敗し得る。
2. choose は現在値と3連の既出を極力避け、追加の両枠があるときおまかせを20%で選ぶ。★は同枠で基礎重み3、他は1。部分固定で別文になった関係には元の★が効かない場合がある。直近と同じなら×0.18、類似テーマ×0.38のほか、規模、季節、土地、関係などで補正。3連は完全重複を避け最大3案。候補不足時は通知または少数の案になる。
3. compose は空欄を飛ばし外側の空白を除去。キャラと作品・部・身長→書式→世界観・舞台→4条件→風習・推移・発想・ひねり・補助→夢主・作品別→カルテ→好み・補足・今回・禁止。固定文の目印に一度だけ挿入し、目印なしなら末尾へ。標準は第8章に挿入し第9章が最終確認。コード枠の指示を調整しAI別補足を末尾へ。currentPrompt は生成元全文が一致すれば最後の手編集を使う。これはメモリ上だけで、履歴から同一条件に戻った場合も起こる。

## 更新と公開

- 人物は [編集手順](cast/README.md) に沿い、作品別JSONと生成物・キャッシュキーをまとめる。新規用の標準値変更と既存への反映を分ける。削除・統合は履歴、専用条件、旧バックアップも検証する。
- 候補は seed.js の原型と story.js の previousPools、stockPools、[encounters.js](dist/encounters.js) の追加分で構成。場面は分類内に1行ずつ、既知の相手に限る行は先頭に管理用の * を付ける。関係は bonds.js の分解、部分固定、相性も確認。次の版では旧標準を保存し、順序も一致した欄だけに新版差分を適用。既存の encounterRevision 判定は真偽なので、次の改訂時は版比較と init の保存判定も見直す。改名は★・月・選択中の文字列の移行と過去文の不変を試験する。
- Node.js 22以上で下記を実行。test.cjs はロジックと保存の代替実装、actions は簡易フォーム。実ブラウザの代用にはしない。qa_scope は Python Playwright と chromium を使用し、専用の一時オリジンで所属変更・再連動を検査する。

```sh
node cast/build.cjs --check
node test.cjs
node checks/actions.cjs
node checks/distribution.cjs
python3 checks/qa_scope.py
```

- 配布には index.html、dist/、help.html、site.webmanifest、assets/icons/ を含め、旧版導線と依存ファイルも残す。変更したJS/CSSは index.html の各 ?v= を更新。Service Worker はない。HTMLと依存URLを照合し、古いタブを閉じた新規画面でも確認する。
- 2026-12-15 に確認した GitHub Pages の公開元は main のルート、CNAME は dream-gacha.mochibird.click。公開承認を得た変更だけをレビュー後に取り込む。main 更新を配信操作として扱う。配信後は Pages の状態と公開ファイルのハッシュを確認。問題時は配布コードを戻す前に新形式の読み込み可否を確認し、サイトデータ消去を復旧策にしない。
行事や題材の参考にした資料には、[農林水産省の節分の解説](https://www.maff.go.jp/j/heya/sodan/2001/01.html)、[イタリア政府観光サイトの花祭り](https://www.italia.it/en/lazio/poggio-moiano/poggio-moiano)、[ホノルル市のレイ・デー](https://www.honolulu.gov/events/event/98th-lei-day-celebration-28955/)、[ユネスコの職人の技能継承](https://ich.unesco.org/en/RL/the-compagnonnage-network-of-knowledge-and-identity-in-apprenticeship-00441)があります。各シチュの人物と出来事は創作です。
