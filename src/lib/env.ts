// .env dosyasini yukler (Node 20.6+ yerlesik). Mevcut ortam degiskenlerinin uzerine yazmaz.
// Next.js kendi kodunda .env'i zaten yukler; bu dosya Next disinda calisan girisler icin:
// server.ts (IP guard ayarlari) ve prisma/seed.ts.
try {
  process.loadEnvFile(".env");
} catch {
  // .env yoksa (Docker'da degiskenler ortamdan gelir) sessizce devam et
}
