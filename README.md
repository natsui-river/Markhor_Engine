# Markhor_Engine

[English](#markhor_engine) | [日本語](#日本語)

A JavaScript plugin that converts Markdown to HTML.
It has no dependencies and works in browsers and Node.js.

- Usage and demo (Japanese): https://ohiro.ndjp.net/web/markhor_engine.htm
- Requirements: IE 5.5+, Chrome 1+, Safari 1+, Firefox 1+, Node.js

## Features

- Follows the CommonMark specification as of 1.4
- Tables, task lists, strikethrough and URL autolinks
- HTML tags in the source are shown as text, not output as HTML
- Link and image URLs are checked; `javascript:` and the like are blocked

## Installation

```html
<script type="text/javascript" src="https://ohiro.ndjp.net/js/markhor_engine.js"></script>
```

This URL always serves the latest version. To pin a version:

```
https://ohiro.ndjp.net/js/markhor_engine/1.4.0/markhor_engine.js
```

In Node.js, download the file and require it.

```js
var Markhor = require('./markhor_engine.js');
```

## Usage

`Markhor.render(markdown, options)` returns an HTML string. Options are optional. `null` or `undefined` input returns an empty string.

```html
<textarea id="src"></textarea>
<div id="out"></div>
<script type="text/javascript">
  document.getElementById('src').onkeyup = function () {
    document.getElementById('out').innerHTML = Markhor.render(this.value);
  };
</script>
```

## Syntax

| Type | How to write |
| --- | --- |
| Heading | `# Heading` (1-6), or `===` / `---` on the next line |
| Bold / italic | `**bold**` `__bold__`, `*italic*` `_italic_` |
| Strikethrough | `~~strike~~` |
| Code | `` `code` ``, fenced with ``` ``` ``` or `~~~` lines, or 4-space indent |
| Link | `[text](URL "title")`, `[text][ID]`, `<URL>`, bare URL |
| Image | `![alt](URL "title")` |
| Quote | `>` at line start |
| List | `-` `*` `+`, `1.` `1)`, `- [ ]` `- [x]` |
| Table | Separate with `\|`. A `---` delimiter row is required (`:` sets alignment) |
| Horizontal rule | `---` `***` `___` |
| Line break | Two or more trailing spaces, or `\` |
| Other | `\` escapes, character references such as `&copy;` |

Quotes and lists can be nested up to 255 levels combined.

## Options

```js
var html = Markhor.render(text, {
  linkTarget: '',
  linkRel: 'noopener noreferrer',
  allowImages: false
});
```

| Key | Default | Description |
| --- | --- | --- |
| `linkTarget` | `"_blank"` | Link `target`. Empty string omits it |
| `linkRel` | none | Link `rel`. `"noopener noreferrer"` is recommended with `_blank` |
| `allowImages` | `true` | `false` outputs only the alt text |
| `allowedSchemes` | none | Extra schemes allowed in links (e.g. `['sms', 'line']`) |
| `urlFilter` | none | Function that decides per URL |
| `unsafeUrls` | `false` | `true` disables scheme checks. Use only for your own text |
| `codeLangLabel` | shows language name | `false` hides the label; `function (lang)` sets the text |
| `closeUnterminated` | `false` | 1.3 only (1.4+ always closes) |

## URL checks

| Use | Allowed |
| --- | --- |
| Link | `http` `https` `ftp` `mailto` `tel`, relative URLs |
| Image | `http` `https` `ftp`, `data:image/` (png, jpeg, gif, webp, bmp), relative URLs |

A disallowed link becomes plain text; a disallowed image becomes its alt text.

`urlFilter` is `function (url, kind, ok)`. `kind` is `"link"` or `"image"`, and `ok` is the result of the standard check.

| Return value | Behavior |
| --- | --- |
| `false` | Do not use |
| string | Replace with that URL (not checked again) |
| `true` | Use it (note that `javascript:` also passes) |
| other | Follow the standard check |

```js
Markhor.render(text, {
  urlFilter: function (url, kind, ok) {
    if (kind === 'image' && url.indexOf('https://example.com/') !== 0) return false;
    return ok;
  }
});
```

## Output classes

| Class | Applied to |
| --- | --- |
| `markhor-code-labeled` | `<pre>` of code blocks with a language |
| `markhor-code-label` | `<span>` of the language label |
| `language-NAME` | `<code>` of code blocks with a language |
| `markhor-task` | `<li>` in task lists |
| `markhor-task-box` | Task list checkbox |

## Other API

- `Markhor.version`: version string
- `Markhor.escapeHtml(str)`: escapes `&` `<` `>` `"`
- `Markhor.isSafeUrl(url, kind, options)`: whether a URL is allowed

## Changelog

- **1.4.0** (2026/10/30) Changed to follow CommonMark. Output may differ from 1.3.
- **1.3.0** (2026/10/24)

## License

MIT License. Copyright (c) 2026 Ohiro

---

# 日本語

Markdown で書かれた文章を HTML に変換する JavaScript プラグインです。
ほかのライブラリに依存せず、ブラウザでも Node.js でも使えます。

- 使い方とデモ: https://ohiro.ndjp.net/web/markhor_engine.htm
- 動作環境: IE 5.5 以上、Chrome 1 以上、Safari 1 以上、Firefox 1 以上、Node.js

