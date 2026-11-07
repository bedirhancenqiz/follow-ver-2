# Ağ kısıtı testleri

İki katman **ayrı ayrı** doğrulanır:

| Katman                                  | Test                          | Çalıştırma                   |
| --------------------------------------- | ----------------------------- | ---------------------------- |
| Uygulama (`server.ts` + `src/proxy.ts`) | `tests/unit/ip-guard.test.ts` | `npm run test` (DB gerekmez) |
| nginx (`allow`/`deny`)                  | `scripts/test-network.sh`     | Docker gerekir               |

`ip-guard.test.ts` IP çözümleme ve taklit (X-Forwarded-For sahteciliği) senaryolarını
kapsar. `scripts/test-network.sh` ise gerçekten ayağa kalkmış nginx'e istek atar.
