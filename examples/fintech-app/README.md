# Northwind Wallet: example integration

An independent fintech app (its own accounts/UI) that embeds Radian through `@radian/stellar-sdk`.
It never touches the Radian database, only the public REST API with a publishable key.

```bash
cp .env.example .env.local        # add your publishable key
pnpm --filter northwind-wallet-example dev   # http://localhost:3100
```
Add `http://localhost:3100` to your Radian application's allowed origins first.
