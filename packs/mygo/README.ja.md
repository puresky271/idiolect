<p align="center">
  <a href="./README.md">English</a> · <strong>日本語</strong> · <a href="./README.zh-CN.md">简体中文</a> · <a href="../../README.md">コアリポジトリ</a> · <a href="../../docs/README.md">コアドキュメント</a>
</p>

# `idiolect-pack-mygo`（オプション語型リファレンスパック ＆ 初期 RP 起源イースターエッグ）

> **`idiolect` は現在、ドメイン中立なコンテキスト契約コンパイラ・二軸／語型類似度評価ハーネス・ローカル HCI 監査スタジオへと発展しています（[コア README](../../README.md) 参照）。**
>
> `packs/mygo` はコアから明示的に分離された**オプションのドメインパック**であり、二つの役割を担います：
> 1. **複数キャラ語型類似度（`voice-similarity`）リファレンスパック**：原作台詞を一切含まない集計統計のみで、5 キャラのスタイルプロファイル・130 セルの場面ベースライン・`5 × 5` キャラ識別ベンチマークを提供します。
> 2. **AI RP 愛好者向けに残した初期起源イースターエッグ**：`idiolect` は v0.1 の 5 キャラ蒸留・アシスタント口調対策プロジェクトから始まりました。その初期 4 層キャスト、単体 Claude／Codex ロールプレイ Skill、コーパス蒸留マニュアルをここに整理して残しています。
>
> コア実行環境とは厳密に分離されており、`--pack-dir packs/mygo` 未指定（または `idiolect-pack-mygo` 未インストール）で本パックのキャラを呼ぶと `PackNotLoadedError` を送出します。

> [!IMPORTANT]
> **権利とライセンスについて**
> - **コード・Schema・ドキュメント**は **Apache-2.0** で公開します（[`LICENSE`](../../LICENSE)）。
> - **キャラクターと作品の権利**：『BanG Dream! It's MyGO!!!!!』のキャラクター・設定・ストーリー・音楽の権利は **Bushiroad / Craft Egg および関係権利者** に帰属します。本パックは**非公式の技術研究・初期起源リファレンスパック**であり、権利者とは一切関係がなく、許諾・推奨も受けていません。
> - **原作テキスト非同梱**：本パックおよび [`data/`](data/README.md) は集計統計のみを収録し、原作スクリプト・台詞・歌詞・音声は一切含みません。詳細は [`NOTICE.md`](../../NOTICE.md) を参照してください。

---

## マウントとクイックスタート

以下のオフラインコマンドは API キーも原作コーパスも不要で、リポジトリルートから実行できます（Windows PowerShell では `python` を `py -X utf8` に置き換えてください）：

```bash
# 方法 1：ソースから --pack-dir で明示的にマウント
python -m idiolect --pack-dir packs/mygo voice score \
    --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy
python -m idiolect --pack-dir packs/mygo voice score \
    --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.defects
python -m idiolect --pack-dir packs/mygo showcase "我今天有点撑不住了"
python -m idiolect doctor --with-mygo

# 方法 2：独立ドメインパックとしてインストール（entry points 経由で自動検出）
pip install -e packs/mygo
python -m idiolect pack list
```

Python から利用する場合（インストール済み、または `load_mygo()` で有効化後）：

```python
from idiolect.assemble import build_messages
from idiolect.paths import load_mygo

load_mygo()
messages = build_messages("Rana", "你今天又想去哪找猫")
```

---

## 初期 RP イースターエッグ：単体ロールプレイ Skill

Python や個別の API キーを使わずに初期版の 5 キャラ対話を試す場合は、[`skills/mygo-five-roleplay/`](skills/mygo-five-roleplay/SKILL.md) ディレクトリ全体（`SKILL.md` 単体ではなくフォルダごと）を `.claude/skills/`（Claude Code）または `.agents/skills/`（Codex）にコピーしてください。

キャラクター資料はパック内のレジストリとスタイル目標から決定的に書き出されます。ソース変更後は以下で同期を検証します：

```bash
python packs/mygo/tools/export_roleplay_skill.py --out report/roleplay-release
python packs/mygo/tools/export_roleplay_skill.py --check --out packs/mygo/skills/mygo-five-roleplay
```

> 単体 Skill はホストエージェントが直接演じるため、Python 側の動的シーンルーティング・重複抑止・後処理は実行しません。体感の良さは同条件 probe 評価の代替にはなりません。

---

## 5 キャラの集計特徴

下表の数値はすべて [`data/style_profiles.json`](data/style_profiles.json)（集計統計のみ、原作台詞なし）に基づきます。同一場面では差がさらに広がるため（例：告白された場面で楽奈 7 字・そよ 17 字）、必ず「同キャラ × 同場面」ベースラインを用います：

| キャラ | 一文の長さ（中央値） | 平均文数 | 目立つ語型傾向 |
|---|---|---|---|
| 愛音 | 20 字 | 1.6 文 | 35% の発話に感嘆符。高頻度口癖「啊、诶、哦」 |
| 燈 | 11 字 | 1.2 文 | 81% に省略記号、`······` の長い間を保持 |
| 立希 | 15 字 | 1.4 文 | 短く直截。原作の 39% が名詞起手 |
| そよ | 16 字 | 1.4 文 | 柔らかく抑制的。感嘆率は 6% のみ |
| 楽奈 | 6 字 | 1.2 文 | 極端に短い。感嘆率 3%、話題が猫や抹茶へ寄りやすい |

