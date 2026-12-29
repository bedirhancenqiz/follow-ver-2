import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Markdown } from "@/lib/markdown";

/**
 * Güvenlik kontrol listesi: XSS (markdown sanitize).
 * Markdown renderer ham HTML üretmez, yalnızca React elemanları döner;
 * bu testler o güvencenin bozulmadığını doğrular.
 */

const render = (text: string) => renderToStaticMarkup(<Markdown text={text} />);

describe("ham HTML kaçırılamaz", () => {
  it("script etiketi metin olarak kalır", () => {
    const html = render("<script>alert('xss')</script>");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("img onerror metin olarak kalır (etiket olarak değil)", () => {
    const html = render('<img src=x onerror="alert(1)">');
    // Metin kaçırıldığı için "onerror=" dizgisi görünür; önemli olan ETİKET oluşmaması.
    expect(html).not.toMatch(/<img[\s>]/);
    expect(html).toContain("&lt;img");
  });

  it("iframe metin olarak kalır", () => {
    const html = render('<iframe src="//evil.example"></iframe>');
    expect(html).not.toContain("<iframe");
  });

  it("kod bloğu içindeki HTML de kaçırılır", () => {
    const html = render("```\n<script>alert(1)</script>\n```");
    expect(html).not.toContain("<script>");
  });
});

describe("bağlantı şeması denetimi", () => {
  it("javascript: bağlantı üretilmez", () => {
    const html = render("[tıkla](javascript:alert(1))");
    // Bağlantı kurulmaz; markdown kaynağı düz metin olarak kalır.
    expect(html).not.toContain("<a ");
    expect(html).not.toMatch(/href="javascript:/i);
  });

  it("data: bağlantı üretilmez", () => {
    const html = render("[tıkla](data:text/html,<script>alert(1)</script>)");
    expect(html).not.toContain("<a ");
  });

  it("vbscript: bağlantı üretilmez", () => {
    const html = render("[tıkla](vbscript:msgbox(1))");
    expect(html).not.toContain("<a ");
  });

  it("büyük/küçük harf karışımı JaVaScRiPt: de engellenir", () => {
    const html = render("[tıkla](JaVaScRiPt:alert(1))");
    expect(html).not.toContain("<a ");
  });

  it("http/https bağlantı kurulur", () => {
    const html = render("[site](https://intranet.sirket.local/x)");
    expect(html).toContain('href="https://intranet.sirket.local/x"');
  });

  it("uygulama içi göreli bağlantı kurulur", () => {
    expect(render("[görev](/projects/1)")).toContain('href="/projects/1"');
  });

  it("protokol-göreli // bağlantı üretilmez", () => {
    const html = render("[tıkla](//evil.example/phish)");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain('href="//evil.example');
  });

  it("bağlantı metninden farklı hedef görünür yazılır", () => {
    const html = render("[intranet](https://evil.example/login)");
    expect(html).toContain("https://evil.example/login");
  });
});

describe("mention render", () => {
  it("mention adı HTML olarak yorumlanmaz", () => {
    const html = render("@[<b>Kötü</b> Ad](user-1)");
    expect(html).not.toContain("<b>Kötü</b>");
  });

  it("normal mention işlenir", () => {
    expect(render("@[Ali Veli](user-1)")).toContain("@Ali Veli");
  });
});
