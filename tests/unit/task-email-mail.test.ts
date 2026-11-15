import { describe, expect, it } from "vitest";
import { isAllowedRecipient } from "@/lib/mail";
import { taskForwardMail, taskListMail, type MailTask } from "@/lib/mail/templates";
import { emailTaskSchema } from "@/lib/validation/task-email";

const task: MailTask = {
  ref: "SAT-7",
  title: "<script>alert(1)</script> teklif",
  projectName: "Satış",
  statusLabel: "Yapılacak",
  priorityLabel: "Yüksek",
  assigneeName: "Ali",
  teamName: "Satış Ekibi",
  startDate: null,
  dueDate: new Date(Date.UTC(2026, 10, 20)),
  tags: ["müşteri"],
  description: "Satır 1\n<img src=x onerror=alert(1)>",
  path: "/projects/p1/tasks/t1",
};

describe("görev e-postası şablonları", () => {
  it("HTML'de kullanıcı içeriği kaçırılır", () => {
    const msg = taskForwardMail({ to: "a@b.c", senderName: "Ayşe", note: "<b>not</b>", task });
    expect(msg.html).not.toContain("<script>");
    expect(msg.html).not.toContain("<img src=x");
    expect(msg.html).not.toContain("<b>not</b>");
    expect(msg.html).toContain("&lt;script&gt;");
  });

  it("tam içerik: açıklama, termin, etiket ve bağlantı", () => {
    const msg = taskForwardMail({ to: "a@b.c", senderName: "Ayşe", note: "", task });
    expect(msg.subject).toContain("SAT-7");
    expect(msg.text).toContain("Satır 1");
    expect(msg.text).toContain("müşteri");
    expect(msg.text).toContain("/projects/p1/tasks/t1");
    expect(msg.text).toMatch(/Termin: 20 Kas/);
  });

  it("toplu e-posta görevleri tablo olarak listeler", () => {
    const msg = taskListMail({
      to: "a@b.c",
      senderName: "Ayşe",
      note: "",
      projectName: "Satış",
      tasks: [task, { ...task, ref: "SAT-8" }],
    });
    expect(msg.subject).toBe("Satış: 2 görev");
    expect(msg.html).toContain("<table");
    expect(msg.html).toContain("SAT-8");
  });
});

describe("alıcı kısıtı", () => {
  it("liste boşsa her adres geçer", () => {
    expect(isAllowedRecipient("x@gmail.com", [])).toBe(true);
  });

  it("alan adı ve alt alan adı eşleşir, benzer ad eşleşmez", () => {
    const domains = ["sirket.local"];
    expect(isAllowedRecipient("a@sirket.local", domains)).toBe(true);
    expect(isAllowedRecipient("a@ik.sirket.local", domains)).toBe(true);
    expect(isAllowedRecipient("a@kotusirket.local", domains)).toBe(false);
    expect(isAllowedRecipient("a@sirket.local.evil.com", domains)).toBe(false);
  });

  it("serbest adresler ayrıştırılır, tekilleştirilir, geçersiz olan reddedilir", () => {
    const ok = emailTaskSchema.parse({
      taskId: "t",
      memberIds: [],
      addresses: "A@x.com, a@x.com\nb@y.com;",
      note: "",
    });
    expect(ok.addresses).toEqual(["a@x.com", "b@y.com"]);
    expect(
      emailTaskSchema.safeParse({ taskId: "t", memberIds: [], addresses: "yanlis", note: "" })
        .success,
    ).toBe(false);
  });
});
