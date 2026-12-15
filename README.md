# Hyperpool

HyperEVM 上の Project X に対する代理 LP です。コントラクト、keeper のリバランス、Cashdrop と Li.FI のフロントを一つのリポジトリに置いています。

## 構成

```
contracts/     Solidity とデプロイ結果
frontend/      Next.js
scripts/       ローカル起動
docs/          仕様、開発、公開、引き継ぎ
```

入口の説明は [docs/app-overview.md](docs/app-overview.md) です。構成は [docs/architecture.md](docs/architecture.md)、ローカル開発は [docs/development.md](docs/development.md)、Vercel は [docs/vercel.md](docs/vercel.md) です。

## ローカル

```bash
git clone --recurse-submodules https://github.com/kekeke29341/hyper_evm.git
cd hyper_evm
make dev
```

フロントは http://localhost:3000 です。MetaMask は Chain ID 31337、RPC `http://127.0.0.1:8545` です。

| コマンド | 内容 |
|---|---|
| `make dev` | Anvil、デプロイ、フロント |
| `make test` | Forge、Vitest、型チェック |
| `make sync-abi` | ABI をフロントへコピー |

| ネットワーク | Chain ID |
|---|---|
| Anvil | 31337 |
| HyperEVM テストネット | 998 |
| HyperEVM メインネット | 999 |

push と pull request では `.github/workflows/ci.yml` が Forge、Vitest、Playwright、ABI の一致を見ます。

秘密鍵の `.env.testnet` はコミットしません。`git check-ignore -v .env.testnet` で確認できます。