## 特徴

- 1.4 系から CommonMark の仕様に合わせた動作
- 表、タスクリスト、打ち消し線、URL の自動リンクに対応
- 文章中の HTML タグは出力せず、文字として表示
- リンクと画像の URL を検査し、`javascript:` などを除外

## 導入

```html
<script type="text/javascript" src="https://ohiro.ndjp.net/js/markhor_engine.js"></script>
```

このURLは常に最新版です。バージョンを固定する場合は次の形式を使います。

```
https://ohiro.ndjp.net/js/markhor_engine/1.4.0/markhor_engine.js
```

Node.js ではファイルをダウンロードして読み込みます。

```js
var Markhor = require('./markhor_engine.js');
```

## 使い方

`Markhor.render(Markdownの文字列, 設定)` が HTML 文字列を返します。設定は省略できます。`null` や `undefined` を渡すと空文字列になります。

```html
<textarea id="src"></textarea>
<div id="out"></div>
<script type="text/javascript">
  document.getElementById('src').onkeyup = function () {
    document.getElementById('out').innerHTML = Markhor.render(this.value);
  };
</script>
```

## 使える記法

| 種類 | 書き方 |
| --- | --- |
| 見出し | `# 見出し`（1〜6個）、または次の行に `===` / `---` |
| 太字・斜体 | `**太字**` `__太字__`、`*斜体*` `_斜体_` |
| 打ち消し線 | `~~打ち消し~~` |
| コード | `` `code` ``、``` ``` ``` か `~~~` の行で囲む、4字下げ |
| リンク | `[文字](URL "title")`、`[文字][ID]`、`<URL>`、URL の直書き |
| 画像 | `![代替テキスト](URL "title")` |
| 引用 | 行頭に `>` |
| リスト | `-` `*` `+`、`1.` `1)`、`- [ ]` `- [x]` |
| 表 | `\|` で区切る。2行目に `---` の区切り行が必須（`:` で寄せ指定） |
| 水平線 | `---` `***` `___` |
| 改行 | 行末に空白2個以上か `\` |
| その他 | `\` によるエスケープ、`&copy;` などの文字参照 |

引用とリストの入れ子は合わせて255段までです。

## 設定

```js
var html = Markhor.render(text, {
  linkTarget: '',
  linkRel: 'noopener noreferrer',
  allowImages: false
});
```

| 項目 | 初期値 | 説明 |
| --- | --- | --- |
| `linkTarget` | `"_blank"` | リンクの `target`。空文字列で付けない |
| `linkRel` | なし | リンクの `rel`。`_blank` のままなら `"noopener noreferrer"` を推奨 |
| `allowImages` | `true` | `false` で代替テキストだけを出力 |
| `allowedSchemes` | なし | リンクに追加で許可するスキームの配列（例: `['sms', 'line']`） |
| `urlFilter` | なし | URL ごとに可否を決める関数 |
| `unsafeUrls` | `false` | `true` でスキームの検査を停止。自分で書いた文章にだけ使うこと |
| `codeLangLabel` | 言語名を表示 | `false` でラベルなし。`function (lang)` で文字列を指定 |
| `closeUnterminated` | `false` | 1.3 系のみ有効（1.4 系以降は常に閉じる） |

## URL の検査

| 用途 | 許可されるもの |
| --- | --- |
| リンク | `http` `https` `ftp` `mailto` `tel`、相対 URL |
| 画像 | `http` `https` `ftp`、`data:image/`（png, jpeg, gif, webp, bmp）、相対 URL |

許可されないリンクは文字だけ、画像は代替テキストだけになります。

`urlFilter` は `function (url, kind, ok)` の形です。`kind` は `"link"` か `"image"`、`ok` は標準検査の結果です。

| 戻り値 | 動作 |
| --- | --- |
| `false` | 使わない |
| 文字列 | その URL に置き換える（置き換え後は検査されない） |
| `true` | 使う（`javascript:` も通るので注意） |
| その他 | 標準の検査に従う |

```js
Markhor.render(text, {
  urlFilter: function (url, kind, ok) {
    if (kind === 'image' && url.indexOf('https://example.com/') !== 0) return false;
    return ok;
  }
});
```

## 出力されるクラス

| クラス | 付く場所 |
| --- | --- |
| `markhor-code-labeled` | 言語名つきコードブロックの `<pre>` |
| `markhor-code-label` | 言語名ラベルの `<span>` |
| `language-言語名` | 言語名つきコードブロックの `<code>` |
| `markhor-task` | タスクリストの `<li>` |
| `markhor-task-box` | タスクリストのチェックボックス |

## そのほかの API

- `Markhor.version` … バージョン文字列
- `Markhor.escapeHtml(文字列)` … `&` `<` `>` `"` をエスケープ
- `Markhor.isSafeUrl(URL, 種類, 設定)` … URL が許可されるかを返す

## 更新履歴

- **1.4.0** (2026/10/30) CommonMark の仕様に合わせて変更。1.3 系と出力が異なる場合があります。
- **1.3.0** (2026/10/24)

## ライセンス

MIT License. Copyright (c) 2026 Ohiro
