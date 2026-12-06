# Dokumentasi Meurunoe

Dokumen di folder ini adalah sumber kebenaran untuk manusia **dan** AI agent.

## Urutan baca yang disarankan

1. [`../AGENTS.md`](../AGENTS.md) — aturan wajib untuk AI agent.
2. [`PRD.md`](./PRD.md) — apa yang dibangun, untuk siapa, dan mengapa.
3. [`ARCHITECTURE.md`](./ARCHITECTURE.md) — bagaimana sistem disusun.
4. [`BUSINESS-RULES.md`](./BUSINESS-RULES.md) — aturan bisnis mendetail.
5. [`RBAC.md`](./RBAC.md) — siapa boleh mengakses apa.
6. [`DATA-MODEL.md`](./DATA-MODEL.md) — entity & relasi.
7. [`API.md`](./API.md) + [`API-REFERENCE.md`](./API-REFERENCE.md) — cara memanggil API.
8. [`CONVENTIONS.md`](./CONVENTIONS.md) — gaya dan pola kode.
9. [`ROADMAP.md`](./ROADMAP.md) — status, tech debt, rencana.
10. [`adr/`](./adr/) — catatan keputusan arsitektur.

## Dokumen generated

Tiga dokumen di-generate dari kode sumber dan **tidak boleh diedit manual**:

| Dokumen | Generator |
| --- | --- |
| `RBAC.md` | `backend/cmd/docgen/` |
| `DATA-MODEL.md` | `backend/cmd/docgen/` |
| `API-REFERENCE.md` | `backend/cmd/docgen/` |

Regenerate:

```bash
cd backend
make docs
```

## Konvensi

- Bahasa: Indonesia.
- Path kode ditulis relatif terhadap root repo.
- Setiap perubahan perilaku wajib memperbarui dokumen yang relevan.
