# 試験の再現

テスト対象はプロジェクトのルート。基点 4a70efd、修正 b9bc6cb、資料込み 541c321。以下は修正込みのコード向け。公開版の本番URLをブラウザ試験に指定しない。専用の環境でテスト用のクリップボード、ダウンロード先、ブラウザプロファイルを使う。旧版の test/ は今回の対象外。

## Node.js 22以上

```sh
node cast/build.cjs --check
node test.cjs
node checks/actions.cjs
node checks/distribution.cjs
node checks/qa_profiles.cjs
node checks/qa_draw.cjs --controls
node checks/qa_draw.cjs --csv > /tmp/distribution.csv
cmp /tmp/distribution.csv qa/draw-distribution.csv
```

前半は個別実行し、ファイル単位の成功数とテスト数を混同しない。後半は診断。DR-01〜03の実測出力を [基点の記録](draw.md) と比較する。改訂で結果が変わったら先に仕様・重み・乱数消費を調べ、期待値を機械的に差し替えない。生成したCSVの改行コードにも注意。

## ブラウザ

Python 3.12、Playwright 1.62.0、PATH上の chromium、日本語フォント、Playwright付属のWebKitが使えるLinux環境で実行する。新規環境では仮想環境で `python -m pip install playwright==1.62.0` と `python -m playwright install webkit`。必要なOS側依存も用意する。テストはローカルサーバーを起動・終了するかローカル配布物を仮想URLに割り当てる。WebKitを別置きした場合、qa_profiles は WEBKIT_BIN、qa_ui と qa_flow は WEBKIT_PATH に実行ファイルを指定できる。

```sh
python checks/qa_scope.py
python checks/qa_profiles.py
python checks/qa_profiles.py --webkit
python checks/qa_content.py --read
python checks/qa_storage.py
python checks/qa_ui.py chromium webkit --only dismiss
python checks/qa_ui.py chromium webkit --screens /tmp/dream-ui
python checks/qa_flow.py
python checks/qa_flow.py --webkit
```

- qa_content の --read は合成した完成文を標準出力へ表示。手動で章・指示・文体も点検する。qa_storage は一時プロファイルを終了・再起動し、1,000件を複製するので空き容量と時間を確保。
- qa_ui は寸法と観測値を出す。未保存テキストの破棄を承認した試行の unsavedRetained=false は想定どおり。確認を取り消す試行は --only dismiss で別に検査。ブラウザの戻る、文字拡大、パフォーマンスは数値を読む。
- #19 の配布物を含むツリーでは、最後の2つに --help-page を加えると実際のメニューからヘルプを別タブで開く。F-03〜11 はこのモードで両エンジンを検証。アプリ外へのページ要求は記録し遮断する。
- 基点の既知の不具合を再現する場合は別の作業ツリーを 4a70efd から作り、checks/qa_* だけコピーする。qa_storage と qa_content には --baseline を付ける。そのモードでは不具合が出ることを検査する。qa_scope、qa_profiles.py、--only dismiss の回帰判定は基点では失敗し得る。基点で `sha256sum -c qa/production.sha256` を使う場合は照合記録を別途コピーする。
