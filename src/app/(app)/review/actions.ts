"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { bumpDataVersion } from "@/lib/data/sync";
import { requireUser } from "@/lib/session";
import { fieldErrors, reviewSchema, type FormState } from "@/lib/validation";

/** Where to go after a review: the same queue (same day filter), which shows the next trade. */
function nextUrl(formData: FormData) {
  const q = new URLSearchParams();
  const date = String(formData.get("date") ?? "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) q.set("date", date);
  const s = q.toString();
  return `/review${s ? `?${s}` : ""}`;
}

export async function saveReview(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = reviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please fix the highlighted fields." };
  const { id, tags, playbookId, ...fields } = parsed.data;

  const trade = await prisma.trade.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!trade) return { message: "Trade not found." };

  let ruleIds: string[] = [];
  if (playbookId) {
    const playbook = await prisma.playbook.findFirst({
      where: { id: playbookId, userId: user.id },
      select: { rules: { select: { id: true } } },
    });
    if (!playbook) return { errors: { playbookId: ["Choose one of your playbooks."] } };
    const wanted = new Set(formData.getAll("rulesMet").map(String));
    ruleIds = playbook.rules.map((r) => r.id).filter((r) => wanted.has(r));
  }

  await prisma.trade.update({
    where: { id },
    data: {
      ...fields,
      playbookId,
      rulesMet: { set: ruleIds.map((r) => ({ id: r })) },
      tags: {
        set: [],
        connectOrCreate: tags.map((name) => ({
          where: { userId_name: { userId: user.id, name } },
          create: { userId: user.id, name },
        })),
      },
      reviewedAt: new Date(),
    },
  });
  await bumpDataVersion(user.id);
  revalidatePath("/", "layout");
  redirect(nextUrl(formData));
}

/** Toggle a trade's reviewed status (trade page button). */
export async function setReviewed(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const reviewed = formData.get("reviewed") === "true";
  const { count } = await prisma.trade.updateMany({
    where: { id, userId: user.id },
    data: { reviewedAt: reviewed ? new Date() : null },
  });
  if (count) await bumpDataVersion(user.id);
  revalidatePath("/", "layout");
}
