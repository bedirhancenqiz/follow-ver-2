import { getCurrentUser } from "@/lib/dal";
import { readAvatar } from "@/lib/uploads";

/** Yuklenen avatarlar diskten servis edilir; yalnizca oturum acmis kullanicilar gorebilir. */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  if (!(await getCurrentUser())) {
    return new Response("Yetkisiz", { status: 401 });
  }

  const { file } = await params;
  const avatar = await readAvatar(file);
  if (!avatar) {
    return new Response("Bulunamadı", { status: 404 });
  }

  // Buffer -> Uint8Array: Response gövdesi ArrayBuffer destekli bir görünüm bekler.
  return new Response(new Uint8Array(avatar.data), {
    headers: {
      "content-type": avatar.contentType,
      // Dosya adi rastgele uretilir ve icerigi degismez.
      "cache-control": "private, max-age=31536000, immutable",
      // Tarayici icerik turunu tahmin etmesin: yuklenen dosya resim gibi gorunmese de
      // baska bir tur olarak yorumlanmaz.
      "x-content-type-options": "nosniff",
    },
  });
}