---

## 📊 過去の probe バッチ（定性的な例のみ）

下表は初期単一バッチの実測記録であり、長さ適合（`fidelity`）単独では空疎なアシスタント口調に水増しされうる現象を示すための定性的な例です。現行版の設計目標やクロスモデル基準ではありません（v0.2.1 の 9 ベンダー評価は技術報告を参照）：

```bash
python -m idiolect --pack-dir packs/mygo probe run --label repo_standalone \
    --assemble --turn-logic --registry --cats 通用场景 --runs 3
python -m idiolect --pack-dir packs/mygo score report \
    --label repo_standalone --scenes crisis,comfort --cat 通用场景
```

| キャラ | 返答数 | composite（似ているか、100 点満点） | fidelity（スタイル適合、対照列） | レッドライン率 | 設定漏れ率 | 場面適合スコア |
|---|---|---|---|---|---|---|
| 愛音 | 21 | 64.6 | 86.5 | 4.9% | 0% | 0.545 |
| そよ | 21 | 90.5 | 85.4 | 0.0% | 0% | 0.532 |
| 立希 | 21 | 75.6 | 82.4 | 0.0% | 0% | 0.386 |
| 燈 | 21 | 86.9 | 79.9 | 0.0% | 0% | 0.365 |
| 楽奈 | 21 | 86.9 | 79.9 | 0.0% | 0% | 0.504 |

- 条件：`deepseek-flash`、temperature 0.75、max_tokens 420、昼固定クロック、各セル 3 件・合計 105 件、エラー 0。
- **`composite`** はスタイル軸内の重み付き診断指標（`0.65 × fidelity + 0.35 × anchor_score`、詳細は [`docs/voice-evaluation.md`](../../docs/voice-evaluation.md)）。`fidelity` は長さと文数分布のみを測るため、空疎なアシスタント口調でも高くなりやすく（愛音が実例）、対照列として残しています。
- 場面適合スコア平均 0.466（35 セル）、セル内非重複 93/105、プロンプト逐字写し 1%（口癖「诶……」のみ）。manifest 導入前の初期バッチのため閲覧・定性参考のみとし、自動比較対象にはしません。

---

## 四層アセンブリと実測字数

蒸留した制約は固定順の 4 層へ配置されます（全ソースは [`idiolect_pack_mygo/`](idiolect_pack_mygo/) でそのまま確認できます）：

| 層 | 役割 | 中身 | 変化頻度 | 楽奈の猫場面での字数 |
|---|---|---|---|---|
| `canon` | この人は誰か | 長いキャラクタープロフィール | 静的 | 12223 |
| `voice` | どう話すか | 文型・口癖・相手別態度差・脱テンプレ制約 | 静的 | 1940 |
| `style_target` | このターンでどれだけ話すか | 字数・文数・句読点・一人称の数値目標（場面一致で差し替え） | 毎ターン | 541 |
| `turn_logic` | このターンの場面指針 | 当該場面／話題の行動指針 | 毎ターン（一致時） | 846 |

プロンプト確認とマトリクスダンプ（プロンプト変更前後の差分記録には `--phase current` を使用）：

```bash
python -m idiolect --pack-dir packs/mygo prompt Rana "你今天又想去哪找猫"
python -m idiolect --pack-dir packs/mygo dump prompt --all --matrix --phase current
```

デフォルト固定クロック下における `--all --matrix` の `comfort` セル（入力「我一直在哭，快撑不住了」）の実測字数（`idiolect doctor --with-mygo` が毎セル照合します）：

| キャラ | canon | voice | style_target | turn_logic | 四層合計 |
|---|---|---|---|---|---|
| 愛音 | 16285 | 6656 | 533 | 539 | 24013 |
| 燈 | 8068 | 7008 | 530 | 616 | 16222 |
| 立希 | 12618 | 5579 | 533 | 491 | 19221 |
| そよ | 9087 | 2279 | 532 | 479 | 12377 |
| 楽奈 | 12223 | 1940 | 531 | 509 | 15203 |

---

## パック内ドキュメントとデータ

- [`docs/corpus-distillation.md`](docs/corpus-distillation.md)：コーパス取得、train/holdout 分割、品質監査、6 件の集計 JSON 再生成（中国語）
- [`docs/features-and-scenes.md`](docs/features-and-scenes.md)：5 類の特徴蒸留、26 シーン体系、例文禁止・メタ記述禁止ルール（中国語）
- [`docs/turn-logic-and-voice-check.md`](docs/turn-logic-and-voice-check.md)：動的 `turn_logic` と後処理の可逆／非可逆境界（中国語）
- [`data/README.md`](data/README.md)：集計統計ファイル一覧と再生成コマンド
- [`../../docs/voice-evaluation.md`](../../docs/voice-evaluation.md)：コア `voice-similarity` エンジン、N × N 識別行列、境界安全性とマルチターンドリフト評価
- [`../../docs/README.md`](../../docs/README.md)：`idiolect` コアドキュメント索引

> ライセンスと第三者権利の完全な説明は [`LICENSE`](../../LICENSE) および [`NOTICE.md`](../../NOTICE.md) を参照してください。本パックに原作台詞・音声・ファインチューン済み重みは一切含まれません。
