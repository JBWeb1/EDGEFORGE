"use client";

import { useActionState } from "react";
import { Button, ButtonLink, Card, CardTitle, Field, FormMessage, Input, Select, Textarea, cn } from "@/components/ui";
import { EMOTIONS, type FormState } from "@/lib/validation";
import { PlaybookChecklist, type PlaybookOption } from "../trades/trade-form";
import { saveReview } from "./actions";

type Values = {
  id: string;
  setup: string;
  emotion: string;
  followedRules: string;
  confidence: string;
  playbookId: string;
  rulesMet: string;
  notes: string;
  tags: string;
};

export function ReviewForm({
  values,
  playbooks,
  setups,
  date,
  skipHref,
}: {
  values: Values;
  playbooks: PlaybookOption[];
  setups: string[];
  date?: string;
  skipHref: string;
}) {
  const [state, action, pending] = useActionState(saveReview, {} as FormState);
  const e = state.errors ?? {};
  return (
    <form key={values.id} action={action} className="flex flex-col gap-6">
      <input type="hidden" name="id" value={values.id} />
      {date && <input type="hidden" name="date" value={date} />}

      <Card>
        <CardTitle>What happened?</CardTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Setup" htmlFor="setup" errors={e.setup}>
            <Input id="setup" name="setup" defaultValue={values.setup} list="review-setups" placeholder="e.g. Opening range breakout" autoFocus />
            <datalist id="review-setups">{setups.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field label="Tags" htmlFor="tags" errors={e.tags} hint="Comma-separated: news, late entry, a+ setup">
            <Input id="tags" name="tags" defaultValue={values.tags} />
          </Field>
        </div>
        <fieldset className="mt-5">
          <legend className="mb-2 text-xs font-medium text-navy-300">Did you follow your rules?</legend>
          <div className="flex flex-wrap gap-2">
            {[["yes", "Yes, by the book"], ["no", "No, I broke a rule"], ["", "Not sure"]].map(([v, label]) => (
              <label key={v} className="cursor-pointer">
                <input type="radio" name="followedRules" value={v} defaultChecked={values.followedRules === v} className="peer sr-only" />
                <span className={cn("block rounded-lg border border-navy-600 px-3 py-2 text-sm text-navy-300", "peer-checked:border-electric peer-checked:bg-electric/15 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-electric")}>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="mt-5">
          <legend className="mb-2 text-xs font-medium text-navy-300">How did you feel taking it?</legend>
          <div className="flex flex-wrap gap-2">
            {EMOTIONS.map((em) => (
              <label key={em} className="cursor-pointer">
                <input type="radio" name="emotion" value={em} defaultChecked={values.emotion === em} className="peer sr-only" />
                <span className={cn("block rounded-full border border-navy-600 px-3 py-1.5 text-sm text-navy-300", "peer-checked:border-electric peer-checked:bg-electric/15 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-electric")}>
                  {em.charAt(0) + em.slice(1).toLowerCase()}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-5 grid gap-4 sm:grid-cols-[12rem_1fr]">
          <Field label="Confidence (1–5)" htmlFor="confidence" errors={e.confidence}>
            <Select id="confidence" name="confidence" defaultValue={values.confidence}>
              <option value="">—</option>
              {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
            </Select>
          </Field>
          <Field label="Lesson / notes" htmlFor="notes" errors={e.notes}>
            <Textarea id="notes" name="notes" defaultValue={values.notes} className="min-h-20" placeholder="One sentence: what would you repeat or change?" />
          </Field>
        </div>
      </Card>

      <PlaybookChecklist playbooks={playbooks} initialId={values.playbookId} initialMet={values.rulesMet} errors={e.playbookId} />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save & next"}</Button>
        <ButtonLink href={skipHref} variant="ghost">Skip for now</ButtonLink>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
