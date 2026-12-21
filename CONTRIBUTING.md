# Contributing to Brumas RPG for Foundry VTT

Thank you for helping improve this unofficial Foundry VTT system for **Brumas RPG**!

## Licensing & Content Rules (Mandatory)

This project operates under **Brumas RPG's Licenciamento Aberto Controlado** (<https://brumasrpg.com.br/licenciamento>) and **CC BY-NC-SA 4.0** (see [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md)):

- All contributions must remain **strictly non-commercial**.
- **Never commit** raw official manual PDFs (`brpg.pdf`), raw API dumps (`regras.json`), or verbatim reproductions of official publications.
- Keep the mandatory attribution statement intact in `README.md`, `LICENSE`, and `NOTICE.md`.

## Technical Guidelines

- **Foundry VTT target:** `13.350 – 14.999` (no deprecated v12 globals, no `template.json`; use `system.json` `documentTypes` and `ApplicationV2`).
- **Pure rule logic:** Keep game rules in `module/rules/` with zero Foundry globals so they are covered by `node --test`.
- **i18n parity:** Every key added to `lang/pt-br.json` must also exist in `lang/en.json` (and vice versa).
- **No external runtime dependencies:** Plain ESM JavaScript; Node 22+ is enough for validation and tests.

## Before Opening a Pull Request

Run the full validation and test suite:

```bash
npm test
```

All checks in `tools/validate.mjs` and all `node --test` cases must pass.
